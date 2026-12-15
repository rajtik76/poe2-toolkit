import { panelSkill } from '@poe2-toolkit/gem-extractor/skill-types';
import type { PanelSkill } from '@poe2-toolkit/gem-extractor/skill-types';
import type { GemSource } from './gemBundle';

/**
 * A character's skills, for the boxes a support gem's tooltip shows under it: the game lists the player's own skills
 * there, and the explorer has no player. The skills of the in-game screenshot the boxes were checked against (Potent
 * Exposure, 1.0.0.4.3), Freezing Mark with the four supports it had, and a few other kinds (minion, warcry, spell, melee,
 * damage over time) so most supports take something. Gem keys, in the order the boxes list them.
 */
export const SAMPLE_SKILLS: readonly { gem: string; supports?: readonly string[] }[] = [
  { gem: 'SkillGemOilGrenade' },
  { gem: 'SkillGemHeraldOfIce' },
  { gem: 'SkillGemPermafrostBolts' },
  { gem: 'SkillGemFragmentationRounds' },
  { gem: 'SkillGemThunderstorm' },
  { gem: 'SkillGemWindDancer' },
  { gem: 'SkillGemPlayerDefaultCrossbow' },
  { gem: 'SkillGemShardScavenger' },
  { gem: 'SkillGemEternalRage' },
  { gem: 'SkillGemFreezingMark', supports: ['SupportGemPersistenceTwo', 'SupportGemEternalMark', 'SupportGemLightningExposure', 'SupportGemChargedMark'] },
  { gem: 'SkillGemRaiseZombie' },
  { gem: 'SkillGemInfernalCry' },
  { gem: 'SkillGemSpark' },
  { gem: 'SkillGemRollingSlam' },
  { gem: 'SkillGemContagion' },
];

/** The sample skills as gem-extractor's `supportPanel` reads them, each read by its `panelSkill`. A key the data does not have is left out. */
export function samplePanelSkills(source: GemSource, skills = SAMPLE_SKILLS): PanelSkill[] {
  return skills.flatMap(({ gem, supports = [] }) => panelSkill(source, gem, supports) ?? []);
}
