/**
 * An augment's tooltip (a rune, soul core or idol), laid out as the game lays it out: in the currency frame, the stack
 * size, the type and the limit, then the level it requires, "Socket-bound", the effects, the flavour text and the
 * description, a separator between each. Checked against the game's own tooltips; the texts are the game's
 * (`ClientStrings`). The bonded effects, which the game shows only on the item an augment is socketed in, are added on
 * request, as the game words them there ("Bonded: ...").
 */

import { augmentEffect, raisedStats } from '@poe2-toolkit/item-core';
import type { AugmentStat } from '@poe2-toolkit/item-core';

import { TOOLTIP_COLOURS } from './colours.js';
import { markupInline, markupLines } from './markup.js';
import { entryOf, missingData } from './problems.js';
import { labelledRow } from './rows.js';
import { clientString } from './strings.js';
import type { AugmentSocket, Line, Tooltip, TooltipAugment, TooltipData } from './types.js';

/** What {@link augmentTooltip} is given: the `kind: 'augment'` input of `buildTooltip`. */
export interface AugmentTooltipInput {
  id: string;
  augmentData: Readonly<Record<string, TooltipAugment>>;
  socketed?: boolean | AugmentSocket;
  bonded?: boolean;
}

/** The `ItemFrameType` row every augment is framed in. */
const FRAME = 'Currency';

/** The fields rune-extractor's `Rune` gained for this tooltip: an entry without them is from an older extract. */
const AUGMENT_FIELDS = ['bonded', 'type', 'limit', 'stackSize', 'description', 'flavourText', 'socketBound'] as const;

/** The slot a line names, as the player reads it ("Martial Weapon" of "[MartialWeapon|Martial Weapon]: ..."); null without one. */
function slotOf(line: string, data: TooltipData): string | null {
  const shown = markupInline(line, '', data).map((span) => span.text).join('');
  const colon = shown.indexOf(': ');

  return colon === -1 ? null : shown.slice(0, colon);
}

/**
 * An augment's lines in an item's socket: given the item's slots, those for the item only (a line with no slot always
 * shows), every line without them; with `bonded`, the bonded lines under them, each after the game's "Bonded:" label,
 * as an item shows its socketed augment's. Without `withSlot`, each line without its slot ("+14% to Fire Resistance").
 */
export function socketedLines(
  augment: TooltipAugment,
  slots: readonly string[] | null,
  bonded: boolean,
  data: TooltipData,
  withSlot = true,
): string[] {
  const wanted = slots === null ? null : new Set(slots);
  const shown = (lines: string[]): string[] =>
    lines.flatMap((line) => {
      const slot = slotOf(line, data);

      if (slot !== null && wanted !== null && !wanted.has(slot)) {
        return [];
      }

      // A slot has no ": " of its own, so the first one in the line ends it, links and all.
      return [withSlot || slot === null ? line : line.slice(line.indexOf(': ') + 2)];
    });

  return [
    ...shown(augment.effectsMarkup ?? augment.effects),
    ...(bonded ? shown(augment.bondedMarkup ?? augment.bonded).map((line) => `${clientString('bonded', data)} ${line}`) : []),
  ];
}

/** The stats of `entries` (an augment's `effectStats` or `bondedStats`) an item of `slots` takes, as {@link socketedLines} keeps the lines. */
export function slotStats(
  entries: readonly { slot: string; stats: AugmentStat[] }[],
  slots: readonly string[] | null,
): AugmentStat[] {
  return entries.filter(({ slot }) => slot === '' || slots === null || slots.includes(slot)).flatMap((entry) => entry.stats);
}

/**
 * The stats of `entries` an item of `slots` takes ({@link slotStats}), raised by the item's own mods (`totals`, their
 * stats summed) that raise the effect of the augment.
 */
export function socketedStats(
  augment: Pick<TooltipAugment, 'effectStat'>,
  entries: Parameters<typeof slotStats>[0],
  slots: readonly string[] | null,
  totals: ReadonlyMap<string, number>,
): { stat: string; value: number }[] {
  return raisedStats(slotStats(entries, slots), augmentEffect([...totals].map(([stat, value]) => ({ stat, value })), augment));
}

/** "Label: value", the label in the label colour, the value in the value colour. */
function labelled(label: string, value: string, data: TooltipData): Line {
  return labelledRow(label, value, TOOLTIP_COLOURS.augmentLabel, TOOLTIP_COLOURS.augmentValue, data);
}

/**
 * The text at the foot: the augment's own, or the game's generic one for an augment that is a currency item and has
 * none (a Desert Rune). An augment that is no currency item and has none (Legacy of Kingsguard) shows nothing.
 */
function descriptionOf(augment: TooltipAugment, data: TooltipData): string | null {
  const own = augment.descriptionMarkup ?? augment.description;

  if (own !== null) {
    return own;
  }

  return augment.stackSize !== null ? clientString('augmentDescription', data) : null;
}

/**
 * @throws {TooltipInputError} without an id the data has; when the data has no currency frame or lacks a game text the tooltip reads (tooltip data from before
 * augments), or when the augment is an entry of an older rune-extractor, without the fields the tooltip reads.
 */
export function augmentTooltip({ id, augmentData, socketed = false, bonded = false }: AugmentTooltipInput, data: TooltipData): Tooltip {
  const augment = entryOf(augmentData, id, 'augment');
  const frame = Object.hasOwn(data.frames ?? {}, FRAME) ? data.frames[FRAME] : undefined;

  if (!frame) {
    throw missingData(`no item frame "${FRAME}"`, 'data.frames', FRAME);
  }

  const lacking = AUGMENT_FIELDS.filter((field) => !(field in augment));

  if (lacking.length > 0) {
    throw missingData(`augment "${id}" is from before rune-extractor 1.3.0: it has no ${lacking.join(', ')}`, 'augmentData', id);
  }

  const type = augment.typeMarkup ?? augment.type;
  const description = socketed ? null : descriptionOf(augment, data);
  const italic = { italic: true } as const;

  const sections: Line[][] = [
    [
      ...(!socketed && augment.stackSize !== null ? [labelled(`${clientString('stackSize', data)}: `, `1/${augment.stackSize}`, data)] : []),
      ...(type !== null ? [markupInline(type, TOOLTIP_COLOURS.augmentLabel, data)] : []),
      ...(augment.limit ? [labelled(`${clientString('limitedTo', data)}: `, augment.limit.labelMarkup ?? augment.limit.label, data)] : []),
    ],
    augment.levelRequirement !== null
      ? [labelled(clientString('requires', data), `${clientString('level', data)} ${augment.levelRequirement}`, data)]
      : [],
    augment.socketBound ? [markupInline(clientString('socketBound', data), TOOLTIP_COLOURS.augmentSocketBound, data)] : [],
    socketedLines(augment, typeof socketed === 'object' ? socketed.slots : null, bonded, data)
      .flatMap((effect) => markupLines(effect, TOOLTIP_COLOURS.augmentEffects, data)),
    augment.flavourText ? markupLines(augment.flavourText, TOOLTIP_COLOURS.augmentFlavour, data, italic) : [],
    description !== null ? markupLines(description, TOOLTIP_COLOURS.augmentDescription, data, italic) : [],
  ];

  return {
    frame: 'item',
    header: frame.header,
    title: markupInline(augment.name, frame.colour, data),
    sections: sections.filter((section) => section.length > 0),
    separator: frame.separator,
    anointment: [],
    align: 'center',
    problems: [],
  };
}
