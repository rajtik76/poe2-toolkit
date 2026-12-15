import type { TreeNode } from '@poe2-toolkit/tree-core';

import type {
  TooltipAugment, TooltipData, TooltipGem, TooltipGemScaling, TooltipGrantedSkill, TooltipSkillLevel, TooltipSkillRange,
} from '../src/index.js';

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });

export const DATA: TooltipData = {
  colours: { magic: '#8888ff', unique: '#af6025', skillpopuptitle: '#f9e6ca', title: '#e7b478', valuedefault: '#dbd9ce', fire: '#d64119' },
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
  },
  // The rows of ClientStrings the gem tooltip reads, as the game words them.
  strings: {
    Level: 'Level',
    Tier: 'Tier',
    ItemRequirementsLabel: 'Requires: ',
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
    ItemDescriptionSoulCore: 'Place into an empty [Augment] Socket in a Weapon or Armour.',
    SoulCoreCannotBeRemoved: '[SocketBound|Socket-bound]',
    ItemDisplayShamanOnly: '[ShamanOnlyMods|Bonded]:',
    SupportGemUtilityPopupTitle: 'Supportable Skills',
    UnsupportableSkills: 'Unsupportable Skills',
  },
};

export function augment(extra: Partial<TooltipAugment> = {}): TooltipAugment {
  return {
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
