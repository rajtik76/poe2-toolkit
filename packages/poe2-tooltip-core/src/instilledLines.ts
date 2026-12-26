/** The lines of the notables an amulet is instilled with: "Allocates Doomsayer", the notable's name a link. */

import { renderBlock } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';

import { TOOLTIP_COLOURS } from './colours.js';
import type { ItemMod } from './itemMods.js';
import { markupInline } from './markup.js';
import type { ItemTooltipInput, Line, TooltipData } from './types.js';

/**
 * The line of one instilled notable, none for a mod given no value. The game's text has the notable's skill id for a
 * number, which its client fills with the name.
 *
 * @throws without descriptions or a line of theirs for it, and for a notable `passives` does not have.
 */
export function instilledLine({ id, mod, given }: ItemMod, index: StatIndex | null, passives: ItemTooltipInput['passives'], data: TooltipData): Line[] {
  // Its one roll is 0 to 0, so it has a value without one given: that 0, which names no notable.
  const skill = given![0]!;

  if (skill === 0) {
    return [];
  }

  if (index === null) {
    throw new Error(`mod "${id}" has values, and the input has no descriptions to render them`);
  }

  if (passives === undefined || !Object.hasOwn(passives, skill)) {
    throw new Error(`no passive ${skill}, which the item is instilled with: give tree-core's nodes as passives`);
  }

  const colour = TOOLTIP_COLOURS.itemEnchants;
  const name = { text: passives[skill]!.name, colour, underline: true as const, passive: skill };

  const line = renderBlock(index, [mod.rolls[0]!.stat], [skill], { markup: true }).lines[0];

  if (line === undefined) {
    throw new Error(`mod "${id}" names a notable, and the descriptions have no line for it`);
  }

  // The one number of the line is the notable's id.
  const at = line.indexOf(String(skill));

  return [[...markupInline(line.slice(0, at), colour, data), name, ...markupInline(line.slice(at + String(skill).length), colour, data)]];
}
