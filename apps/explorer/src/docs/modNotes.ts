/** The mods sheet's "How it works" notes: the mod, its lines, and where it rolls. */

import type { HowItWorks } from './howItWorks';
import { MOD_EXTRACTOR_HOW_IT_WORKS } from './itemNotes';

export const STAT_DESCRIPTIONS_HOW_IT_WORKS: HowItWorks = {
  text: "A mod's lines are written by GGG's stat descriptions: the blocks of stat_descriptions.csd that render its stats, which mod-extractor picks for every stat the mods roll (descriptions, stat-descriptions.json). renderRange writes a line over a roll's range, renderBlock at a value, in a browser through @poe2-toolkit/ggpk/stat-descriptions; shownValues gives the number a line prints, after its handlers (per minute shown per second, a negated value).",
  pkg: 'poe2-ggpk',
  readme: 'rendering-stats-in-a-browser',
  source: 'statDescriptions.ts',
};

export const MOD_TEXT_HOW_IT_WORKS: HowItWorks = {
  text: "A mod's lines are drawn in the game's text by tooltip-react's TooltipText: each line, its keyword links kept (statsMarkup, renderRange with markup), read by tooltip-core's markupLines in the colour of an item's mods, then drawn as a tooltip's body draws them, with no frame: the game's font, each word in its colour, a keyword underlined with its popup on hover. Its numbers option picks the numbers out (tooltip-core's pickNumbers) for the page's CSS to colour them apart (--poe2-tooltip-number-colour): a reading aid for a long list, not the game's look, which draws them in the line's colour.",
  pkg: 'poe2-tooltip-react',
  readme: 'the-games-text-outside-a-tooltip',
  source: 'TooltipView.tsx',
};

export const MOD_LINES_HOW_IT_WORKS: HowItWorks = {
  text: "A mod's lines as an item shows them, outside a whole tooltip, are tooltip-core's modLines: at its values, or over its whole range without them (the list), in the game's order with the descriptions. They say what the stat descriptions alone do not: whom in a jewel's radius the mod gives its stats to (radiusPassives: Small Passive Skills in Radius also grant ...) and the passive a value names (From Nothing's keystone, from passives). Where a value picks the words (the size of a ring, a conqueror's name), the range has those of its top: call it at each value to list them all.",
  pkg: 'poe2-tooltip-core',
  readme: 'one-mods-lines',
  source: 'modLines.ts',
};

export const MOD_HOW_IT_WORKS = [MOD_EXTRACTOR_HOW_IT_WORKS, STAT_DESCRIPTIONS_HOW_IT_WORKS, MOD_LINES_HOW_IT_WORKS, MOD_TEXT_HOW_IT_WORKS] as const;
