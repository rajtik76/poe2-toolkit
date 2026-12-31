import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { Item, ItemData, QualityTypes } from '@poe2-toolkit/item-extractor';
import type { Bone, Mod, ModData } from '@poe2-toolkit/mod-extractor';
import { RUNE, rune, runeDescriptionsJson, runesJson } from './runeFixture';

/** The ids of the fixture's bases a test names, not their names: the game's for the ones the explorer's own samples are on. */
export const ID = {
  wand: 'FourWand1',
  belt: 'Metadata/Items/Belts/FourBelt9',
  ruby: 'Metadata/Items/Jewels/JewelStr',
  emerald: 'Metadata/Items/Jewels/JewelDex',
  sapphire: 'Metadata/Items/Jewels/JewelInt',
  garment: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase',
  mitts: 'Metadata/Items/Armours/Gloves/FourGlovesStr1',
  greaves: 'Metadata/Items/Armours/Boots/FourBootsStr1',
  crossbow: 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1',
  thawingCharm: 'Metadata/Items/Flasks/FourCharm1',
  rubyCharm: 'Metadata/Items/Flasks/FourCharm8',
  sapphireRing: 'Metadata/Items/Rings/FourRing4',
  ironRing: 'Metadata/Items/Rings/FourRing1',
} as const;

/** Items as item-extractor gives them, each under its id: its name too, where the entry says no other. */
export function byId(items: Record<string, Item>): ItemData {
  return Object.fromEntries(Object.entries(items).map(([id, entry]) => [id, { ...entry, name: entry.name || id, itemId: entry.rarity === 'unique' ? null : id }]));
}

export function item(extra: Partial<Item>): Item {
  return {
    rarity: 'normal',
    // Its id's, by {@link byId}.
    name: '',
    uniqueOnly: false,
    hash: 1,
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
    modDomainId: 1,
    tags: ['default'],
    maxSockets: 1,
    // Up to its cells: one more Exceptional, one more corrupted; quality by the Vaal Infuser.
    socketCap: 3,
    socketsAs: null,
    jewelSockets: 0,
    inventoryType: 'Weapon',
    rarities: ['normal', 'magic', 'rare', 'unique'],
    maxQuality: 20,
    qualityCap: 30,
    classFlags: ['ONE_HAND'],
    canBeCorrupted: true,
    canBeTwiceCorrupted: true,
    canBeFractured: true,
    unmodifiable: false,
    limit: null,
    origin: null,
    width: 1,
    height: 3,
    implicits: [],
    showIfEmpty: null,
    variants: null,
    baseVariants: null,
    itemId: 'Metadata/Items/Test/Base',
    ...extra,
  };
}

/** What an orb is: no gear, no mods. */
const CURRENCY: Partial<Item> = { itemClass: 'StackableCurrency', modDomain: null, maxSockets: 0, inventoryType: null, rarities: [], maxQuality: 0, width: 1, height: 1 };

/** item-extractor's items.json, small: a belt with two implicits, a shield that grants a skill, and a unique. */
export function itemsJson(): ItemData {
  return byId({
    'Heavy Belt': item({
      itemClass: 'Belt',
      gearCategory: 'Belt',
      classLabel: 'Belt',
      dropLevel: 50,
      tags: ['belt', 'default'],
      // A belt takes no socket and no quality.
      maxSockets: 0,
      socketCap: 0,
      inventoryType: 'Belt',
      maxQuality: 0,
      qualityCap: 0,
      width: 2,
      height: 1,
      implicits: ['BeltImplicitIncreasedStunThreshold1', 'BeltImplicitCharmSlots3'],
    }),
    'Crest Shield': item({
      itemClass: 'Shield',
      gearCategory: 'Shield',
      classLabel: 'Shield',
      armour: { armour: 30, evasion: 0, energyShield: 0, ward: 0, block: 25 },
      inventoryType: 'Offhand',
      // Armour in the off hand: an Armour rune goes in its sockets, two here.
      classFlags: ['OFF_HAND', 'ARMOUR'],
      maxSockets: 2,
      width: 2,
      height: 2,
      grantedSkills: [
        { gem: 'Metadata/Items/Gem/SkillGemShieldBlock', name: 'Raise Shield', icon: 'Art/2DArt/SkillIcons/Block.dds', maxLevel: 20, source: 'implicit', offHandOnly: false },
      ],
    }),
    // No class line: the base of a unique the data does not link.
    "Meginord's Girdle": item({
      rarity: 'unique',
      category: 'Belt',
      gearCategory: 'Belt',
      flavourText: ["Kaom's strength was rivaled only by"],
      maxSockets: null,
      inventoryType: null,
      rarities: null,
      maxQuality: null,
      classFlags: null,
      canBeCorrupted: null,
      canBeTwiceCorrupted: null,
      canBeFractured: null,
      unmodifiable: null,
      width: null,
      height: null,
      // Its slot hidden in the league; a second variant with art of its own.
      showIfEmpty: { standard: true, league: false },
      variants: [
        { id: 'UniqueBelt1', icon: null, showIfEmpty: { standard: true, league: false } },
        { id: 'UniqueBelt1b', icon: 'Art/2DItems/Belts/MeginordAlt.dds', showIfEmpty: { standard: false, league: false } },
      ],
    }),
    // What gives the kinds of quality.
    NeuralCatalyst: item({ ...CURRENCY, name: 'Neural Catalyst' }),
    RefinedNeuralCatalyst: item({ ...CURRENCY, name: 'Refined Neural Catalyst' }),
  });
}

