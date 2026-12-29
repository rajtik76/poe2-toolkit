/** One mod's lines as an item shows them: for a list of mods to pick from, or to match an item's text to its mods. */

import { lookUpMod } from './itemMods.js';
import { modWriter, summedLines } from './itemTooltip.js';
import type { ItemTooltipInput, Line, TooltipData } from './types.js';

/** What {@link modLines} writes a mod from: `mods`, `descriptions` and `passives` as an item's tooltip input has them. */
export interface ModLinesInput extends Pick<ItemTooltipInput, 'mods' | 'descriptions' | 'passives'> {
  /** The mod's key in `mods`. */
  id: string;
  /** What it rolled, one value per roll, as mod-extractor's `rolls` have them; its whole range without them. */
  values?: readonly number[];
}

/**
 * The lines an item with this mod alone shows for it in its usual view: with whom in a jewel's radius it gives its stats
 * to ("Small Passive Skills in Radius also grant ..."), at its values the words they pick (the size of a ring, the
 * name of a conqueror) and the passive they name (From Nothing's keystone, from `passives`). Without values its whole
 * range, "(1-2)%", as mod-extractor's `statsMarkup` has it: words a value picks are those of the top of the range, and a
 * passive has no line. So is a mod with a stat the descriptions do not know, values or not. A range needs `descriptions`
 * for the game's order of its lines: without them they are in the order of the mod's `stats`.
 *
 * In the mods' colour, without what the item adds: its quality raises nothing, and a fractured, crafted or desecrated
 * mod and a Vaal unique modifier have no colour or band of their own. A skill the mod grants is `itemSkillLines`'s to write.
 *
 * @throws for a mod not in `mods` or given another number of values than it has rolls, for values without `descriptions`,
 * a passive `passives` does not have, and a game text the data lacks.
 */
export function modLines(input: ModLinesInput, data: TooltipData): Line[] {
  const { id, values, mods } = input;
  // As an enchantment: a mod alone has no marks, and nothing raises it.
  const mod = lookUpMod(mods, 'enchants', { id, ...(values && { values }) });

  return summedLines([mod], modWriter(input, data));
}
