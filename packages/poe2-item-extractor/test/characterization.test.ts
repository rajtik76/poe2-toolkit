/** Characterization test: rebuild item data from a real GGPK extract and assert it reproduces the deployed golden `items.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { createCdnSource, ITEM_CLASS_FLAGS, schemaEnum } from '@poe2-toolkit/ggpk';
import type { TableSchema } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildItems } from '../src/buildItems';
import type { Item, ItemData } from '../src/buildItems';
import { buildQualityTypes } from '../src/buildQualityTypes';
import type { QualityTypes } from '../src/buildQualityTypes';
import { ITEM_RARITIES } from '../src/itemTemplates';
import { uniqueList } from '../src/uniqueList';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_ITEMS = join(GOLDEN, 'items.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/**
 * Fields newer than the golden data, compared on their own: the name inside the entry, the class label, the implicit mods, a flask's values, the
 * granted skills, what the item templates give (sockets, slot, rarities, quality, size), a unique's variants, stash
 * flags and jewel sockets, a base's variants, its mod domain's number, a Bejewelled base's jewel socket, whether it can
 * be corrupted, and the tags, which the templates now give in place of a hand list that missed some classes. Also covers the handedness correction for
 * uniques in stash categories shared by one- and two-handed weapons.
 */
function withoutNewer(item: ItemData[string]): object {
  const older: Partial<ItemData[string]> = { ...item };

  delete older.tags;
  delete older.maxSockets;
  delete older.socketCap;
  delete older.socketsAs;
  delete older.qualityCap;
  delete older.inventoryType;
  delete older.rarities;
  delete older.maxQuality;
  delete older.classFlags;
  delete older.width;
  delete older.height;

  delete older.classLabel;
  delete older.classLabelMarkup;
  delete older.implicits;
  delete older.flask;
  delete older.grantedSkills;
  delete older.gearCategory;
  delete older.showIfEmpty;
  delete older.variants;
  delete older.name;
  // The golden data's own.
  delete (older as GoldenItem).id;
  delete (older as GoldenItem).internalName;
  delete older.uniqueOnly;
  delete older.baseVariants;
  delete older.itemId;
  delete older.hash;
  delete older.modDomainId;
  delete older.jewelSockets;
  delete older.canBeCorrupted;
  delete older.canBeTwiceCorrupted;
  delete older.canBeFractured;
  delete older.unmodifiable;
  delete older.limit;
  delete older.origin;

  // A base's own flavour text is newer; a unique's is not.
  if (item.rarity !== 'unique') {
    delete older.flavourText;
  }

  if (item.rarity === 'unique' && ['Sword', 'Axe', 'Mace'].includes(item.category ?? '')) {
    delete older.twoHanded;
  }

  return older;
}

/** An entry of the golden data: keyed by its name, its id inside, the other rows of a base's name under `baseVariants`. */
type GoldenItem = Omit<Item, 'baseVariants'> & { id?: string; internalName?: string | null; baseVariants?: GoldenItem[] | null };

/** The golden entries by today's keys: each row of a name by its whole id, a unique by its name in the data (`Words.Text`). */
function byId(golden: Readonly<Record<string, GoldenItem>>): Record<string, Item> {
  return Object.fromEntries(
    Object.values(golden)
      .flatMap((item) => item.baseVariants ?? [item])
      .map((item) => [item.itemId ?? item.internalName!, item as unknown as Item]),
  );
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'BaseItemTypes.json')) && existsSync(GOLDEN_ITEMS);
}

/** The gear that is neither corrupted nor fractured. */
const LIMBS = new Set(['Transcendent Arm', 'Transcendent Leg']);

