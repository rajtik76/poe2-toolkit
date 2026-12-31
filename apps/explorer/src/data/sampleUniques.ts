import type { UniqueDefinition } from '@poe2-toolkit/item-core';

/**
 * The explorer's uniques as an app supplies them to item-core: the game's data has no unique's base, mods or sockets.
 * Taken from Path of Building's `src/Export/Uniques/*.lua` (each unique's mods by mod-extractor's id, its `Sockets:`
 * line, its variants as choices). The toolkit ships none: this is the explorer's own data, to show what a definition
 * does.
 */
export const SAMPLE_UNIQUES: readonly UniqueDefinition[] = [
  // body.lua: "Sockets: J J J J J J" (poe2db: "Has 6 Jewel Sockets (Hidden)"); its own mod takes its base's energy
  // shield and requirements away (the game's tooltip shows neither).
  { unique: 'Tabula Rasa', base: 'Garment', jewelSockets: 6, explicits: [{ id: 'RemoveStatsFromTabulaRasa' }] },
  // belt.lua, its current variant: one or two charm slots, where its base has up to three. A Vaal unique.
  {
    unique: 'Soul Tether',
    base: 'Long Belt',
    implicits: [{ id: 'BeltImplicitIncreasedCharmDuration1' }, { id: 'BeltImplicitCharmSlots3', rolls: [[1, 2]] }],
    explicits: [{ id: 'UniqueIncreasedEnergyShield2' }, { id: 'UniqueIntelligence11' }, { id: 'UniqueLoseEnergyShieldPerSecond1' }, { id: 'UniqueLifeLeechExcessToEnergyShield1' }],
  },
  // ring.lua: "Sockets: J", its current variant.
  {
    unique: "Safrin's Resolve",
    base: 'Ring',
    jewelSockets: 1,
    explicits: [{ id: 'UniqueOnlySocketRubyJewel1' }, { id: 'UniqueItemFoundRarityIncrease15' }, { id: 'UniqueAllAttributes9' }, { id: 'UniqueColdAndLightningResPerFireResItem1' }],
  },
  // body.lua: six sockets, its variants (the slot its soul cores count as) and alt variants (its defence) as two choices.
  {
    unique: "Atziri's Splendour",
    base: 'Sacrificial Regalia',
    sockets: 6,
    explicits: [
      { id: 'UniqueOnlySocketSoulCores1' },
      { id: 'UniqueLocalNoAttributeRequirements1' },
      { id: 'UniqueAtziriSplendourArmourEvasionAndEnergyShield1', when: { defence: ['all'] } },
      { id: 'UniqueAtziriSplendourArmour1', when: { defence: ['armour'] } },
      { id: 'UniqueAtziriSplendourEvasion1', when: { defence: ['evasion'] } },
      { id: 'UniqueAtziriSplendourEnergyShield1', when: { defence: ['energyShield'] } },
      { id: 'UniqueAtziriSplendourArmourAndEvasion1', when: { defence: ['armourEvasion'] } },
      { id: 'UniqueAtziriSplendourArmourAndEnergyShield1', when: { defence: ['armourEnergyShield'] } },
      { id: 'UniqueAtziriSplendourEnergyShieldAndEvasion1', when: { defence: ['evasionEnergyShield'] } },
      { id: 'UniqueAllResistances27' },
      { id: 'UniqueCorruptedSkillGemManaCostConvertedToLife1' },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromHelmet1', when: { slot: ['helmet'] } },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromGloves1', when: { slot: ['gloves'] } },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromBoots1', when: { slot: ['boots'] } },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromShield1', when: { slot: ['shield'] } },
    ],
    choices: [
      {
        id: 'slot',
        label: 'Soul cores count as',
        options: [
          { id: 'helmet', label: 'Helmet' },
          { id: 'gloves', label: 'Gloves' },
          { id: 'boots', label: 'Boots' },
          { id: 'shield', label: 'Shield' },
        ],
      },
      {
        id: 'defence',
        label: 'Defence',
        options: [
          { id: 'all', label: 'Armour/Evasion/Energy Shield' },
          { id: 'armour', label: 'Armour' },
          { id: 'evasion', label: 'Evasion' },
          { id: 'energyShield', label: 'Energy Shield' },
          { id: 'armourEvasion', label: 'Armour/Evasion' },
          { id: 'armourEnergyShield', label: 'Armour/Energy Shield' },
          { id: 'evasionEnergyShield', label: 'Evasion/Energy Shield' },
        ],
      },
    ],
  },
  // jewel.lua: one name on three bases, each its own mod and art.
  {
    unique: 'Grand Spectrum',
    base: 'Ruby',
    explicits: [
      { id: 'UniqueMaximumLifePerStackableJewel1', when: { jewel: ['ruby'] } },
      { id: 'UniqueMaximumSpiritPerStackableJewel1', when: { jewel: ['emerald'] } },
      { id: 'UniqueAllResistancePerStackableJewel1', when: { jewel: ['sapphire'] } },
    ],
    choices: [
      {
        id: 'jewel',
        label: 'Jewel',
        options: [
          { id: 'ruby', label: 'Ruby', base: 'Ruby', variant: 0 },
          { id: 'emerald', label: 'Emerald', base: 'Emerald', variant: 1 },
          { id: 'sapphire', label: 'Sapphire', base: 'Sapphire', variant: 2 },
        ],
      },
    ],
  },
  // sceptre.lua: its current variants (Fire, Cold, Lightning), each on the row of Shrine Sceptre that grants its
  // Purity, in its own art.
  {
    unique: 'Guiding Palm',
    base: 'Shrine Sceptre',
    explicits: [
      { id: 'UniqueNearbyAlliesAddedFireDamage1', when: { element: ['fire'] } },
      { id: 'UniqueNearbyAlliesAddedColdDamage1', when: { element: ['cold'] } },
      { id: 'UniqueNearbyAlliesAddedLightningDamage1', when: { element: ['lightning'] } },
      { id: 'UniqueAllAttributes2' },
      { id: 'UniqueLightRadius9' },
      { id: 'UniqueBaseLifeRegenToAllies1' },
    ],
    choices: [
      {
        id: 'element',
        label: 'Element',
        options: [
          { id: 'fire', label: 'Fire', baseVariant: 'FourSceptre6a', variant: 0 },
          { id: 'cold', label: 'Cold', baseVariant: 'FourSceptre6b', variant: 1 },
          { id: 'lightning', label: 'Lightning', baseVariant: 'FourSceptre6c', variant: 2 },
        ],
      },
    ],
  },
  // body.lua: three mods that each grant a Herald, and write no line of their own (mod-extractor's grantedSkills).
  {
    unique: 'The Coming Calamity',
    base: 'Heroic Armour',
    explicits: [
      { id: 'UniqueGrantsHeraldOfAsh1' },
      { id: 'UniqueGrantsHeraldOfIce1' },
      { id: 'UniqueGrantsHeraldOfThunder1' },
      { id: 'UniqueAllResistances20' },
      { id: 'UniqueEnemiesInPresenceNoElementalResist1' },
      { id: 'UniqueHeraldDamage1' },
    ],
  },
  // wand.lua: "Base Implicits: false" and "Grants Skill: Level (1-20) Mana Drain", a skill no mod of the game's data
  // gives (a skill line, in place of Galvanic Wand's Galvanic Field); Raise Husk is its mod's.
  {
    unique: 'Grasp of Undeath',
    base: 'Galvanic Wand',
    implicits: [{ skill: 'Metadata/Items/Gem/SkillGemManaDrain' }],
    explicits: [
      { id: 'UniqueGlobalSpellGemsLevel4' },
      { id: 'UniqueGrantsRaiseHuskSkill1' },
      { id: 'UniqueIncreasedCastSpeed24' },
      { id: 'UniqueMinionLife5' },
      { id: 'UniqueSpellsRemoveLifeFromNearbyMinion1' },
      { id: 'UniqueSpellsTriggerRaiseHuskOnKillingNearbyMinion1' },
    ],
  },
  // sceptre.lua: on the row of Shrine Sceptre only a unique is on, which grants Impurity.
  {
    unique: 'Palm of the Dreamer',
    base: 'Shrine Sceptre',
    baseVariant: 'FourSceptreUnique1',
    explicits: [
      { id: 'UniqueNearbyAlliesAddedChaosDamage1' },
      { id: 'UniqueAllAttributes17' },
      { id: 'UniqueLightRadius20' },
      { id: 'SkillEffectDurationUnique__4' },
      { id: 'UniqueDamageGainedAsChaos1' },
      { id: 'UniqueChaosShrine1' },
    ],
  },
];
