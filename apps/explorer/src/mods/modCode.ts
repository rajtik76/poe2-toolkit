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

  return `import { createCdnSource, exportTables, iconFile } from '@poe2-toolkit/ggpk';
import { renderBlock, renderRange, shownValues, statIndexOf } from '@poe2-toolkit/stat-descriptions';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { canRoll, gameTier, spawnWeight } from '@poe2-toolkit/mod-core';
import { rawModValues } from '@poe2-toolkit/mod-core';
import { markupLines, modLines, TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { TooltipText } from '@poe2-toolkit/tooltip-react';

${sourceSetup(patch, '[...MOD_COLUMNS, ...ITEM_COLUMNS, ...TOOLTIP_COLUMNS]')}

// Extractors: the mods with the stat descriptions that write them and the ladders of their tiers, the bases
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: items } = await extractItems(source);
const { data: tooltipData } = await extractTooltips(source); // the colours and the keyword popups of its lines
const mod = mods[${key}]!; // undefined for a key the data lacks
const shownRange = mod.rolls.map((roll) => [roll.displayMin, roll.displayMax]); // each roll's range as its line shows it
const units = mod.rolls.map((roll) => roll.unit); // how the line writes each raw value (its divisor, its rounding); undefined where as it is
const desecrated = mod.desecrated; // of the desecrated pool, never rolled naturally
const bloodforged = mod.bloodforged; // from a Bloodmark, always fractured; undefined where not
const essenceClasses = mod.essenceItemClasses; // the item classes an essence puts it on; undefined for none
const emotionBases = mod.liquidEmotionBases; // the jewels a Liquid Emotion puts it on, by the bases' ids; undefined for none
const raises = mod.rolls.map((roll) => roll.raises); // which other mods of its item each roll raises; undefined for none
const named = mod.rolls.map((roll) => roll.named); // true where a roll's value stands for a name (Mageblood's legacy), no amount; undefined where not
const grantedSkills = mod.grantedSkills; // the skills it grants, each its gem, name, icon and levels; undefined for none

// Its lines over its range, and at a roll
const index = statIndexOf(descriptions);
const stats = mod.rolls.map((roll) => roll.stat);
const range = renderRange(index, stats, mod.rolls.map((roll) => roll.min), mod.rolls.map((roll) => roll.max)).lines;
const values = [${values.join(', ')}];
const lines = renderBlock(index, stats, values).lines;

// The way back: the numbers the lines show, and the raw values they come from
const shown = shownValues(index, stats, values);
const raw = rawModValues(index, mod, shown, lines);

// Its lines as an item shows them, with whom in a jewel's radius it gives its stats to; over its range without values
const itemLines = modLines({ id: ${key}, values, mods, descriptions }, tooltipData);${onBase}

// React: its lines in the game's text, a keyword underlined with its popup (the range kept with its links: markup);
// numbers picks the numbers out for the page's CSS to colour (--poe2-tooltip-number-colour), the line's colour until set
const markup = renderRange(index, stats, mod.rolls.map((roll) => roll.min), mod.rolls.map((roll) => roll.max), { markup: true }).lines;

export function ModLines() {
  return (
    <TooltipText
      lines={markup.flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, tooltipData))}
      data={tooltipData}
      numbers
      artUrl={(reference) => \`/icons/\${iconFile(reference)}\`}
    />
  );
}`;
}
