import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { Item, ItemData } from '@poe2-toolkit/item-extractor';
import type { Mod, ModData } from '@poe2-toolkit/mod-extractor';

function item(extra: Partial<Item>): Item {
  return {
    rarity: 'normal',
    icon: null,
    itemClass: null,
    classLabel: null,
    category: null,
    gearCategory: null,
    twoHanded: false,
    req: { str: 0, dex: 0, int: 0 },
    armour: null,
    weapon: null,
    spirit: 0,
    flask: null,
    grantedSkills: [],
    dropLevel: 1,
    flavourText: null,
    modDomain: 'Item',
    tags: ['default'],
    implicits: [],
    ...extra,
  };
}

/** item-extractor's items.json, small: a belt with two implicits, a shield that grants a skill, and a unique. */
export function itemsJson(): ItemData {
  return {
    'Heavy Belt': item({
      itemClass: 'Belt',
      gearCategory: 'Belt',
      classLabel: 'Belt',
      dropLevel: 50,
      tags: ['belt', 'default'],
      implicits: ['BeltImplicitIncreasedStunThreshold1', 'BeltImplicitCharmSlots3'],
    }),
    'Crest Shield': item({
      itemClass: 'Shield',
      gearCategory: 'Shield',
      classLabel: 'Shield',
      armour: { armour: 30, evasion: 0, energyShield: 0, ward: 0, block: 25 },
      grantedSkills: [
        { gem: 'SkillGemShieldBlock', name: 'Raise Shield', icon: 'Art/2DArt/SkillIcons/Block.dds', maxLevel: 20, source: 'implicit', offHandOnly: false },
      ],
    }),
    // No class line: the base of a unique the data does not link.
    "Meginord's Girdle": item({ rarity: 'unique', category: 'Belt', gearCategory: 'Belt', flavourText: ["Kaom's strength was rivaled only by"] }),
  };
}

function mod(stat: string, min: number, max: number, line: string): Mod {
  return {
    name: null,
    domain: 'Item',
    generationType: 'Unique',
    group: stat,
    tier: null,
    level: 1,
    stats: [line.replace(/\[([^\]|]+\|)?([^\]]+)\]/g, '$2')],
    statsMarkup: [line],
    rolls: [{ stat, min, max }],
    families: [],
    spawnWeights: [{ tag: 'default', weight: 0 }],
  };
}

/** mod-extractor's mods.json, small: the belt's implicits, and a mod no item names. */
export function modsJson(): ModData {
  return {
    BeltImplicitIncreasedStunThreshold1: mod('stun_threshold_+%', 20, 30, '(20-30)% increased [StunThreshold|Stun Threshold]'),
    BeltImplicitCharmSlots3: mod('charm_slots', 1, 3, 'Has (1-3) [Charm] Slots'),
    Unused: mod('unused_stat', 1, 2, '(1-2) unused'),
  };
}

/** mod-extractor's stat-descriptions.json: the charm slots before the stun threshold, as the game's file lists them. */
export function modDescriptionsJson(): StatDescriptions {
  return {
    blocks: [
      { stats: ['charm_slots'], lines: ['1 "Has {0} [Charm] Slot"', '2|# "Has {0} [Charm] Slots"'], order: 10 },
      { stats: ['stun_threshold_+%'], lines: ['# "{0}% increased [StunThreshold|Stun Threshold]"'], order: 20 },
      { stats: ['unused_stat'], lines: ['# "{0} unused"'], order: 30 },
    ],
    stats: { charm_slots: 0, 'stun_threshold_+%': 1, unused_stat: 2 },
  };
}

export function itemFiles(): Record<string, unknown> {
  return {
    '/d/items/meta.json': { patch: '1.0.0.3.3' },
    '/d/items/items.json': itemsJson(),
    '/d/mods/mods.json': modsJson(),
    '/d/mods/stat-descriptions.json': modDescriptionsJson(),
  };
}
