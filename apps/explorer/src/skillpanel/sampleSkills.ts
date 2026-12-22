import type { PanelSkill, SkillPanelSceneData, SupportCharacter } from '@poe2-toolkit/skillpanel-scene';

/** The example character: the capacity of the in-game screenshot the window was measured on, "Str (4/4), Dex (0/9), Int (4/8)". */
export const SAMPLE_CHARACTER: SupportCharacter = { level: 22, attributes: { str: 20, dex: 45, int: 40 } };

/**
 * The example character's skills, those of the screenshots: two of an ascendancy, one a sceptre grants, gems of its own,
 * a minion skill with a command, a weapon's default attack. The stat boxes' texts and the command's name are the game's
 * own numbers and words there: no package computes them.
 */
const SAMPLE: readonly PanelSkill[] = [
  { skill: { gem: 'SkillGemAscendancyLifeRemnants', level: 7, source: 'passive', supports: ['SupportGemAdditionalRemnant', null] }, active: true, weaponSet: 1, stat: '-' },
  { skill: { gem: 'SkillGemExsanguinate', level: 7, source: 'passive', supports: ['SupportGemArcaneTempo', null] }, weaponSet: 1, stat: 'DPS: 237' },
  { skill: { gem: 'SkillGemSkeletalWarriorWeaponSkill', level: 6, source: 'item', supports: [null, null] }, active: true, weaponSet: 1, minions: 6 },
  { skill: { gem: 'SkillGemBonestorm', level: 5, supports: ['SupportGemBurgeon', null] }, weaponSet: 1, stat: 'DPS: 757', effect: true },
  { skill: { gem: 'SkillGemBoneCage', level: 7, supports: [null, null] }, weaponSet: 1, stat: 'DPS: 233', effect: true, collapsed: true },
  { skill: { gem: 'SkillGemRavenousSwarm', level: 4, supports: [null, null] }, active: true, weaponSet: 1, stat: '-', collapsed: true },
  { skill: { gem: 'SkillGemSkeletalSniper', level: 4, supports: [null, null] }, weaponSet: 1, minions: 0, warning: true },
];

/** The name of the sniper's command, whose slot the data leaves to the game to fill ("Command: {0}"). */
const COMMANDS: Readonly<Record<string, string>> = { SkillGemSkeletalSniper: 'Command: Gas Arrow' };

/** The example's skills the data has the gems of, a command with its minion's icon, as the game draws it. */
export function sampleSkills(gems: SkillPanelSceneData['gems']): PanelSkill[] {
  return SAMPLE.filter(({ skill }) => Object.hasOwn(gems, skill.gem)).map((shown) => {
    const command = COMMANDS[shown.skill.gem];

    return command === undefined ? shown : { ...shown, commands: [{ name: command, icon: gems[shown.skill.gem]!.icon, stat: '-' }] };
  });
}
