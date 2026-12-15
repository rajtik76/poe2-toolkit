import type { TooltipData } from '@poe2-toolkit/tooltip-core';

const header = (kind: string) => ({ left: `Art/${kind}Left`, middle: `Art/${kind}Middle`, right: `Art/${kind}Right` });

/** tooltip-extractor's tooltips.json, small: the colours the tree's tooltips use, two linked popups, the art. */
export function tooltipsJson(): TooltipData {
  return {
    colours: { magic: '#8888ff', skillpopuptitle: '#f9e6ca', unique: '#af6025', title: '#e7b478', valuedefault: '#dbd9ce' },
    keywords: {
      Movement: { term: 'Movement Speed', definition: 'How fast you [Move|move].' },
      Move: { term: 'Move', definition: 'Walking about.' },
    },
    art: {
      passive: { headers: { normal: header('Normal'), notable: header('Notable'), keystone: header('Keystone'), jewel: header('Jewel') } },
      gem: { title: 'Art/GemTitle', titleLineage: 'Art/GemTitleLineage', background: 'Art/GemBg', statLine: 'Art/GemBand',
        separator: 'Art/GemSep',
        iconFrame: 'Art/GemFrame',
        tabActive: header('TabOn'),
        tabInactive: header('TabOff'),
        tabDivider: 'Art/TabLine',
        border: 'Art/GemBorder',
        supportBox: { supportable: 'Art/BoxOn', unsupportable: 'Art/BoxOff', branch: 'Art/Branch', lastBranch: 'Art/BranchLast' },
      },
      pin: { pin: 'Art/Pin', close: 'Art/Close', background: 'Art/PinBg' },
    },
    anointments: { Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' } },
    images: { support_context_spell: 'Art/SupportContextTriggerSpell' },
    frames: {
      Currency: {
        header: header('ItemsHeaderCurrency'),
        headerDouble: header('ItemsHeaderCurrency'),
        doubleLine: false,
        separator: 'Art/ItemsSeparatorCurrency',
        colour: '#aa9e82',
      },
    },
    // The rows of ClientStrings a gem's tooltip reads, as the game words them.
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
}
