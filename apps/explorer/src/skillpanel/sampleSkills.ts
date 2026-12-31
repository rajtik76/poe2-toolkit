import type { PanelSlot, SkillPanelSceneData, SupportCharacter } from '@poe2-toolkit/skillpanel-scene';

/** The example character: the capacity of the in-game screenshot the window was measured on, "Str (4/4), Dex (0/9), Int (4/8)". */
export const SAMPLE_CHARACTER: SupportCharacter = { level: 22, attributes: { str: 20, dex: 45, int: 40 } };

/**
 * The example character's skills, those of the screenshots with the supports they had: two of an ascendancy, one a sceptre
 * grants, gems of its own, a minion skill with a command, a meta gem with a skill in it, and two free slots. The stat boxes stay empty: the game shows
 * its damage numbers there, which the toolkit does not compute. The three levels Exsanguinate has
 * from global modifiers are of a later screenshot of the character.
 */
const SAMPLE: readonly PanelSlot[] = [
  { skill: { gem: 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants', level: 7, source: 'passive', supports: ['Metadata/Items/Gems/SupportGemAdditionalRemnant', null] }, active: true, weaponSet: 1 },
  { skill: { gem: 'Metadata/Items/Gems/SkillGemExsanguinate', level: 7, levelFromGlobalModifiers: 3, source: 'passive', supports: ['Metadata/Items/Gems/SupportGemArcaneTempo', 'Metadata/Items/Gems/SupportGemBrutality'] }, weaponSet: 1 },
  { skill: { gem: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill', level: 6, source: 'item', supports: [null, null] }, active: true, weaponSet: 1, minions: 6 },
  { skill: { gem: 'Metadata/Items/Gem/SkillGemBonestorm', level: 5, supports: ['Metadata/Items/Gem/SupportGemBurgeon', 'Metadata/Items/Gems/SupportGemBrutality', null] }, weaponSet: 1, effect: true },
  { skill: { gem: 'Metadata/Items/Gem/SkillGemBoneCage', level: 7, supports: ['Metadata/Items/Gem/SupportGemSpellCascade', 'Metadata/Items/Gems/SupportGemBrutality', null] }, weaponSet: 1, effect: true },
  { skill: null },
  { skill: { gem: 'Metadata/Items/Gem/SkillGemRavenousSwarm', level: 4, supports: ['Metadata/Items/Gems/SupportGemDemolisher', null] }, active: true, weaponSet: 1, collapsed: true },
  { skill: { gem: 'Metadata/Items/Gems/SkillGemSkeletalSniper', level: 4, supports: [null, null] }, weaponSet: 1, minions: 0, warning: true },
  // A meta gem: Contagion, a skill, in its socket.
  { skill: { gem: 'Metadata/Items/Gems/SkillGemSpellTotem', level: 7, supports: ['Metadata/Items/Gems/SkillGemContagion', null] }, weaponSet: 1 },
  { skill: null },
];

/** The name of the sniper's command, whose slot the data leaves to the game to fill ("Command: {0}"). */
const COMMANDS: Readonly<Record<string, string>> = { 'Metadata/Items/Gems/SkillGemSkeletalSniper': 'Command: Gas Arrow' };

/** The example's slots, less the skills the data has no gem of, a command with its minion's icon, as the game draws it. */
export function sampleSkills(gems: SkillPanelSceneData['gems']): PanelSlot[] {
  return SAMPLE.filter(({ skill }) => skill === null || Object.hasOwn(gems, skill.gem)).map((slot) => {
    const command = slot.skill === null ? undefined : COMMANDS[slot.skill.gem];

    return slot.skill === null || command === undefined ? slot : { ...slot, commands: [{ name: command, icon: gems[slot.skill.gem]!.icon }] };
  });
}
