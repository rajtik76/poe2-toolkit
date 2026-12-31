import { panelSkills } from '@poe2-toolkit/gem-core';
import type { Gem } from '@poe2-toolkit/gem-extractor';
import type { PanelSkill } from '@poe2-toolkit/gem-extractor/skill-types';
import type { GemSource } from './gemBundle';

/**
 * A character's skills, for the boxes a support gem's tooltip shows under it: the game lists the player's own skills
 * there, and the explorer has no player. The skills of the in-game screenshot the boxes were checked against (Potent
 * Exposure, 1.0.0.4.3), Freezing Mark with the four supports it had, and a few other kinds (minion, warcry, spell, melee,
 * damage over time) so most supports take something. Gem keys, in the order the boxes list them.
 */
export const SAMPLE_SKILLS: readonly { gem: string; supports?: readonly string[] }[] = [
  { gem: 'Metadata/Items/Gem/SkillGemOilGrenade' },
  { gem: 'Metadata/Items/Gems/SkillGemHeraldOfIce' },
  { gem: 'Metadata/Items/Gem/SkillGemPermafrostBolts' },
  { gem: 'Metadata/Items/Gem/SkillGemFragmentationRounds' },
  { gem: 'Metadata/Items/Gems/SkillGemThunderstorm' },
  { gem: 'Metadata/Items/Gem/SkillGemWindDancer' },
  { gem: 'Metadata/Items/Gem/SkillGemPlayerDefaultCrossbow' },
  { gem: 'Metadata/Items/Gem/SkillGemShardScavenger' },
  { gem: 'Metadata/Items/Gems/SkillGemEternalRage' },
  { gem: 'Metadata/Items/Gem/SkillGemFreezingMark', supports: ['Metadata/Items/Gems/SupportGemPersistenceTwo', 'Metadata/Items/Gems/SupportGemEternalMark', 'Metadata/Items/Gems/SupportGemLightningExposure', 'Metadata/Items/Gems/SupportGemChargedMark'] },
  { gem: 'Metadata/Items/Gems/SkillGemRaiseZombie' },
  { gem: 'Metadata/Items/Gems/SkillGemInfernalCry' },
  { gem: 'Metadata/Items/Gems/SkillGemSpark' },
  { gem: 'Metadata/Items/Gems/SkillGemRollingSlam' },
  { gem: 'Metadata/Items/Gems/SkillGemContagion' },
];

/** The sample skills as gem-extractor's `supportPanel` reads them, each read by gem-core's `panelSkills`, a skill in a meta gem on its own. A key the data does not have is left out. */
export function samplePanelSkills(source: GemSource, skills = SAMPLE_SKILLS): PanelSkill[] {
  return skills.flatMap(({ gem, supports = [] }) => panelSkills(source, { gem, supports }));
}

/** The supports socketed in the sample skills, one per socket, for the brackets of a support's requirement row. A key the data does not have is left out. */
export function sampleSupports(source: GemSource, skills = SAMPLE_SKILLS): Gem[] {
  return skills.flatMap(({ supports = [] }) => supports.flatMap((key) => (Object.hasOwn(source.gems, key) ? [source.gems[key]!] : [])));
}

/** Whether the sample character has the support socketed; one it has not counts as one in its inventory. */
export function sampleSocketed(key: string, skills = SAMPLE_SKILLS): boolean {
  return skills.some(({ supports = [] }) => supports.includes(key));
}
