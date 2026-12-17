/** The mods sheet's "How it works" notes: the mod, its lines, and where it rolls. */

import type { HowItWorks } from './howItWorks';
import { MOD_EXTRACTOR_HOW_IT_WORKS } from './itemNotes';

export const STAT_DESCRIPTIONS_HOW_IT_WORKS: HowItWorks = {
  text: "A mod's lines are written by GGG's stat descriptions: the blocks of stat_descriptions.csd that render its stats, which mod-extractor picks for every stat the mods roll (descriptions, stat-descriptions.json). renderRange writes a line over a roll's range, renderBlock at a value, in a browser through @poe2-toolkit/ggpk/stat-descriptions; shownValues gives the number a line prints, after its handlers (per minute shown per second, a negated value).",
  pkg: 'poe2-ggpk',
  readme: 'rendering-stats-in-a-browser',
  source: 'statDescriptions.ts',
};

export const MOD_HOW_IT_WORKS = [MOD_EXTRACTOR_HOW_IT_WORKS, STAT_DESCRIPTIONS_HOW_IT_WORKS] as const;