describe.skipIf(!available())('items 1:1 against the deployed golden', () => {
  let built: ItemData;
  let golden: Record<string, Item>;
  /** The items by the name the game shows, for a reader: the first base of a name, a unique over a gem of its name. */
  let named: Record<string, Item>;
  let qualityTypes: QualityTypes;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildItems(source);
    qualityTypes = await buildQualityTypes(source);
    golden = byId(JSON.parse(readFileSync(GOLDEN_ITEMS, 'utf8')) as Record<string, GoldenItem>);

    const items = Object.values(built);

    named = Object.fromEntries([...items.filter((item) => item.rarity === 'normal').reverse(), ...items.filter((item) => item.rarity === 'unique')].map((item) => [item.name, item]));
  });

  const table = <Row>(name: string) => JSON.parse(readFileSync(join(TABLES_DIR, `${name}.json`), 'utf8')) as Row[];

  it("keys each base by the game's id, with the game's name and number of it, no two the same", () => {
    const rows = new Map(table<{ Id: string; Name: string; HASH32: number }>('BaseItemTypes').map((row) => [row.Id, row]));
    const bases = Object.entries(built).filter(([, item]) => item.rarity === 'normal');

    expect(bases.length).toBeGreaterThan(5000);
    expect(bases.filter(([id, item]) => item.itemId !== id || rows.get(id)?.Name !== item.name || rows.get(id)?.HASH32 !== item.hash)).toEqual([]);
    expect(new Set(bases.map(([, item]) => item.hash)).size).toBe(bases.length);
  });

  it("keys each unique by its name in the game's data, with the name the game shows and its number, no two the same", () => {
    const rows = table<{ Text: string; Text2: string; HASH32: number }>('Words');
    const known = new Set(rows.map((row) => JSON.stringify([row.Text, row.Text2, row.HASH32])));
    const uniques = Object.entries(built).filter(([, item]) => item.rarity === 'unique');

    expect(uniques.length).toBeGreaterThan(500);
    expect(uniques.filter(([id, item]) => item.itemId !== null || !known.has(JSON.stringify([id, item.name, item.hash])))).toEqual([]);
    expect(new Set(uniques.map(([, item]) => item.hash)).size).toBe(uniques.length);
  });

  it('reproduces every base exactly', () => {
    // Compared item by item, naming the ones that differ: a diff of the whole map would not fit in memory.
    expect(Object.keys(golden).filter((id) => built[id] === undefined || !isDeepStrictEqual(withoutNewer(built[id]), withoutNewer(golden[id]!)))).toEqual([]);
    // What the golden data has not: the rows of a name that were left out as the same as its first, and the gems a unique
    // of their name took the key of.
    expect(Object.entries(built).filter(([id, item]) => golden[id] === undefined && golden[named[item.name]!.itemId ?? id] === undefined).map(([, item]) => item.name).sort()).toEqual(['Briarpatch', 'Idle Hands', 'Requiem']);
  });

  it("gives the Transcendent limbs and Breach's jewellery their flavour text, as the game shows it, and an ordinary ring none", () => {
    expect(named['Surefooted Leg']?.flavourText).toEqual(['"Behold! A marvel of innovation! Pay no mind the cost of flesh..."', '- Guatelitzi, Architect of Flesh']);
    // A rare Vitalic Ring has it in the game (1.0.1.2.2).
    expect(named['Vitalic Ring']?.flavourText).toEqual(['Grow the flesh, so that it may endure.']);
    expect(named['Ruby Ring']?.flavourText).toBeNull();
  });

  it("gives a unique the name the game shows where its name in the data is another", () => {
    const renamed = Object.entries(built).filter(([id, item]) => item.rarity === 'unique' && item.name !== id);

    // Twelve on 1.0.0.5.3, in the layout table's order.
    expect(renamed.map(([id, item]) => [id, item.name])).toEqual([
      ['The Immortan', 'The Road Warrior'],
      ['Kingsguard', 'The Biting Gale'],
      ['Husk of Dreams', 'Reverie'],
      ['The Dancing Mirage', 'Vow of Naoma'],
      ['Horns of Bynden', 'Horns of Brynden'],
      ["Aerisvane's Wings", 'Pledge of Absolution'],
      ['Brynabas', 'Byrnabas'],
      ['Infernoclasp', 'Molten Tenet'],
      ["Sekhema's Resolve Fire", "Safrin's Resolve"],
      ["Sekhema's Resolve Cold", "Eshtera's Path"],
      ["Sekhema's Resolve Lightning", "Zaida's Longevity"],
      ['Splinter of Loratta', 'Splinter of Lorrata'],
    ]);
  });

  /** The bases of a name that are not all the same, by the ids the first of them lists. */
  const variants = (name: string): Item[] => named[name]!.baseVariants!.map((id) => built[id]!);

  it('distinguishes one- and two-handed uniques in the same stash category', () => {
    expect(named["Oro's Sacrifice"]).toMatchObject({ category: 'Sword', twoHanded: true });
    expect(named.Redbeak).toMatchObject({ category: 'Sword', twoHanded: false });
    expect(named['Brain Rattler']).toMatchObject({ category: 'Mace', twoHanded: true });
    expect(named.Frostbreath).toMatchObject({ category: 'Mace', twoHanded: false });
  });

  it('takes both hands for the classes the game says do', () => {
    const classes = new Set(Object.values(built).filter((item) => item.twoHanded && item.itemClass !== null).map((item) => item.itemClass));

    expect([...classes].sort()).toEqual(['Bow', 'Crossbow', 'FishingRod', 'Staff', 'Talisman', 'TrapTool', 'Two Hand Axe', 'Two Hand Mace', 'Two Hand Sword', 'Warstaff']);
  });

  // Decoded for a test alone (setup.mjs): not there in an extract of a few packages' tables.
  it.skipIf(!existsSync(join(TABLES_DIR, 'Rarity.json')))("keeps the rarities of the game's Rarity table, in its order", () => {
    const rows = JSON.parse(readFileSync(join(TABLES_DIR, 'Rarity.json'), 'utf8')) as { Id: string }[];

    expect(rows.map(({ Id }) => Id.toLowerCase())).toEqual([...ITEM_RARITIES]);
  });

  it("labels a base by its class as the game's item tooltip does", () => {
    expect(named['Crude Bow']).toMatchObject({ classLabel: 'Bow', classLabelMarkup: '[Bow]' });
    expect(named['Wrapped Quarterstaff']).toMatchObject({ classLabel: 'Quarterstaff', classLabelMarkup: '[Quarterstaff]' });
    expect(named['Rusted Cuirass']).toMatchObject({ classLabel: 'Body Armour' });
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.classLabel !== null)).toEqual([]);
  });

  it('gives jewellery socketable as other gear its hidden socket, and each base the most sockets and quality it can have', () => {
    const caps = (name: string) => {
      const { maxSockets, socketCap, maxQuality, qualityCap } = named[name]!;

      return { maxSockets, socketCap, maxQuality, qualityCap };
    };

    // Rings and amulets take quality by the Catalysts (default 20) and the Vaal Catalysing Infuser (30); a jewel by the
    // Refined Catalysts, no infuser; a belt none.
    expect(caps('Grasping Ring')).toEqual({ maxSockets: 1, socketCap: 1, maxQuality: 20, qualityCap: 30 });
    expect(caps('Gold Amulet')).toMatchObject({ maxQuality: 20, qualityCap: 30 });
    expect(caps('Ruby')).toMatchObject({ maxQuality: 20, qualityCap: 20 });
    expect(caps('Heavy Belt')).toMatchObject({ maxQuality: 0, qualityCap: 0 });
    // Bejewelled: a jewel socket in place of one of the two augment sockets, none to gain; one Montante of the two.
    const bejewelled = Object.values(built).filter((item) => item.jewelSockets! > 0).map((item) => item.name);

    expect(bejewelled).toEqual(['Twilight Longsword', 'Montante', 'Ornate Longsword', 'Primordial Blade']);
    expect(caps('Twilight Longsword')).toEqual({ maxSockets: 1, socketCap: 1, maxQuality: 20, qualityCap: 30 });
    expect(variants('Montante').map(({ maxSockets, socketCap, jewelSockets }) => [maxSockets, socketCap, jewelSockets])).toEqual([
      [2, 4, 0],
      [1, 1, 1],
    ]);
    expect(caps('Corona Amulet')).toMatchObject({ maxSockets: 1, socketCap: 1 });
    expect(caps('Stalking Belt')).toMatchObject({ maxSockets: 1, socketCap: 1 });
    expect(caps('Iron Ring')).toMatchObject({ maxSockets: 0, socketCap: 0 });
    expect(['Grasping Ring', 'Corona Amulet', 'Stalking Belt', 'Iron Ring'].map((name) => named[name]!.socketsAs)).toEqual(['Gloves', 'Helmet', 'Boots', null]);
    // Body armour 2 x 3: two, one more Exceptional, one more corrupted. A helmet 2 x 2: one and two more.
    expect(caps('Vaal Cuirass')).toEqual({ maxSockets: 2, socketCap: 4, maxQuality: 20, qualityCap: 30 });
    expect(caps('Rusted Greathelm')).toEqual({ maxSockets: 1, socketCap: 3, maxQuality: 20, qualityCap: 30 });
    // Caster weapons take sockets from corruption too (0.2.0g).
    expect(caps('Withered Wand')).toMatchObject({ maxSockets: 1, socketCap: 3, qualityCap: 30 });
    expect(caps('Lesser Life Flask')).toEqual({ maxSockets: 0, socketCap: 0, maxQuality: 20, qualityCap: 23 });
    // An item takes no more sockets than its cells; a gem's sockets are its supports', not an item's.
    const gear = Object.values(built).filter((item) => item.socketCap !== null && item.itemClass !== null && !/Skill Gem$/.test(item.itemClass));

    expect(gear.filter((item) => item.socketCap! > item.width! * item.height!).map((item) => item.itemClass)).toEqual([]);
  });

  it("gives every belt its charm slots, as the game shows them, where its data has none (Path of Building's rule)", () => {
    expect(named['Heavy Belt']?.implicits).toEqual(['BeltImplicitIncreasedStunThreshold1', 'BeltImplicitCharmSlots3']);
    // A belt with its own charm slot implicit keeps it alone.
    expect(named['Stalking Belt']?.implicits).toEqual(['BeltImplicitCharmSlots1', 'BeltImplicitBootsSocket1']);
    expect(Object.values(built).filter((item) => item.itemClass === 'Belt' && !item.implicits.some((id) => id.startsWith('BeltImplicitCharmSlots')))).toEqual([]);
  });

  it("gives a flask and a charm the game's values: recovery, duration, charges, a charm's effect", () => {
    expect(named['Lesser Life Flask']?.flask).toEqual({ kind: 'life', recovery: 50, duration: 30, chargesUsed: 10, chargesMax: 60, buff: null });
    expect(named['Greater Mana Flask']?.flask).toMatchObject({ kind: 'mana', recovery: 90, duration: 25 });
    expect(named['Ruby Charm']?.flask).toEqual({
      kind: 'charm',
      recovery: 0,
      duration: 40,
      chargesUsed: 20,
      chargesMax: 40,
      buff: {
        stats: [{ stat: 'base_fire_damage_resistance_%', value: 25 }],
        lines: ['+25% to Fire Resistance'],
        linesMarkup: ['+25% to [Resistances|Fire Resistance]'],
      },
    });
    // As the game writes it, through the charms' own descriptions.
    expect(named['Thawing Charm']?.flask?.buff?.lines).toEqual(['Grants Immunity to Freeze']);
    expect(Object.values(built).filter((item) => item.flask !== null).length).toBe(32);
  });

  it('gives a sceptre, a staff and a wand the skill it grants, named as the game names it', () => {
    expect(named['Rattling Sceptre']?.grantedSkills).toEqual([
      {
        gem: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill',
        name: 'Skeletal Warrior Minion',
        icon: 'Art/2DArt/SkillIcons/WitchWarriorSkeleton.dds',
        maxLevel: 20,
        source: 'inherent',
        offHandOnly: false,
      },
    ]);
    expect(named['Ashen Staff']?.grantedSkills.map((skill) => skill.name)).toEqual(['Firebolt']);
    expect(named['Lament Amulet']?.grantedSkills.length).toBeGreaterThan(1);
    expect(named['Iron Ring']?.grantedSkills).toEqual([]);
  });

  it("gives a base the ids of the bases of its name with other skills or implicits, the ones only a unique is on marked", () => {
    const SCEPTRES = 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/';
    const sceptres = variants('Shrine Sceptre');

    expect(sceptres.map(({ itemId, grantedSkills, uniqueOnly }) => [itemId, grantedSkills.map((skill) => skill.name), uniqueOnly])).toEqual([
      [`${SCEPTRES}FourSceptre6a`, ['Purity of Fire'], false],
      [`${SCEPTRES}FourSceptre6b`, ['Purity of Ice'], false],
      [`${SCEPTRES}FourSceptre6c`, ['Purity of Lightning'], false],
      [`${SCEPTRES}FourSceptreUnique1`, ['Impurity'], true],
    ]);
    // Each of them names them all, itself among them.
    expect(sceptres.map((item) => item.baseVariants)).toEqual(sceptres.map(() => sceptres.map(({ itemId }) => itemId)));
    expect(new Set(variants('Shrouded Mail').map(({ implicits }) => JSON.stringify(implicits))).size).toBe(3);
    expect(variants('Two-Stone Ring').map(({ itemId }) => itemId?.split('/').at(-1))).toEqual(['FourRing13a', 'FourRing13b', 'FourRing13c']);
    expect(new Set(Object.values(built).flatMap((item) => (item.baseVariants === null ? [] : [item.name]))).size).toBe(37);
    // A base alone of its name, or with bases all the same: none.
    expect(named['Rattling Sceptre']?.baseVariants).toBeNull();
    expect(named['Iron Ring']?.baseVariants).toBeNull();
  });

  it("gives a shield, a buckler, a sword, a spear and a trap the skill of its implicit display mod", () => {
    const skill = (name: string) => named[name]?.grantedSkills.map(({ name: shown, source, offHandOnly }) => ({ shown, source, offHandOnly }));

    expect(skill('Sigil Crest Shield')).toEqual([{ shown: 'Raise Shield', source: 'implicit', offHandOnly: false }]);
    expect(skill('Wooden Buckler')).toEqual([{ shown: 'Parry', source: 'implicit', offHandOnly: false }]);
    expect(skill('Shortsword')).toEqual([{ shown: 'Parry', source: 'implicit', offHandOnly: true }]);
    expect(skill('Hunting Spear')).toEqual([{ shown: 'Spear Throw', source: 'implicit', offHandOnly: false }]);
  });

  it("keeps a base's ModDomain number where its name is missing: a waystone's 6, a relic's 8, a base that takes no mods 41", () => {
    expect(named['Waystone (Tier 15)']).toMatchObject({ modDomain: null, modDomainId: 6 });
    expect(named['Urn Relic']).toMatchObject({ modDomain: null, modDomainId: 8 });
    // A base whose domain no mod has: currency, and a Keyblade.
    expect(named['Chaos Orb']).toMatchObject({ modDomain: null, modDomainId: 41 });
    expect(named.Keyblade).toMatchObject({ modDomain: null, modDomainId: 41 });
    expect(named['Vaal Cuirass']).toMatchObject({ modDomain: 'Item', modDomainId: 1 });
    // A unique has no base link.
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.modDomainId !== null)).toEqual([]);
  });

  it('gives gear its category, a base by its class in the uniques\' vocabulary, and nothing else one', () => {
    const gear = (name: string) => named[name]?.gearCategory;

    expect(['Heavy Belt', 'Sigil Crest Shield', 'Arced Blade', 'Withered Wand', 'Ultimate Life Flask', 'Stone Charm', "Meginord's Girdle"].map(gear)).toEqual([
      'Belt', 'Shield', 'Sword', 'Wand', 'Life Flask', 'Charm', 'Belt',
    ]);
    // The stash has no category of the limbs: their class's name.
    expect(['Combat Arm', "Maligaro's Perfection", 'Calm Leg'].map(gear)).toEqual(['Transcendent Arm', 'Transcendent Arm', 'Transcendent Leg']);
    // Every category a unique of gear has, some base has too: the two vocabularies meet.
    const ofBases = new Set(Object.values(built).filter((item) => item.rarity === 'normal').map((item) => item.gearCategory));
    const ofUniques = new Set(Object.values(built).filter((item) => item.rarity === 'unique').map((item) => item.gearCategory));

    expect([...ofUniques].filter((category) => category !== null && !ofBases.has(category))).toEqual([]);
    expect(Object.values(built).filter((item) => item.itemClass === 'StackableCurrency' && item.gearCategory !== null)).toEqual([]);
    // A two-handed base meets the two-handed uniques: the stash files those under the one-handed category.
    expect([named['Brain Rattler']?.gearCategory, named['Hrimnor\'s Hymn']?.gearCategory]).toEqual(['Mace', 'Mace']);
    expect(Object.values(built).filter((item) => item.rarity === 'normal' && item.itemClass === 'Two Hand Mace').every((item) => item.gearCategory === 'Mace')).toBe(true);
  });

  it("keeps dat-schema's item class flags", () => {
    const schema = JSON.parse(readFileSync(join(CACHE_DIR, readPatch(), 'schema.json'), 'utf8')) as TableSchema;

    expect(schemaEnum(schema, 'ItemClassFlags')).toEqual({ ...ITEM_CLASS_FLAGS });
  });

  it('says which bases can be corrupted: by their class, and a tablet by its own currency', () => {
    const corrupted = (name: string) => named[name]!.canBeCorrupted;

    expect(['Vaal Cuirass', 'Iron Ring', 'Ruby', 'Lesser Life Flask', 'Waystone (Tier 15)'].map(corrupted)).toEqual([true, true, true, true, true]);
    expect(['Omen of Sanctification', 'Chaos Orb'].map(corrupted)).toEqual([false, false]);

    const ofClass = (itemClass: string) => new Set(Object.values(built).filter((item) => item.itemClass === itemClass).map((item) => item.canBeCorrupted));

    expect(ofClass('SoulCore')).toEqual(new Set([false]));
    expect(ofClass('TowerAugmentation')).toEqual(new Set([true]));
    // All gear can be but the Transcendent limbs.
    expect(new Set(Object.values(built).filter((item) => item.gearCategory !== null && item.rarity === 'normal' && item.canBeCorrupted !== true).map((item) => item.gearCategory))).toEqual(LIMBS);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.canBeCorrupted !== null)).toEqual([]);
  });

  it('gives the unique jewels their limits, and none to the timeless ones, whose limit is shared', () => {
    const limits = Object.fromEntries(Object.entries(built).filter(([, item]) => item.limit !== null).map(([, item]) => [item.name, item.limit]));

    expect(limits).toEqual({
      'Against the Darkness': 1, 'Controlled Metamorphosis': 1, 'Flesh Crucible': 1, 'From Nothing': 1, 'Grand Spectrum': 3, 'Heart of the Well': 1,
      Megalomaniac: 1, "Pale Sovereign's Demand": 1, 'Prism of Belief': 1, 'Split Personality': 1, 'The Adorned': 1, Voices: 1,
    });
    expect(Object.entries(built).filter(([, item]) => item.gearCategory === 'Jewel' && item.rarity === 'unique' && item.limit === null).map(([, item]) => item.name).sort()).toEqual([
      'Heroic Tragedy', 'Undying Hate',
    ]);
  });

  it('says who made a unique, where the game does', () => {
    const of = (name: string) => named[name]!.origin?.format ?? null;
    const counted = Object.values(built).reduce<Record<string, number>>((sum, { origin }) => (origin === null ? sum : { ...sum, [origin.id]: (sum[origin.id] ?? 0) + 1 }), {});

    // Seen in the game: the first five.
    expect(["Adonia's Ego", 'Heroic Tragedy', 'Undying Hate', 'From Nothing', 'Controlled Metamorphosis', 'Seven-League Step'].map(of)).toEqual([
      'Ezomyte {0}', 'Kalguuran {0}', null, null, null, 'Socketless {0}',
    ]);
    expect(Object.keys(counted).sort()).toEqual(['Ezomyte', 'Kalguuran', 'Seven-League', 'Vaal']);
    expect(Object.values(built).filter((item) => item.rarity === 'normal' && item.origin !== null)).toEqual([]);
  });

  it("says which are unmodifiable: of the gear, what a Martial Artist's gloves turn into", () => {
    expect(Object.entries(built).filter(([, item]) => item.unmodifiable === true && item.gearCategory !== null).map(([, item]) => item.name)).toEqual(['Fists of Stone', 'Runeforged Fists of Stone']);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.unmodifiable !== null)).toEqual([]);
  });

  it('says which can have a fractured mod: gear, jewels, flasks, charms and waystones', () => {
    const classes = new Set(Object.values(built).filter((item) => item.canBeFractured === true).map((item) => item.itemClass));

    expect(['Body Armour', 'Ring', 'Belt', 'Quiver', 'Talisman', 'Jewel', 'LifeFlask', 'UtilityFlask', 'Map'].filter((name) => !classes.has(name))).toEqual([]);
    expect(['TowerAugmentation', 'SoulCore', 'Active Skill Gem', 'StackableCurrency'].filter((name) => classes.has(name))).toEqual([]);
    expect(new Set(Object.values(built).filter((item) => item.gearCategory !== null && item.rarity === 'normal' && item.canBeFractured !== true).map((item) => item.gearCategory))).toEqual(LIMBS);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.canBeFractured !== null)).toEqual([]);
  });

  it('says which can be corrupted twice: gear, jewels and skill gems, no flask, waystone, tablet or support gem', () => {
    const classes = (twice: boolean) => new Set(Object.values(built).filter((item) => item.canBeCorrupted === true && item.canBeTwiceCorrupted === twice).map((item) => item.itemClass));
    const again = classes(true);
    const once = classes(false);

    expect(['Body Armour', 'Ring', 'Amulet', 'Belt', 'Quiver', 'Talisman', 'Jewel', 'Active Skill Gem', 'Meta Skill Gem'].filter((name) => !again.has(name))).toEqual([]);
    expect(['LifeFlask', 'ManaFlask', 'UtilityFlask', 'Map', 'TowerAugmentation'].filter((name) => !once.has(name))).toEqual([]);
    // A class is one or the other; what cannot be corrupted cannot be twice.
    expect([...again].filter((name) => once.has(name))).toEqual([]);
    expect(Object.values(built).filter((item) => item.canBeCorrupted !== true && item.canBeTwiceCorrupted === true)).toEqual([]);
    expect(new Set(Object.values(built).filter((item) => item.itemClass === 'Support Skill Gem').map((item) => item.canBeTwiceCorrupted))).toEqual(new Set([false]));
  });

  it('keeps every tag the golden data has and adds the ones the hand list missed', () => {
    expect(Object.keys(golden).filter((id) => golden[id]!.tags.some((tag) => !built[id]!.tags.includes(tag)))).toEqual([]);
    // Tower shields, targes and crest shields were left without `armour` and `shield`, trap tools without `weapon`.
    expect(named['Golden Flame']?.tags).toEqual(['armour', 'default', 'demigods', 'not_for_sale', 'shield']);
    expect(named['Basket Trap']?.tags).toEqual(['default', 'ezomyte_basetype', 'ranged', 'trap', 'two_hand_weapon', 'twohand', 'weapon']);
    expect(named["Blacksmith's Whetstone"]?.tags).toEqual(['currency', 'default', 'quality_currency']);
  });

  it("gives a base its template's sockets, slot, rarities and quality, and its size", () => {
    const of = (name: string) => {
      const item = named[name]!;

      return [item.maxSockets, item.inventoryType, item.rarities?.join('/'), item.maxQuality, `${item.width}x${item.height}`];
    };

    expect(['Vaal Cuirass', 'Makeshift Crossbow', 'Iron Greaves', 'Wooden Buckler', 'Twig Focus', 'Iron Ring', 'Heavy Belt', 'Lesser Life Flask', 'Ruby Charm'].map(of)).toEqual([
      [2, 'BodyArmour', 'normal/magic/rare/unique', 20, '2x3'],
      [2, 'Weapon', 'normal/magic/rare/unique', 20, '2x4'],
      [1, 'Boots', 'normal/magic/rare/unique', 20, '2x2'],
      [1, 'Offhand', 'normal/magic/rare/unique', 20, '2x2'],
      [1, 'Offhand', 'normal/magic/rare/unique', 20, '2x3'],
      [0, 'Ring', 'normal/magic/rare/unique', 20, '1x1'],
      [0, 'Belt', 'normal/magic/rare/unique', 0, '2x1'],
      [0, 'Flask', 'normal/magic/unique', 20, '1x2'],
      [0, 'Flask', 'normal/magic/unique', 20, '1x1'],
    ]);
    // The flags of a class: a crossbow is a martial weapon, a wand and a staff are not, a shield is armour in the off hand.
    expect(['Makeshift Crossbow', 'Withered Wand', 'Ashen Staff', 'Wooden Buckler', 'Iron Ring'].map((name) => named[name]?.classFlags)).toEqual([
      ['WEAPON'],
      ['ONE_HAND'],
      [],
      ['OFF_HAND', 'ARMOUR'],
      ['JEWELLERY'],
    ]);
    // Every piece of gear goes in a slot; a unique has no template to say so.
    expect(Object.values(built).filter((item) => item.rarity === 'normal' && item.gearCategory !== null && item.inventoryType === null)).toEqual([]);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.maxSockets !== null)).toEqual([]);
  });

  it("gives a unique its art variants in the table's order and the stash tab's flags, a base neither", () => {
    expect(named['Grand Spectrum']?.variants?.map((variant) => variant.icon)).toEqual([
      'Art/2DItems/Jewels/Uniques/GrandSpectrum_Ruby.dds',
      'Art/2DItems/Jewels/Uniques/GrandSpectrum_Emerald.dds',
      'Art/2DItems/Jewels/Uniques/GrandSpectrum_Sapphire.dds',
    ]);
    expect(named['Grip of Kulemak']?.variants).toHaveLength(5);
    // The first variant is the icon; Guiding Palm's two others are hidden in both, its first shown.
    expect(named['Guiding Palm']?.icon).toBe(named['Guiding Palm']?.variants?.[0]?.icon);
    expect(named['Guiding Palm']?.showIfEmpty).toEqual({ standard: true, league: true });
    expect(named['Guiding Palm']?.variants?.slice(1).map((variant) => variant.showIfEmpty)).toEqual([
      { standard: false, league: false },
      { standard: false, league: false },
    ]);
    expect(named['Molten Tenet']?.showIfEmpty).toEqual({ standard: false, league: false });
    expect(named.Penance?.showIfEmpty).toEqual({ standard: false, league: true });

    const uniques = Object.values(built).filter((item) => item.rarity === 'unique');

    // 509 uniques on 1.0.0.5.3, three with more than one variant; 14 hidden in Standard, 7 in the league.
    expect(uniques.filter((item) => item.variants!.length > 1)).toHaveLength(3);
    expect(uniques.filter((item) => !item.showIfEmpty!.standard).length).toBeGreaterThan(10);
    expect(uniques.filter((item) => !item.showIfEmpty!.league).length).toBeLessThan(uniques.filter((item) => !item.showIfEmpty!.standard).length);
    expect(Object.values(built).filter((item) => item.rarity === 'normal' && (item.variants !== null || item.showIfEmpty !== null))).toEqual([]);
  });

  it('gives a base its implicit mods, a unique none', () => {
    expect(named['Iron Ring']?.implicits).toEqual(['RingImplicitPhysicalDamage1']);
    expect(named['Crude Bow']?.implicits).toEqual([]);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.implicits.length > 0)).toEqual([]);
  });

  it("gives the Catalysts' kinds of quality: thirteen for rings and amulets, the same for jewels, each by a tag", () => {
    const kinds = Object.values(qualityTypes);

    expect(kinds).toHaveLength(26);
    expect(qualityTypes.JewelleryQualityMana).toEqual({
      name: 'Quality (Mana Modifiers)', catalyst: named['Neural Catalyst']!.itemId, itemClasses: ['Ring', 'Amulet'], tags: ['mana'], implicits: true, explicits: true,
    });
    expect(qualityTypes.CurrencyJewelQualityDefences).toMatchObject({ catalyst: named['Refined Carapace Catalyst']!.itemId, itemClasses: ['Jewel'], tags: ['defences'] });
    expect(new Set(kinds.map(({ itemClasses }) => itemClasses.join()))).toEqual(new Set(['Ring,Amulet', 'Jewel']));
    expect(kinds.filter((kind) => kind.tags.length !== 1 || !kind.implicits || !kind.explicits)).toEqual([]);
  });

  it('lists the 510 uniques, each by its id with the name the game shows', () => {
    const list = uniqueList(built);

    expect(list).toHaveLength(510);
    expect(list.find(({ name }) => name === 'The Biting Gale')).toMatchObject({ id: 'Kingsguard', category: 'Body Armour', gearCategory: 'Body Armour' });
    expect(list.find(({ name }) => name === 'Grand Spectrum')?.variants).toHaveLength(3);
  });
});
