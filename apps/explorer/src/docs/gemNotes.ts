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
  text: "One flat record per gem: SkillGems joined through GemEffects and GrantedEffects to ActiveSkills, keyed by the last segment of the base item's id, with the whole id as itemId. Gems GGG marks as unreleased are left out. type is what the game calls the gem, active, support or meta (SkillGems.GemType), the sheet's filter; kind is the same with a meta gem as spirit, its first name.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: the join chain', path: `${DATA}#the-join-chain-from-item-to-effect` }],
};

export const SUPPORT_NOTE: HowItWorks = {
  pkg: PKG,
  text: "A support takes its text from GemEffects.SupportText and its icon from SupportGems. No support has hover art, and its level curve requires no attributes. supportRequirement is what it takes of the character's support gem capacity instead: 5 of each attribute it weighs, the number from the game's own text (ClientStrings.SupportGemCountInfoPopup), as no table holds it.",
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
  source: 'skillScaling.ts',
  also: [
    { label: 'DATA.md: per-level data', path: `${DATA}#per-level-data` },
    { label: 'DATA.md: stat text', path: `${DATA}#stat-text-which-csd-file-a-gem-uses` },
    { label: 'DATA.md: quality', path: `${DATA}#quality` },
  ],
};

export const RANGE_NOTE: HowItWorks = {
  pkg: PKG,
  text: "maxLevel is the level the gem reaches without +level bonuses; a gem of one fixed level (Pinnacle of Power, 20) has it as minLevel too. range renders each stat set at the first level and at maxLevel and merges them through ggpk's renderRange, so the numbers pair by stat, not by their place in the text.",
  readme: 'data-the-gems-gemdata',
  source: 'skillScaling.ts',
};

export const COSTS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "costs pairs each amount with its cost type (CostTypes): the resource, the game's text, and a divisor that turns a per-minute cost into per second. A cost of 0 is there too, as the game shows it. reservation is flat Spirit; a support's multipliers come with it. qualityRange renders the quality bonus from 0 to 20 quality. qualityBonuses has it as data, which qualityLines works out at any quality.",
  readme: 'data-the-gems-gemdata',
  source: 'skillScaling.ts',
  also: [{ label: 'DATA.md: per-level data', path: `${DATA}#per-level-data` }],
};

export const STAT_SETS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The skill has further stat sets, each under its label. A set starts from the first set's stats and drops the ones it ignores.",
  readme: 'how-it-works',
  source: 'skillScaling.ts',
};

export const ATTACK_NOTE: HowItWorks = {
  pkg: PKG,
  text: "An attack's numbers against its weapon, as Path of Building reads them: attackSpeed is 100 plus AttackSpeedMultiplier, attackDamage 100 plus BaseMultiplier / 100, attackTime the fixed AttackTime in seconds, addedAttackTime what the attack takes beyond its weapon's. A further stat set has its own attackDamage.",
  readme: 'data-the-gems-gemdata',
  source: 'skillScaling.ts',
  also: [{ label: 'DATA.md: attack data', path: `${DATA}#attack-data` }],
};

export const GRANTED_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The gem grants further skills (GemEffects.AdditionalGrantedEffects), each scaled like the main one. displayOrder is the order the game lists them in, GrantedEffectDisplayOrder resolved as Path of Building does.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: further granted skills', path: `${DATA}#further-granted-skills` }],
};

export const FAMILIES_NOTE: HowItWorks = {
  pkg: PKG,
  text: "A support's families come from SupportGems.Family. Two supports that share a family do not stack on one skill: only one applies.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: support families', path: `${DATA}#support-families` }],
};

export const TIER_NOTE: HowItWorks = {
  pkg: PKG,
  text: "tier is the lowest level of an uncut gem that makes the gem; the game's tooltip does not show it. It is the column dat-schema names SkillGems.CraftingLevel, which Path of Building reads as Tier; dat-schema's own Tier column is another.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [{ label: 'DATA.md: pitfalls', path: `${DATA}#pitfalls` }],
};

export const FLAVOUR_NOTE: HowItWorks = {
  pkg: PKG,
  text: "flavourText is SupportGems.FlavourText, the game's lines each trimmed, as Path of Building splits them. Every lineage support has one.",
  readme: 'data-the-gems-gemdata',
  source: 'buildGems.ts',
  also: [ART],
};

export const WEAPON_NOTE: HowItWorks = {
  pkg: PKG,
  text: "The weapons the skill needs: ActiveSkills.WeaponRequirements, its item classes, and the game's own text or the classes' category names. Every class the data lists is kept, where Path of Building drops the ones its own map lacks.",
  readme: 'data-the-gems-gemdata',
  source: 'weaponRequirement.ts',
  also: [{ label: 'DATA.md: weapon requirements', path: `${DATA}#weapon-requirements` }],
};

export const SKILL_TYPES_NOTE: HowItWorks = {
  pkg: PKG,
  text: "Which skills a support supports comes from skill types (ActiveSkillType): a skill's ActiveSkills.ActiveSkillTypes against a support's GrantedEffects.AllowedActiveSkillTypes and ExcludedActiveSkillTypes, postfix expressions with AND, OR and NOT. canSupport reads them as Path of Building does; a skill the gem grants is checked on its own, as the game's Supportable Skills panel shows.",
  readme: 'data-the-gems-gemdata',
  source: 'skillTypes.ts',
  also: [{ label: 'DATA.md: skill types and support rules', path: `${DATA}#skill-types-and-support-rules` }],
};

export const ICONS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "icon, hoverImage, itemArt (the gem as an item) and a lineage support's socketArt (what it shows in a socket of the skills window) stay game references in the data. buildGemIcons decodes them to PNG under the file name iconFile gives, and counts what it could not decode.",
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

export const ORIGINS_NOTE: HowItWorks = {
  pkg: PKG,
  text: "origins are the ways a player gets the gem, each read from the table that leads to it: cut from an uncut gem (SkillGems.CraftingTypes), a lineage drop, a passive, a mod or an item base that grants it (of its own, or by its implicit: a Parrying Dagger's Parry), a weapon's default attack, a Remnant recipe, another gem. No column marks a gem obtainable; an empty list is a gem the game no longer gives, checked against the uncut gem's list in the game. ascendancies names the ascendancy whose passive grants the skill (PassiveSkills.Ascendancy).",
  readme: 'data-the-gems-gemdata',
  source: 'origins.ts',
  also: [{ label: 'DATA.md: how a player gets a gem', path: `${DATA}#how-a-player-gets-a-gem` }],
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
    ...(scaling?.levels.some((level) => level.attackDamage !== null || level.attackSpeed !== null || level.attackTime !== null) ? [ATTACK_NOTE] : []),
    ...(scaling?.grantedSkills.length ? [GRANTED_NOTE] : []),
    ...(gem.families.length ? [FAMILIES_NOTE] : []),
    ...(gem.weaponRequirement ? [WEAPON_NOTE] : []),
    ...(gem.tier === null ? [] : [TIER_NOTE]),
    ORIGINS_NOTE,
    ...(gem.flavourText === null ? [] : [FLAVOUR_NOTE]),
    ...(gem.skillTypes || gem.supportRule ? [SKILL_TYPES_NOTE] : []),
    ICONS_NOTE,
    TOOLTIP_ART_NOTE,
  ];
}