function mod(stat: string, min: number, max: number, line: string, extra: Partial<Mod> = {}): Mod {
  return {
    hash: 1,
    name: null,
    domain: 'Item',
    domainId: 1,
    generationType: 'Unique',
    group: stat,
    tier: null,
    level: 1,
    spawnLevel: 1,
    stats: [line.replace(/\[([^\]|]+\|)?([^\]]+)\]/g, '$2')],
    statsMarkup: [line],
    rolls: [{ stat, min, max, displayMin: min, displayMax: max }],
    families: [],
    spawnWeights: [{ tag: 'default', weight: 0 }],
    tags: [],
    tagIds: [],
    desecrated: false,
    ...extra,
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

/** mod-extractor's bones.json: the bone that desecrates a weapon. */
export function bonesJson(): Bone[] {
  return [{ id: 'Metadata/Items/Currency/AbyssalBenchTicketWeapon', name: 'Preserved Jawbone', itemClasses: ['Wand'], maxItemLevel: null, minModLevel: null, tag: null }];
}

/** item-extractor's quality-types.json, small: a ring's kind of quality and a jewel's. */
export function qualityTypesJson(): QualityTypes {
  const mana = { name: 'Quality (Mana Modifiers)', tags: ['mana'], implicits: true, explicits: true };

  return {
    JewelleryQualityMana: { ...mana, catalyst: 'NeuralCatalyst', itemClasses: ['Ring', 'Amulet'] },
    CurrencyJewelQualityMana: { ...mana, catalyst: 'RefinedNeuralCatalyst', itemClasses: ['Jewel'] },
  };
}

export function itemFiles(): Record<string, unknown> {
  return {
    '/d/items/meta.json': { patch: '1.0.0.3.3' },
    '/d/items/items.json': itemsJson(),
    '/d/items/quality-types.json': qualityTypesJson(),
    '/d/mods/mods.json': modsJson(),
    '/d/mods/stat-descriptions.json': modDescriptionsJson(),
    '/d/mods/mod-ladders.json': {},
    '/d/mods/bones.json': bonesJson(),
  };
}

/** An affix of the wand's: a prefix or a suffix, rolling on wands only. */
function affix(
  generationType: string,
  group: string,
  level: number,
  tier: number,
  rolls: [string, number, number][],
  lines: string[],
  families = [group],
  tags: string[] = [],
): Mod {
  return {
    hash: 1,
    name: `${group} ${tier}`,
    domain: 'Item',
    domainId: 1,
    generationType,
    group,
    tier,
    level,
    spawnLevel: level,
    stats: lines,
    statsMarkup: lines,
    rolls: rolls.map(([stat, min, max]) => ({ stat, min, max, displayMin: min, displayMax: max })),
    families,
    spawnWeights: [{ tag: 'wand', weight: 1000 }, { tag: 'default', weight: 0 }],
    tags,
    tagIds: [],
    desecrated: false,
  };
}

