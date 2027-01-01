import type { TreeNode } from '@poe2-toolkit/tree-core';

import type {
  ItemTooltipInput, TooltipGemRequirement, TooltipInput,
  TooltipAugment, TooltipData, TooltipGem, TooltipGemScaling, TooltipGrantedSkill, TooltipItem, TooltipMod, TooltipSkillLevel,
  TooltipSkillRange,
} from '../src/index.js';

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });

export const DATA: TooltipData = {
  colours: { augmented: '#8888ff', default: '#7f7f7f', magic: '#8888ff', unique: '#af6025', skillpopuptitle: '#f9e6ca', title: '#e7b478', valuedefault: '#dbd9ce', fire: '#d64119' },
  keywords: {
    Hit: { term: 'Hit Damage', definition: 'Any damage that isn\'t damage over time is [Hit] damage.' },
    Ignite: { term: 'Ignite', definition: 'Ignite is an [Ailments|Ailment] that deals [Fire] damage.\r\n\r\nIt lasts 4 seconds.' },
    Fire: { term: 'Fire Damage', definition: 'One of the five damage types.' },
    Spell: { term: 'Spells', definition: 'Skills you cast.' },
    Critical: { term: 'Critical Hit', definition: 'A stronger hit.' },
    Spirit: { term: 'Spirit', definition: 'Reserved by persistent skills.' },
    Augment: { term: 'Augment', definition: 'Socketed into equipment.' },
    Rune: { term: 'Runes', definition: 'An augment.' },
    SocketBound: { term: 'Socket-bound', definition: 'Cannot be replaced.' },
    ShamanOnlyMods: { term: 'Bonded Modifiers', definition: 'Active for a Shaman.' },
    SupportGemCategory: { term: 'Support Gem Category', definition: 'One support of a category per skill.' },
    SupportGemRequirements: { term: 'Support Gem Requirements', definition: 'A cumulative Attribute requirement.' },
  },
  art: {
    passive: {
      headers: { normal: header('normal'), notable: header('notable'), keystone: header('keystone'), jewel: header('jewel') },
    },
    gem: { title: 'gem-title', titleLineage: 'gem-title-lineage', background: 'gem-bg', statLine: 'gem-band', separator: 'gem-sep', iconFrame: 'gem-frame', tabActive: header('tab-on'), tabInactive: header('tab-off'), tabDivider: 'tab-line',
      border: 'gem-border',
      supportBox: { supportable: 'gem-box-supportable', unsupportable: 'gem-box-unsupportable', branch: 'gem-box-branch', lastBranch: 'gem-box-last' },
    },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {
    Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' },
    Fear: { name: 'Concentrated Liquid Fear', icon: 'Art/Fear.dds' },
  },
  images: { support_context_spell: 'Art/SupportContextTriggerSpell' },
  frames: {
    Currency: {
      header: header('currency'),
      headerDouble: header('currency'),
      doubleLine: false,
      separator: 'currency-sep',
      colour: '#aa9e82',
    },
    Normal: { header: header('normal'), headerDouble: header('normal'), doubleLine: false, separator: 'normal-sep', colour: '#c8c8c8' },
    Magic: { header: header('magic'), headerDouble: header('magic'), doubleLine: false, separator: 'magic-sep', colour: '#7b97ff' },
    Rare: { header: header('rare-single'), headerDouble: header('rare'), doubleLine: true, separator: 'rare-sep', colour: '#ffe157' },
    Unique: { header: header('unique-single'), headerDouble: header('unique'), doubleLine: true, separator: 'unique-sep', colour: '#f16b22' },
  },
  // The rows of ClientStrings the gem tooltip reads, as the game words them.
  strings: {
    Level: 'Level',
    ItemDisplaySkillGemLevelFromGem: '{0} Level from Gem',
    ItemDisplaySkillGemLevelsFromGem: '{0} Levels from Gem',
    ItemDisplaySkillGemLevelFromGemMaxLevel: '{0} Level from Gem (Max)',
    ItemDisplaySkillGemLevelsFromGemMaxLevel: '{0} Levels from Gem (Max)',
    ItemDisplaySkillGemPlusLevelFromGlobalStats: '+{0} Level from Global Modifiers',
    ItemDisplaySkillGemPlusLevelsFromGlobalStats: '+{0} Levels from Global Modifiers',
    ItemDisplaySkillGemMinusLevelFromGlobalStats: '-{0} Level from Global Modifiers',
    ItemDisplaySkillGemMinusLevelsFromGlobalStats: '-{0} Levels from Global Modifiers',
    ItemDisplaySkillGemPlusLevelFromCorruption: '+{0} Level from Corruption',
    ItemDisplaySkillGemPlusLevelsFromCorruption: '+{0} Levels from Corruption',
    ItemDisplaySkillGemMinusLevelFromCorruption: '-{0} Level from Corruption',
    ItemDisplaySkillGemMinusLevelsFromCorruption: '-{0} Levels from Corruption',
    ItemRequirementsLabel: 'Requires: ',
    ItemDisplaySkillGemUseTime: 'Use Time',
    SkillIsInstant: 'Instant',
    SupportFamilyDisplayString: '[SupportGemCategory|Category]',
    SupportGemRequirementsLabel: '[SupportGemRequirements|Support Requirements]: ',
    SupportGemCountShortStrength: 'Str',
    SupportGemCountShortDexterity: 'Dex',
    SupportGemCountShortIntelligence: 'Int',
    ItemDisplaySkillGemCostAndReservationMultiplier: 'Cost & Reservation Multiplier',
    ItemDisplaySkillGemCostMultiplier: 'Cost Multiplier',
    ItemDisplaySkillGemReservationMultiplier: 'Reservation Multiplier',
    ItemDisplaySkillGemManaReserved: 'Reservation',
    ItemDisplaySkillGemReservationFromSupport: 'Additional Reservation',
    ItemDisplayGemReservationSpirit: ' [Spirit]',
    ItemDisplaySkillGemManaCost: 'Cost',
    ItemDisplaySkillGemCooldownTime: 'Cooldown Time',
    ItemDisplaySkillGemCooldownValue: '{0}s',
    ItemDisplaySkillGemCooldownValueCount: '{0}s ({1} uses)',
    ItemDisplaySkillGemAttackSpeedMultiplier: 'Attack Speed',
    ItemDisplaySkillGemAttackTimeOverride: 'Attack Time',
    ItemDisplaySkillGemAddedAttackTime: 'Added Attack Time',
    ItemDisplaySkillGemAttackDamageEffectiveness: 'Attack Damage',
    PercentageOfBase: '{0}% of base',
    ItemDisplaySkillGemCastTime: 'Cast Time',
    ItemDisplaySkillGemCastTimeValue: '{0}s',
    ItemDisplaySkillGemCriticalStrikeChance: '[Critical|Critical Hit] Chance',
    ItemDescriptionGemQualityStatDivider: '\n<white>{Additional Effects From Quality:}',
    ItemDescriptionActiveSkillGem: 'Skills can be managed in the Skills Panel.',
    ItemDescriptionSupportSkillGem: 'Place into a Skill\'s Support Gem socket.',
    ItemDescriptionMetaSkillGem: 'Place Skill Gems into this Meta Gem\'s sockets.',
    ItemDisplayStackSize: 'Stack Size',
    JewelItemLimit: 'Limited to',
    HistoricJewelLimit: '1 Historic',
    ItemDisplayNumDesecrationsRemaining1: 'Can be Desecrated 1 Time.',
    ItemDisplayNumDesecrationsRemainingN: 'Can be Desecrated {0} Times.',
    ItemDisplayDesecrationMakesItemUnstable: '[UnstableDesecration|Item becomes Unstable when Desecrated]',
    JewelRadiusLabel: 'Radius',
    JewelRadiusVariable: 'Variable',
    ModStatJewelAddToSmall: 'Small Passive Skills in Radius also grant {0}',
    ModStatJewelAddToNotable: 'Notable Passive Skills in Radius also grant {0}',
    ItemDescriptionSoulCore: 'Place into an empty [Augment] Socket in a Weapon or Armour.',
    SoulCoreCannotBeRemoved: '[SocketBound|Socket-bound]',
    ItemDisplayShamanOnly: '[ShamanOnlyMods|Bonded]:',
    SupportGemUtilityPopupTitle: 'Supportable Skills',
    UnsupportableSkills: 'Unsupportable Skills',
    Quality: '[Quality]',
    ItemDisplayWeaponPhysicalDamage: '[Physical] Damage',
    ItemDisplayWeaponFireDamage: 'Fire Damage',
    ItemDisplayWeaponColdDamage: 'Cold Damage',
    ItemDisplayWeaponLightningDamage: 'Lightning Damage',
    ItemDisplayWeaponChaosDamage: '[Chaos] Damage',
    ItemDisplayWeaponDamageRange: '{0}-{1}',
    ItemDisplayWeaponCriticalStrikeChance: '[Critical|Critical Hit] Chance',
    ItemDisplayWeaponAttacksPerSecond: 'Attacks per Second',
    ItemDisplayWeaponReloadTime: '[Reload] Time',
    ItemDisplayShieldBlockChance: '[Block] chance',
    ItemDisplayArmourArmour: '[Armour]',
    ItemDisplayArmourEvasionRating: '[Evasion|Evasion Rating]',
    ItemDisplayArmourEnergyShield: '[EnergyShield|Energy Shield]',
    ItemDisplayArmourWard: '[Ward|Runic Ward]',
    ItemDisplaySpiritValue: '[Spirit]',
    Percentage: '{0}%',
    StrengthShort: '[Strength|Str]',
    DexterityShort: '[Dexterity|Dex]',
    IntelligenceShort: '[Intelligence|Int]',
    ItemPopupCorrupted: '[Corrupted]',
    ItemPopupDoubleCorrupted: 'Twice [Corrupted]',
    ItemPopupSanctified: '[Sanctified]',
    ItemPopupMirrored: '[Mirrored]',
    ItemPopupUnmodifiable: 'Unmodifiable',
    ItemDescriptionPassiveJewel: 'Place into an allocated Jewel Socket on the Passive Skill Tree.',
    ItemDisplayGrantedSkill: 'Grants Skill: <underline>{{Level {1} {0}}}',
    ItemDisplayFlaskLifeRecovery1Second: 'Recovers {0} Life over {1} Second',
    ItemDisplayFlaskLifeRecoveryNSeconds: 'Recovers {0} Life over {1} Seconds',
    ItemDisplayFlaskManaRecovery1Second: 'Recovers {0} Mana over {1} Second',
    ItemDisplayFlaskManaRecoveryNSeconds: 'Recovers {0} Mana over {1} Seconds',
    ItemDisplayFlaskLifeRecoveryPerNSeconds: 'Recovers {0} Life every {1} Seconds',
    ItemDisplayFlaskManaRecoveryPer1Second: 'Recovers {0} Mana every {1} Second',
    ItemDisplayFlaskBuffDuration1Second: 'Lasts {0} Second',
    ItemDisplayFlaskBuffDurationNSeconds: 'Lasts {0} Seconds',
    ItemDisplayChargesConsumptionOnUse1Charge: 'Consumes {0} of {1} Charge on use',
    ItemDisplayChargesConsumptionOnUseNCharges: 'Consumes {0} of {1} Charges on use',
    ItemDisplayCharges1Charge: 'Currently has {0} Charge',
    ItemDisplayChargesNCharges: 'Currently has {0} Charges',
    ItemDescriptionFlask: 'Right click to drink. Refill at [Wells|Wells].',
    ItemDescriptionFlaskUtility1: 'Used automatically when condition is met.',
    ItemDisplayGrantedSkillNoScaling: 'Grants Skill: <underline>{{{0}}}',
    ItemDisplayGrantsSkillModified: 'Level {1} {0} (Max Level {2})',
    ItemDisplayStringItemLevel: 'Item Level',
    UnifiedCraftingCategoryPrefix: 'Prefix',
    UnifiedCraftingCategorySuffix: 'Suffix',
    UnifiedCraftingCategoryImplicit: 'Implicit',
    ItemDisplayStringUnique: 'Unique',
    PassiveSkillMultiSelectionNodePopupDescription: 'Select one option to allocate',
    PassiveSkillMultiSelectionReallocatableNodePopupDescription: 'Selected option can be reallocated at any time',
    PassiveNodeUnallocated: 'Unallocated',
  },
};

/** A stat description file for the item mods below, as mod-extractor's `descriptions` holds it. */
export const DESCRIPTIONS = {
  blocks: [
    { stats: ['base_maximum_life'], lines: ['# "{0:+d} to maximum Life"'], order: 10 },
    { stats: ['local_physical_damage_+%'], lines: ['# "{0}% increased [Physical] Damage"'], order: 20 },
    { stats: ['local_minimum_added_fire_damage', 'local_maximum_added_fire_damage'], lines: ['# # "Adds {0} to {1} [Fire] Damage"'], order: 30 },
    { stats: ['local_attack_speed_+%'], lines: ['# "{0}% increased Attack Speed"'], order: 40 },
    { stats: ['local_weapon_implicit_hidden_%_base_damage_is_cold'], lines: [], order: 50 },
    { stats: ['mod_granted_passive_hash'], lines: ['# "Allocates {0}" passive_hash 1'], order: 60 },
    { stats: ['around_keystone_hash'], lines: ['# "Passives in Radius of {} can be Allocated\\nwithout being connected to your tree" passive_hash 1'], order: 70 },
    { stats: ['local_jewel_display_radius_change'], lines: ['2 "Upgrades Radius to Large"'], order: 80 },
  ],
  stats: {
    base_maximum_life: 0,
    'local_physical_damage_+%': 1,
    local_minimum_added_fire_damage: 2,
    local_maximum_added_fire_damage: 2,
    'local_attack_speed_+%': 3,
    'local_weapon_implicit_hidden_%_base_damage_is_cold': 4,
    mod_granted_passive_hash: 5,
    around_keystone_hash: 6,
    local_jewel_display_radius_change: 7,
  },
};

/** rune-extractor's descriptions: stats no mod above rolls, picked from the same file. */
export const RUNE_DESCRIPTIONS = {
  blocks: [
    { stats: ['base_fire_damage_resistance_%'], lines: ['# "{0:+d}% to [Fire] Resistance"'], order: 15 },
    { stats: ['base_maximum_mana'], lines: ['# "{0:+d} to maximum Mana"'], order: 12 },
  ],
  stats: { 'base_fire_damage_resistance_%': 0, base_maximum_mana: 1 },
};

export function item(extra: Partial<TooltipItem> = {}): TooltipItem {
  return { rarity: 'normal', name: 'Base', req: { str: 0, dex: 0, int: 0 }, armour: null, weapon: null, spirit: 0, dropLevel: 1, flavourText: null, ...extra };
}

/** A mod rolling `rolls`: `[stat, min, max]`. */
export function mod(rolls: [string, number, number][], extra: Partial<TooltipMod> = {}): TooltipMod {
  const stats = rolls.map(([stat, min, max]) => `${stat} (${min}-${max})`);

  return { name: null, generationType: 'Prefix', level: 1, stats, rolls: rolls.map(([stat, min, max]) => ({ stat, min, max })), ...extra };
}

export function augment(extra: Partial<TooltipAugment> = {}): TooltipAugment {
  return {
    name: 'Rune',
    levelRequirement: null,
    effects: [],
    bonded: [],
    type: null,
    limit: null,
    stackSize: null,
    description: null,
    flavourText: null,
    socketBound: false,
    ...extra,
  };
}

export function node(extra: Partial<TreeNode> = {}): TreeNode {
  return { skill: 1, group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: 'Node', icon: '', stats: [], ...extra };
}

/** The input of a passive, in a tree of it alone. */
export function nodeInput(extra: Partial<TreeNode> = {}): Extract<TooltipInput, { kind: 'node' }> {
  const entry = node(extra);

  return { kind: 'node', id: entry.skill, tree: { nodes: { [entry.skill]: entry } } };
}

export function gem(extra: Partial<TooltipGem> = {}): TooltipGem {
  return {
    name: 'Gem',
    kind: 'active',
    tags: [],
    description: null,
    hoverImage: null,
    icon: null,
    itemArt: null,
    lineage: false,
    families: [],
    weaponRequirement: null,
    tier: null,
    flavourText: null,
    ...extra,
  };
}

const NONE = { from: null, to: null };

export function level(at: number, extra: Partial<TooltipSkillLevel> = {}): TooltipSkillLevel {
  return {
    level: at,
    costs: [],
    castTime: null,
    cooldown: null,
    storedUses: null,
    reservation: null,
    costMultiplier: null,
    reservationMultiplier: null,
    attackSpeed: null,
    attackTime: null,
    attackDamage: null,
    spellCritChance: 0,
    attackCritChance: 0,
    stats: [],
    qualityRange: [],
    ...extra,
  };
}

export function range(extra: Partial<TooltipSkillRange> = {}): TooltipSkillRange {
  return {
    from: 1,
    to: 20,
    stats: [],
    costs: [],
    cooldown: NONE,
    storedUses: NONE,
    reservation: NONE,
    attackSpeed: NONE,
    attackTime: NONE,
    attackDamage: NONE,
    spellCritChance: NONE,
    attackCritChance: NONE,
    ...extra,
  };
}

export function scaling(extra: Partial<TooltipGemScaling> = {}): TooltipGemScaling {
  return { levels: [], qualityRange: [], grantedSkills: [], displayOrder: [0], ...extra };
}

export function granted(extra: Partial<TooltipGrantedSkill> = {}): TooltipGrantedSkill {
  return { levels: [], qualityRange: [], name: null, description: null, support: false, weaponRequirement: null, ...extra };
}

/** Augments given with their entries, as the input names them: by id, with the data that has them. */
export function sockets(list: readonly { augment: TooltipAugment; slots?: readonly string[]; bonded?: boolean }[]): Pick<ItemTooltipInput, 'augments' | 'augmentData'> {
  return {
    augments: list.map(({ slots, bonded }, i) => ({ id: `Augment${i}`, ...(slots && { slots }), ...(bonded && { bonded }) })),
    augmentData: Object.fromEntries(list.map((entry, i) => [`Augment${i}`, entry.augment])),
  };
}

/** A gem given with its entries, as the input names it. */
export function gemInput({ gem: entry, scaling: skill, requirement, ...rest }: Omit<Extract<TooltipInput, { kind: 'gem' }>, 'kind' | 'id' | 'gemData'> & {
  gem: TooltipGem;
  scaling?: TooltipGemScaling;
  requirement?: TooltipGemRequirement;
}): Extract<TooltipInput, { kind: 'gem' }> {
  return { kind: 'gem', id: 'Gem', gemData: { gems: { Gem: entry }, ...(skill && { scaling: { Gem: skill } }), ...(requirement && { requirements: { Gem: requirement } }) }, ...rest };
}

/** An augment given with its entry, as the input names it: here by its name. */
export function augmentInput({ name, augment: entry, ...rest }: Omit<Extract<TooltipInput, { kind: 'augment' }>, 'kind' | 'id' | 'augmentData'> & { name: string; augment: TooltipAugment }): Extract<TooltipInput, { kind: 'augment' }> {
  return { kind: 'augment', id: name, augmentData: { [name]: { ...entry, name } }, ...rest };
}

/** An item's input with its entries in place of its ids: what a test gives, {@link byIds} names. */
export type ItemEntriesInput = Omit<ItemTooltipInput, 'base' | 'unique' | 'items'> & {
  kind?: 'item';
  name?: string;
  item: TooltipItem;
  limit?: number | null;
  origin?: TooltipItem['origin'];
};

/**
 * An item given with its entries, as an input names it: its base by the name given, and on it, for a unique with a title
 * or with what only a unique has, a unique of that name.
 */
export function byIds({ name, item: entry, limit, origin, title, flavourText, ...rest }: ItemEntriesInput): { kind: 'item' } & ItemTooltipInput {
  const id = name ?? entry.name;
  const own = { ...entry, name: id };
  const ofUnique = { ...(limit !== undefined && { limit }), ...(origin !== undefined && { origin }) };
  const plain = { ...rest, kind: 'item' as const, ...(title !== undefined && { title }), ...(flavourText !== undefined && { flavourText }) };

  if (entry.rarity === 'unique') {
    return { ...plain, unique: id, items: { [id]: { ...own, ...ofUnique } } };
  }

  if (rest.rarity !== 'unique' || (title === undefined && limit === undefined && origin === undefined)) {
    return { ...plain, base: id, items: { [id]: { ...own, ...ofUnique } } };
  }

  const unique = item({ rarity: 'unique', name: title ?? id, flavourText: (flavourText === undefined ? entry.flavourText : flavourText) as string[] | null, ...ofUnique });

  return { ...rest, kind: 'item', base: id, unique: 'the unique', items: { [id]: own, 'the unique': unique } };
}
