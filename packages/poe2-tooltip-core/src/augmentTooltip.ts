/**
 * An augment's tooltip (a rune, soul core or idol), laid out as the game lays it out: in the currency frame, the stack
 * size, the type and the limit, then the level it requires, "Socket-bound", the effects, the flavour text and the
 * description, a separator between each. Checked against the game's own tooltips; the texts are the game's
 * (`ClientStrings`). The bonded effects, which the game shows only on the item an augment is socketed in, are added on
 * request, as the game words them there ("Bonded: ...").
 */

import { TOOLTIP_COLOURS } from './colours.js';
import { markupInline, markupLines } from './markup.js';
import { clientString } from './strings.js';
import type { AugmentSocket, Line, Tooltip, TooltipAugment, TooltipData } from './types.js';

/** What {@link augmentTooltip} is given: the `kind: 'augment'` input of `buildTooltip`. */
export interface AugmentTooltipInput {
  name: string;
  augment: TooltipAugment;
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

/** "Label: value", the label in the label colour, the value in the value colour. */
function labelled(label: string, value: string, data: TooltipData): Line {
  return [...markupInline(label, TOOLTIP_COLOURS.augmentLabel, data), ...markupInline(value, TOOLTIP_COLOURS.augmentValue, data)];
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
 * @throws when the data has no currency frame or lacks a game text the tooltip reads (tooltip data from before
 * augments), or when the augment is an entry of an older rune-extractor, without the fields the tooltip reads.
 */
export function augmentTooltip({ name, augment, socketed = false, bonded = false }: AugmentTooltipInput, data: TooltipData): Tooltip {
  const frame = Object.hasOwn(data.frames ?? {}, FRAME) ? data.frames[FRAME] : undefined;

  if (!frame) {
    throw new Error(`no item frame "${FRAME}"`);
  }

  const lacking = AUGMENT_FIELDS.filter((field) => !(field in augment));

  if (lacking.length > 0) {
    throw new Error(`augment "${name}" is from before rune-extractor 1.3.0: it has no ${lacking.join(', ')}`);
  }

  const slots = typeof socketed === 'object' ? new Set(socketed.slots) : null;
  // In a socket of an item whose slots are known, the lines for that item only.
  const forItem = (line: string): boolean => {
    const slot = slots === null ? null : slotOf(line, data);

    return slot === null || slots!.has(slot);
  };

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
    [
      ...(augment.effectsMarkup ?? augment.effects).filter(forItem),
      // Under the effects, each line after the game's label, as an item shows its socketed augment's.
      ...(bonded ? (augment.bondedMarkup ?? augment.bonded).filter(forItem).map((line) => `${clientString('bonded', data)} ${line}`) : []),
    ].flatMap((effect) => markupLines(effect, TOOLTIP_COLOURS.augmentEffects, data)),
    augment.flavourText ? markupLines(augment.flavourText, TOOLTIP_COLOURS.augmentFlavour, data, italic) : [],
    description !== null ? markupLines(description, TOOLTIP_COLOURS.augmentDescription, data, italic) : [],
  ];

  return {
    frame: 'item',
    header: frame.header,
    title: markupInline(name, frame.colour, data),
    sections: sections.filter((section) => section.length > 0),
    separator: frame.separator,
    anointment: [],
    align: 'center',
  };
}