/** The items sheet's data: the tooltips sheet's, a wand with its affixes, a life flask, and currency. */
export function itemSheetFiles(): Record<string, unknown> {
  // Its skill is a gem of the gems' fixture, whose tooltip it opens.
  const wand = item({
    name: 'Withered Wand',
    itemClass: 'Wand',
    classLabel: 'Wand',
    gearCategory: 'Wand',
    icon: 'Art/Wand.dds',
    tags: ['wand', 'default'],
    grantedSkills: [{ gem: 'Metadata/Items/Gems/SkillGemIceNova', name: 'Ice Nova', icon: null, maxLevel: 20, source: 'inherent', offHandOnly: false }],
  });
  const items = byId({
    ...itemsJson(),
    [ID.wand]: wand,
    'Life Flask': item({
      itemClass: 'LifeFlask',
      gearCategory: 'Life Flask',
      modDomain: 'Flask',
      tags: ['flask', 'default'],
      // Never rare, as its template says.
      maxSockets: 0,
      inventoryType: 'Flask',
      rarities: ['normal', 'magic', 'unique'],
      width: 1,
      height: 2,
      flask: { kind: 'life', recovery: 50, duration: 30, chargesUsed: 10, chargesMax: 60, buff: null },
    }),
    Orb: item(CURRENCY),
  });
  const mods: ModData = {
    ...modsJson(),
    IncreasedMana1: affix('Prefix', 'IncreasedMana', 1, 1, [['base_maximum_mana', 10, 14]], ['+(10-14) to maximum Mana'], ['IncreasedMana'], ['Mana']),
    IncreasedMana2: affix('Prefix', 'IncreasedMana', 6, 2, [['base_maximum_mana', 15, 24]], ['+(15-24) to maximum Mana'], ['IncreasedMana'], ['Mana']),
    Hybrid1: affix(
      'Prefix',
      'SpellAndMana',
      10,
      1,
      [['spell_damage_+%', 5, 9], ['base_maximum_mana', 5, 8]],
      ['(5-9)% increased Spell Damage', '+(5-8) to maximum Mana'],
      ['IncreasedMana', 'SpellDamage'],
      ['Caster', 'Damage', 'Mana'],
    ),
    CastSpeed1: affix('Suffix', 'CastSpeed', 1, 1, [['cast_speed_+%', 9, 12]], ['(9-12)% increased Cast Speed'], ['CastSpeed'], ['Caster', 'Speed']),
    Rarity1: affix('Prefix', 'ItemFoundRarity', 1, 1, [['item_found_rarity_+%', 6, 10]], ['(6-10)% increased Rarity of Items found']),
  };
  const descriptions = modDescriptionsJson();

  descriptions.blocks.push(
    { stats: ['base_maximum_mana'], lines: ['# "{0:+d} to maximum Mana"'], order: 5 },
    { stats: ['spell_damage_+%'], lines: ['# "{0}% increased Spell Damage"'], order: 6 },
    { stats: ['cast_speed_+%'], lines: ['# "{0}% increased Cast Speed"'], order: 40 },
    { stats: ['item_found_rarity_+%'], lines: ['# "{0}% increased Rarity of Items found"'], order: 45 },
  );
  Object.assign(descriptions.stats, { base_maximum_mana: 3, 'spell_damage_+%': 4, 'cast_speed_+%': 5, 'item_found_rarity_+%': 6 });

  return {
    ...itemFiles(),
    '/d/items/items.json': items,
    '/d/mods/mods.json': mods,
    '/d/mods/stat-descriptions.json': descriptions,
    '/d/mods/mod-ladders.json': mods,
    '/d/mods/bones.json': bonesJson(),
    '/d/runes/meta.json': { patch: '1.0.0.3.3' },
    '/d/runes/runes.json': runesJson(),
    '/d/runes/stat-descriptions.json': runeDescriptionsJson(),
  };
}

