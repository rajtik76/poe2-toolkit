/**
 * The Docs tab of the gems sheet: a sentence or two per fact about a gem, each pointing to the section of
 * gem-extractor's README and DATA.md that explains it in full. The depth stays there; these only say where to look.
 */

import type { Gem, GemScaling } from '@poe2-toolkit/gem-extractor';
import type { HowItWorks } from './howItWorks';

const PKG = 'poe2-gem-extractor';
const DATA = `packages/${PKG}/DATA.md`;

const ART = { label: 'DATA.md: art', path: `${DATA}#art` };

export const GEM_RECORD_NOTE: HowItWorks = {
  pkg: PKG,
  text: "One flat record per gem: SkillGems joined through GemEffects and GrantedEffects to ActiveSkills, keyed by the last segment of the base item's id. Gems GGG marks as unreleased are left out.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: the join chain', path: `${DATA}#the-join-chain-from-item-to-effect` }],
};

export const SUPPORT_NOTE: HowItWorks = {
  pkg: PKG,
  text: 'A support takes its text from GemEffects.SupportText and its icon from SupportGems. No support has hover art, and it requires no attributes at any level.',
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [ART],
};

export const SKILL_NOTE: HowItWorks = {
  pkg: PKG,
  text: "Text and icon come from the gem's active skill. Hover art is SkillGems.UI_Image, which most gems lack: a null there is the game's data, not a miss.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [ART],
};

export const TEMPLATE_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The game names this gem with a slot it fills per gem, with the bound monster. name drops the slot, nameTemplate keeps the game's string.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
};

export const REQUIREMENTS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "Each level's character level comes from the gem's level progression, its attributes from Path of Building's formula (gemStatRequirement) on the weights in req.",
  readme: 'how-it-works',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: requirements', path: `${DATA}#requirements-and-the-level-curve` }],
};

export const SCALING_NOTE: HowItWorks = {
  pkg: PKG,
  text: "Each level's stats rendered through the skill's own description files, the way Path of Building builds the tooltip. Quality lines are resolved at 20 quality, each through the file that words the stat: another set's when the first set's does not.",
  readme: 'how-it-works',
  source: 'buildGems.ts',
  also: [
    { label: 'DATA.md: per-level data', path: `${DATA}#per-level-data` },
    { label: 'DATA.md: stat text', path: `${DATA}#stat-text-which-csd-file-a-gem-uses` },
    { label: 'DATA.md: quality', path: `${DATA}#quality` },
  ],
};

export const RANGE_NOTE: HowItWorks = {
  pkg: PKG,
  text: "maxLevel is the level the gem reaches without +level bonuses, as Path of Building counts it. range renders each stat set at the first level and at maxLevel and merges them through ggpk's renderRange, so the numbers pair by stat, not by their place in the text.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
};

export const COSTS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "costs pairs each amount with its cost type (CostTypes): the resource, the game's text, and a divisor that turns a per-minute cost into per second. reservation is flat Spirit; a support's multipliers come with it. qualityRange renders the quality bonus from 0 to 20 quality.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: per-level data', path: `${DATA}#per-level-data` }],
};

export const STAT_SETS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The skill has further stat sets, each under its label. A set starts from the first set's stats and drops the ones it ignores.",
  readme: 'how-it-works',
  source: 'buildGems.ts',
};

export const ICONS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "icon, hoverImage and itemArt (the gem as an item) stay game references in the data. buildGemIcons decodes them to PNG under the file name iconFile gives, and counts what it could not decode.",
  readme: 'icons-the-decoded-pngs-gemiconsresult',
  source: 'buildIcons.ts',
  also: [ART],
};

export const TOOLTIP_ART_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The tooltip's own art (title bar, the background of a gem with no hover image, the stat line band, separator, icon frame) is in no table. tooltipArt names the sprites Path of Building's tooltip draws; lineage picks the title bar.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [ART],
};

/** The notes that apply to a gem, in the order of its tabs. */
export function gemNotes(gem: Gem, scaling: GemScaling | undefined): HowItWorks[] {
  return [
    GEM_RECORD_NOTE,
    gem.kind === 'support' ? SUPPORT_NOTE : SKILL_NOTE,
    ...(gem.nameTemplate === undefined ? [] : [TEMPLATE_NOTE]),
    REQUIREMENTS_NOTE,
    SCALING_NOTE,
    COSTS_NOTE,
    ...(scaling?.range ? [RANGE_NOTE] : []),
    ...(scaling?.levels.some((level) => level.additionalStatSets) ? [STAT_SETS_NOTE] : []),
    ICONS_NOTE,
    TOOLTIP_ART_NOTE,
  ];
}
