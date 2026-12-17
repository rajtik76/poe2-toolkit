import { sourceSetup } from '../inspector/sourceSetup';

/**
 * The calls that produce each tab of a mod: its entry, its lines over its range and at a roll, the raw values back from
 * the numbers they show, and on a base the weight it rolls with and the tier the game shows. `base` is one it rolls on.
 */
export function modCode(id: string, values: readonly number[], base: string | null, patch: string): string {
  const key = JSON.stringify(id);
  const onBase =
    base === null
      ? ''
      : `

// On a base it rolls on: the weight it rolls with, and the tier the game's advanced tooltip shows (T1 the best)
const item = items[${JSON.stringify(base)}]!;
const rolls = canRoll(item, mod); // its domain, its first matching spawn weight
const weight = spawnWeight(item, mod);
const tier = gameTier(item, ladders, ${key}); // null for a mod without a ladder`;

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { renderBlock, renderRange, shownValues, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { canRoll, gameTier, spawnWeight } from '@poe2-toolkit/mod-extractor/rolls';
import { rawModValues } from '@poe2-toolkit/mod-extractor/values';

${sourceSetup(patch, '[...MOD_COLUMNS, ...ITEM_COLUMNS]')}

// Extractors: the mods with the stat descriptions that write them and the ladders of their tiers, the bases
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: items } = await extractItems(source);
const mod = mods[${key}]!; // undefined for a key the data lacks

// Its lines over its range, and at a roll
const index = statIndexOf(descriptions);
const stats = mod.rolls.map((roll) => roll.stat);
const range = renderRange(index, stats, mod.rolls.map((roll) => roll.min), mod.rolls.map((roll) => roll.max)).lines;
const values = [${values.join(', ')}];
const lines = renderBlock(index, stats, values).lines;

// The way back: the numbers the lines show, and the raw values they come from
const shown = shownValues(index, stats, values);
const raw = rawModValues(index, mod, shown, lines);${onBase}`;
}