/** The items sheet's data with jewel sockets: gloves Cadigan's Epiphany gives one, the jewels, and uniques with their own. */
export function jewelSheetFiles(): Record<string, unknown> {
  const files = itemSheetFiles();

  return {
    ...files,
    '/d/items/items.json': byId({
      ...(files['/d/items/items.json'] as ItemData),
      // Gloves, which Cadigan's Epiphany gives a jewel socket, and the jewels that go in it.
      [ID.mitts]: item({ name: 'Stocky Mitts', itemClass: 'Gloves', gearCategory: 'Gloves', classFlags: ['ARMOUR'], inventoryType: 'Gloves', width: 2, height: 2 }),
      [ID.ruby]: item({ name: 'Ruby', itemClass: 'Jewel', modDomain: null, maxSockets: 0, inventoryType: null, rarities: ['magic', 'rare', 'unique'], maxQuality: 0, width: 1, height: 1 }),
      [ID.emerald]: item({ name: 'Emerald', itemClass: 'Jewel', modDomain: null, maxSockets: 0, inventoryType: null, rarities: ['magic', 'rare', 'unique'], maxQuality: 0, width: 1, height: 1 }),
      [ID.sapphire]: item({ name: 'Sapphire', itemClass: 'Jewel', modDomain: null, maxSockets: 0, inventoryType: null, rarities: ['magic', 'rare', 'unique'], maxQuality: 0, width: 1, height: 1 }),
      // Tabula Rasa's base.
      [ID.garment]: item({ name: 'Garment', itemClass: 'Body Armour', gearCategory: 'Body Armour', classFlags: ['ARMOUR'], inventoryType: 'BodyArmour', maxSockets: 2, width: 2, height: 3 }),
      // One name on three jewels, each its own art.
      'Grand Spectrum': item({
        rarity: 'unique',
        category: 'Jewel',
        gearCategory: null,
        icon: 'Art/GrandSpectrum_Ruby.dds',
        limit: 3,
        maxSockets: null,
        inventoryType: null,
        rarities: null,
        variants: [
          { id: 'UniqueJewelRuby', icon: 'Art/GrandSpectrum_Ruby.dds', showIfEmpty: { standard: true, league: true } },
          { id: 'UniqueJewelEmerald', icon: 'Art/GrandSpectrum_Emerald.dds', showIfEmpty: { standard: true, league: true } },
          { id: 'UniqueJewelSapphire', icon: 'Art/GrandSpectrum_Sapphire.dds', showIfEmpty: { standard: true, league: true } },
        ],
      }),
      // Uniques with jewel sockets of their own: any jewel, and Rubies alone.
      'Tabula Rasa': item({ rarity: 'unique', category: 'Body Armour', gearCategory: 'Body Armour', maxSockets: null, inventoryType: null, rarities: null }),
      "Sekhema's Resolve Fire": item({ rarity: 'unique', name: "Safrin's Resolve", category: 'Ring', gearCategory: 'Ring', maxSockets: null, inventoryType: null, rarities: null }),
    }),
    // Grand Spectrum's mods, one per jewel.
    '/d/mods/mods.json': {
      ...(files['/d/mods/mods.json'] as ModData),
      // Tabula Rasa's own: no energy shield, no requirement.
      RemoveStatsFromTabulaRasa: mod('local_unique_tabula_rasa_no_requirement_or_energy_shield', 1, 1, ''),
      UniqueMaximumLifePerStackableJewel1: mod('maximum_life_+%_per_stackable_unique_jewel', 2, 2, '2% increased maximum Life per Grand Spectrum'),
      UniqueMaximumSpiritPerStackableJewel1: mod('spirit_+%_per_stackable_unique_jewel', 2, 2, '2% increased Spirit per Grand Spectrum'),
      UniqueAllResistancePerStackableJewel1: mod('elemental_resistance_%_per_stackable_unique_jewel', 6, 6, '+6% to all Elemental Resistances per Grand Spectrum'),
    },
    '/d/runes/runes.json': {
      ...runesJson(),
      // Destroys the sockets of gloves to make a jewel socket.
      [RUNE.epiphany]: rune({
        name: "Cadigan's Epiphany",
        effects: ['Gloves: Destroys all Augment Sockets on the item to create a Jewel Socket'],
        slotClasses: { Gloves: ['Gloves'] },
        slotFlags: { Gloves: null },
        effectStats: [{ slot: 'Gloves', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }],
        socketBound: true,
        canSocketInJewellery: false,
      }),
    },
  };
}

/** The items sheet's items with two bases more of the wand's name: one of other art, no skill and an implicit, and one only a unique is on. */
export function withNamesakes(items: ItemData): ItemData {
  const baseVariants = [ID.wand, 'FourWand2', 'FourWandUnique1'];
  const wand = { ...items[ID.wand]!, baseVariants };

  return byId({
    ...items,
    [ID.wand]: wand,
    FourWand2: { ...wand, icon: 'Art/WandOther.dds', grantedSkills: [], implicits: ['BeltImplicitCharmSlots3'] },
    FourWandUnique1: { ...wand, uniqueOnly: true },
  });
}
