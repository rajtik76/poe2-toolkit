/** Self-contained unit tests: the item build is exercised against a small in-memory {@link GgpkSource}, so the suite needs no network or local GGPK extract. */

import type { GgpkSource, RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { decodePng } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildItemIcons } from '../src/buildIcons';
import { buildItems } from '../src/buildItems';
import { buildQualityTypes, extractItems, uniqueList } from '../src/index';
import { withIds } from './ids';
import { templateFile } from './templates';

/** The id of the Greatsword a player finds: another base and a unique have its name. */
const GREATSWORD = 'Metadata/Items/Weapons/Greatsword1';

const TABLES: Record<string, TableRow[]> = withIds({
  BaseItemTypes: [
    // Base tags [0] union the template chain's; the out-of-range index 99 is dropped.
    // ModDomain 1 -> the `Item` domain.
    // Implicit_Mods index 9 is past the Mods table: dropped.
    {
      Id: GREATSWORD,
      Unmodifiable: true,
      Name: 'Greatsword',
      ItemClass: 0,
      ItemVisualIdentity: 0,
      ModDomain: 1,
      DropLevel: 12,
      Tags: [0, 99],
      Implicit_Mods: [1, 9, 0],
      InheritsFrom: 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword',
      Width: 2,
      Height: 4,
    },
    // No ModDomain -> modDomain is null.
    { Name: 'Rapier', FlavourText: 3, ItemClass: 1, ItemVisualIdentity: 1, InheritsFrom: 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/AbstractOneHandSword' },
    // Another row of the name, other art and no template: a variant of the base.
    { Id: 'Metadata/Items/Weapons/Greatsword2Unique', Name: 'Greatsword', ItemClass: 0, ItemVisualIdentity: 2 },
    { Name: 'No Art', ItemClass: 1, ItemVisualIdentity: null },
    { Name: 'Dev Base [DNT]', ItemClass: 0, ItemVisualIdentity: 0 },
    // An item class with no entry in CLASS_TAGS contributes only its own base tags;
    // ModDomain 6 is a nameless enum slot, so modDomain resolves to null and modDomainId keeps 6.
    { Name: 'Cobalt Jewel', ItemClass: 2, ItemVisualIdentity: 5, ModDomain: 6, Tags: [1] },
    // Armour bases: a pure-evasion helmet (ArmourTypes only) and a shield (ArmourTypes
    // armour + ShieldTypes block merged into one value).
    { Name: 'Viper Cap', ItemClass: 3, ItemVisualIdentity: 9, ModDomain: 1, Tags: [] },
    { Name: 'Plate Shield', ItemClass: 4, ItemVisualIdentity: 10, ModDomain: 1, Tags: [], InheritsFrom: 'Metadata/Items/Armours/Shields/AbstractShield', Width: 2, Height: 2 },
    { Name: 'Crystal Focus', ItemClass: 5, ItemVisualIdentity: 11, ModDomain: 1, Tags: [] },
    { Name: 'Wooden Buckler', ItemClass: 6, ItemVisualIdentity: 12, ModDomain: 1, Tags: [] },
    { Name: 'Bronze Kite Shield', ItemClass: 4, ItemVisualIdentity: 13, ModDomain: 1, Tags: [] },
    // Weapon bases: a bow (full WeaponTypes row), a crossbow (the one class with a
    // ReloadTime) and a sceptre (an ItemSpirit row instead of damage).
    { Name: 'Crude Bow', ItemClass: 7, ItemVisualIdentity: 15, ModDomain: 1, DropLevel: 1, Tags: [] },
    { Name: 'Makeshift Crossbow', ItemClass: 8, ItemVisualIdentity: 16, ModDomain: 1, DropLevel: 3, Tags: [] },
    { Name: 'Shrine Sceptre', ItemClass: 9, ItemVisualIdentity: 17, ModDomain: 1, DropLevel: 8, Tags: [] },
    // A skill gem a unique shares its name with, and an unreleased placeholder marked other than [DNT].
    { Id: 'Metadata/Items/Gem/SkillGemCrossbowRequiem', Name: 'Requiem', ItemClass: 10, ItemVisualIdentity: 0 },
    { Name: '[DNT-UNUSED] Axe Chop', ItemClass: 0, ItemVisualIdentity: 0 },
    // An implicit mod that adds a tag ("Can roll Ring Modifiers"), and one past the Mods table.
    { Name: 'Grasping Mail', ItemClass: 3, ItemVisualIdentity: 9, Tags: [], Implicit_Mods: [2, 7] },
    // Jewellery that gains bonuses from socketed items as though it was gloves, its one hidden socket; a ring without; a
    // flask; a sword two cells big, its caps kept to them.
    { Name: 'Grasping Ring', ItemClass: 11, ItemVisualIdentity: 0, Implicit_Mods: [3], InheritsFrom: 'Metadata/Items/Rings/AbstractRing', Width: 1, Height: 1 },
    // Bejewelled: a jewel socket in place of an augment socket, no more to gain.
    { Name: 'Twilight Longsword', ItemClass: 0, ItemVisualIdentity: 0, ModDomain: 1, Implicit_Mods: [5], InheritsFrom: 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword', Width: 2, Height: 4 },
    { Name: 'Iron Ring', ItemClass: 11, ItemVisualIdentity: 0, Implicit_Mods: [4], InheritsFrom: 'Metadata/Items/Rings/AbstractRing', Width: 1, Height: 1 },
    { Name: 'Small Life Flask', ItemClass: 12, ItemVisualIdentity: 0, InheritsFrom: 'Metadata/Items/Flasks/AbstractLifeFlask', Width: 1, Height: 2 },
    { Name: 'Stub Sword', ItemClass: 0, ItemVisualIdentity: 0, InheritsFrom: 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword', Width: 1, Height: 3 },
  ],
  // A class's category gives its label: linked (Two Hand Sword), plain (Helmet), empty (Jewel), past the table (One
  // Hand Sword) or none (the rest).
  ItemClasses: [
    // Flags by the enum's index: WEAPON, MELEE; 99 is past the enum and dropped.
    { Id: 'Two Hand Sword', ItemClassCategory: 0, ItemClassFlags: [2, 0, 99], CanBeCorrupted: true, CanBeFractured: true }, { Id: 'One Hand Sword', ItemClassCategory: 9 },
    { Id: 'Jewel', ItemClassCategory: 2 }, { Id: 'Helmet', ItemClassCategory: 1 },
    { Id: 'Shield' }, { Id: 'Focus' }, { Id: 'Buckler' }, { Id: 'Bow' }, { Id: 'Crossbow' }, { Id: 'Sceptre' },
    // Ring: JEWELLERY.
    { Id: 'Active Skill Gem' }, { Id: 'Ring', ItemClassFlags: [6] }, { Id: 'LifeFlask' },
    { Id: 'TowerAugmentation', CanBeCorrupted: false, CanBeFractured: false },
  ],
  // The two-handed sword's class, a one-handed one's, and a row of no class.
  WieldableClasses: [{ ItemClass: 0, TwoWeaponSlots: true }, { ItemClass: 1, TwoWeaponSlots: false }, { ItemClass: null, TwoWeaponSlots: true }],
  // The Catalysts' quality types: rings (11), the Refined Catalysts' jewels (2); a row naming no class.
  AlternateQualityTypes: [{ ItemClass: [11] }, { ItemClass: [2] }, {}],
  Tags: [{ Id: 'ezomyte_basetype' }, { Id: 'abyss_jewel' }, { Id: 'ring' }],
  ItemClassCategories: [{ Text: '[Sword|Two Hand Sword]' }, { Text: 'Helmet' }, { Text: '' }],
  Mods: [
    { Id: 'TwoHandSwordImplicit1' },
    { Id: 'TwoHandSwordImplicit2' },
    { Id: 'GraspingMailImplicit', Tags: [2] },
    { Id: 'RingImplicitGloveSocket', Stat1: 0 },
    // A stat past the table: none.
    { Id: 'RingImplicitLife', Stat1: 1, Stat2: 9 },
    { Id: 'SwordImplicitBejewelledDummyStat1', Stat1: 2 },
  ],
  Stats: [{ Id: 'local_item_benefit_socketable_as_if_gloves' }, { Id: 'base_maximum_life' }, { Id: 'dummy_display_stat_bejewelled_base' }],
  ItemVisualIdentity: [
    { Id: 'Greatsword', DDSFile: 'Art/2DItems/Weapons/greatsword.dds' },
    { Id: 'Rapier', DDSFile: 'Art/2DItems/Weapons/rapier.dds' },
    { Id: 'GreatswordAlt', DDSFile: 'Art/2DItems/Weapons/greatsword_alt.dds' },
    // `_a` art-variant suffix: flavour text is keyed by the id without it.
    { Id: 'UniqueSwordOro_a', DDSFile: 'Art/2DItems/Weapons/oro.dds', AOFile: 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/uniques/OrosSacrifice/OrosSacrificeDrop.ao' },
    { Id: 'UniqueSwordBehemoth', DDSFile: 'Art/2DItems/Weapons/behemoth.dds' },
    { Id: 'CobaltJewel', DDSFile: 'Art/2DItems/jewel.dds' },
    // Unique flasks reuse a base flask model, so their AOFile names the base type.
    { Id: 'UniqueFlaskLife', DDSFile: 'Art/2DItems/Flasks/Uniques/lifeuniq.dds', AOFile: 'Metadata/Items/Flasks/Basetypes/FlaskLife7Drop.ao' },
    { Id: 'UniqueFlaskMana', DDSFile: 'Art/2DItems/Flasks/Uniques/manauniq.dds', AOFile: 'Metadata/Items/Flasks/Basetypes/FlaskMana9Drop.ao' },
    { Id: 'UniqueFlaskX', DDSFile: 'Art/2DItems/Flasks/Uniques/mystery.dds' }, // no AOFile -> stays Flask
    { Id: 'ViperCap', DDSFile: 'Art/2DItems/Armours/Helmets/vipercap.dds' },
    { Id: 'PlateShield', DDSFile: 'Art/2DItems/Armours/Shields/plateshield.dds' },
    { Id: 'CrystalFocus', DDSFile: 'Art/2DItems/Armours/Focus/crystalfocus.dds' },
    { Id: 'WoodenBuckler', DDSFile: 'Art/2DItems/Armours/Shields/woodenbuckler.dds' },
    { Id: 'BronzeKiteShield', DDSFile: 'Art/2DItems/Armours/Shields/bronzekite.dds' },
    // A unique flask whose base model is neither Life nor Mana: the category stays Flask.
    { Id: 'UniqueFlaskUtility', DDSFile: 'Art/2DItems/Flasks/Uniques/util.dds', AOFile: 'Metadata/Items/Flasks/Basetypes/FlaskUtility3.ao' },
    { Id: 'CrudeBow', DDSFile: 'Art/2DItems/Weapons/crudebow.dds' },
    { Id: 'MakeshiftCrossbow', DDSFile: 'Art/2DItems/Weapons/makeshiftcrossbow.dds' },
    { Id: 'ShrineSceptre', DDSFile: 'Art/2DItems/Weapons/shrinesceptre.dds' },
  ],
  AttributeRequirements: [{ BaseItemType: 0, ReqStr: 40, ReqDex: 10, ReqInt: 0 }],
  // Both tables key on a BaseItemTypes row index.
  ArmourTypes: [
    { BaseItemType: 6, Armour: 0, Evasion: 179, EnergyShield: 0, Ward: 0 },
    { BaseItemType: 7, Armour: 50, Evasion: 0, EnergyShield: 0, Ward: 0 },
    { BaseItemType: 8, EnergyShield: 88 }, // other stat columns omitted -> default 0
    { BaseItemType: 10, Armour: 40 },
    { Armour: 5 }, // no BaseItemType -> skipped
  ],
  ShieldTypes: [
    { BaseItemType: 7, Block: 25 },
    { BaseItemType: 9, Block: 30 }, // shield-only base, no ArmourTypes row
    { BaseItemType: 10 }, // in both tables, Block column omitted -> defaults to 0
    { Block: 7 }, // no BaseItemType -> skipped
  ],
  // Keyed on a BaseItemTypes row index like ArmourTypes.
  WeaponTypes: [
    { BaseItemType: 0, CritChance: 500, Speed: 1450, DamageMin: 12, DamageMax: 21, RangeMax: 13, ReloadTime: 0 },
    { BaseItemType: 11, CritChance: 500, Speed: 850, DamageMin: 6, DamageMax: 10 }, // RangeMax/ReloadTime omitted -> 0
    { BaseItemType: 12, CritChance: 500, Speed: 750, DamageMin: 9, DamageMax: 15, RangeMax: 0, ReloadTime: 800 },
    { CritChance: 500 }, // no BaseItemType -> skipped
  ],
  // Spirit granted by sceptre bases; same BaseItemTypes row-index join.
  ItemSpirit: [
    { BaseItemType: 13, SpiritGranted: 100 },
    { SpiritGranted: 50 }, // no BaseItemType -> skipped
  ],
  FlavourText: [
    { Id: 'UniqueSwordOro', Text: 'A blade of fire.\r\nForged in endless war.' },
    { Id: 'UniqueSwordBehemoth', Text: 'Heavy is the blade.' },
    { Text: 'Orphan flavour with no Id -> skipped.' }, // malformed row: no string Id
    { Id: 'RapierText', Text: 'A base has its own.\r\n- A Smith' },
  ],
  // Two two-handed uniques, a [DNT] placeholder, a name clashing
  // with a base, and three unique flasks (life, mana, model-less).
  UniqueJewelLimits: [{ JewelName: 0, Limit: 3 }],
  Origin: [{ Id: 'Vaal', Format: 'Vaal {0}' }, { Id: 'Ezomyte', Format: 'Ezomyte {0}' }],
  UniqueOrigins: [{ Unique: 0, Origin: 1 }],
  UniqueStashLayout: [
    { WordsKey: 0, ItemVisualIdentityKey: 3, UniqueStashTypesKey: 0, ShowIfEmptyStandard: true, ShowIfEmptyChallengeLeague: true },
    { WordsKey: 3, ItemVisualIdentityKey: 4, UniqueStashTypesKey: 1, ShowIfEmptyStandard: true, ShowIfEmptyChallengeLeague: true },
    // Behemoth's other variants: another art, hidden in both, and one without art, hidden in Standard only.
    { WordsKey: 3, ItemVisualIdentityKey: 2, UniqueStashTypesKey: 1, ShowIfEmptyStandard: false, ShowIfEmptyChallengeLeague: false },
    { WordsKey: 3, UniqueStashTypesKey: 1, ShowIfEmptyStandard: false, ShowIfEmptyChallengeLeague: true },
    { WordsKey: 1, ItemVisualIdentityKey: 0, UniqueStashTypesKey: 0 },
    { WordsKey: 2, ItemVisualIdentityKey: 1, UniqueStashTypesKey: 1 },
    { WordsKey: 4, ItemVisualIdentityKey: 6, UniqueStashTypesKey: 2 },
    { WordsKey: 5, ItemVisualIdentityKey: 7, UniqueStashTypesKey: 2 },
    { WordsKey: 6, ItemVisualIdentityKey: 8, UniqueStashTypesKey: 2 },
    { WordsKey: 7, ItemVisualIdentityKey: 14, UniqueStashTypesKey: 2 },
    { WordsKey: 8, ItemVisualIdentityKey: 1, UniqueStashTypesKey: 0 },
    // Uniques of the same name in the data and in game, and one the game names otherwise.
    { WordsKey: 9, ItemVisualIdentityKey: 0, UniqueStashTypesKey: 0 },
    { WordsKey: 10, ItemVisualIdentityKey: 0, UniqueStashTypesKey: 0 },
  ],
  Words: [
    { Text: "Oro's Sacrifice", Text2: "Oro's Sacrifice" }, { Text: 'Dev Unique [DNT]', Text2: 'Dev Unique [DNT]' }, { Text: 'Greatsword', Text2: 'Greatsword' }, { Text: 'Behemoth', Text2: 'Behemoth' },
    { Text: 'Sanguine Vial', Text2: 'Sanguine Vial' }, { Text: 'Azure Vial', Text2: 'Azure Vial' }, { Text: 'Mystery Vial', Text2: 'Mystery Vial' }, { Text: 'Diamond Vial', Text2: 'Diamond Vial' },
    { Text: 'Requiem', Text2: 'Requiem' }, { Text: 'Tabula Rasa', Text2: 'Tabula Rasa' }, { Text: "Sekhema's Resolve Fire", Text2: "Safrin's Resolve" },
  ],
  UniqueStashTypes: [{ Id: 'Sword' }, { Id: 'SwordTwoHand' }, { Id: 'Flask' }],
});

function fakeSource(images: Record<string, RgbaImage | null> = {}): GgpkSource & { dds(path: string): Promise<RgbaImage | null> } {
  return {
    table: (name: string) => Promise.resolve(TABLES[name] ?? []),
    file: templateFile,
    dds: (path: string) => Promise.resolve(images[path] ?? null),
  };
}

const px = (): RgbaImage => ({ width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 4]) });

describe('buildItems', () => {
  it('maps a base with its class, icon and attribute requirements', async () => {
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]).toEqual({
      rarity: 'normal',
      name: 'Greatsword',
      itemId: GREATSWORD,
      hash: 1000,
      uniqueOnly: false,
      icon: 'Art/2DItems/Weapons/greatsword.dds',
      itemClass: 'Two Hand Sword',
      classLabel: 'Two Hand Sword',
      classLabelMarkup: '[Sword|Two Hand Sword]',
      category: null,
      // Two-handed, filed as the stash files a two-handed unique: under its one-handed category.
      gearCategory: 'Sword',
      twoHanded: true,
      req: { str: 40, dex: 10, int: 0 },
      armour: null, // a weapon has no ArmourTypes/ShieldTypes row
      weapon: { damageMin: 12, damageMax: 21, critical: 500, attackTime: 1450, rangeMax: 13, reloadTime: 0 },
      spirit: 0,
      flask: null,
      grantedSkills: [],
      dropLevel: 12,
      flavourText: null,
      modDomain: 'Item',
      modDomainId: 1,
      tags: ['default', 'ezomyte_basetype', 'sword', 'two_hand_weapon', 'twohand', 'weapon'],
      maxSockets: 2,
      // Two more: an Exceptional base's and corruption's.
      socketCap: 4,
      socketsAs: null,
      jewelSockets: 0,
      inventoryType: 'Weapon',
      rarities: ['normal', 'magic', 'rare', 'unique'],
      maxQuality: 20,
      // The Vaal Infuser's.
      qualityCap: 30,
      classFlags: ['MELEE', 'WEAPON'],
      canBeCorrupted: true,
      canBeTwiceCorrupted: false,
      canBeFractured: true,
      unmodifiable: true,
      limit: null,
      origin: null,
      width: 2,
      height: 4,
      implicits: ['TwoHandSwordImplicit2', 'TwoHandSwordImplicit1'],
      showIfEmpty: null,
      variants: null,
      // The other Greatsword, a base of its own, is a unique's alone.
      baseVariants: [GREATSWORD, 'Metadata/Items/Weapons/Greatsword2Unique'],
    });
  });

  it('gives jewellery socketable as other gear its hidden socket, and each base the most sockets and quality it can have', async () => {
    const items = await buildItems(fakeSource());
    const caps = (name: string) => {
      const { maxSockets, socketCap, maxQuality, qualityCap } = items[name]!;

      return { maxSockets, socketCap, maxQuality, qualityCap };
    };

    // The hidden socket, which neither an Exceptional base nor corruption adds to, taking augments as gloves do.
    // A ring's template has no quality: the default 20 its quality types give, 30 by the Vaal Catalysing Infuser.
    expect(caps('Grasping Ring')).toEqual({ maxSockets: 1, socketCap: 1, maxQuality: 20, qualityCap: 30 });
    expect([items['Grasping Ring']!.socketsAs, items['Iron Ring']!.socketsAs]).toEqual(['Gloves', null]);
    expect(caps('Iron Ring')).toEqual({ maxSockets: 0, socketCap: 0, maxQuality: 20, qualityCap: 30 });
    // A jewel: the default 20, no infuser.
    expect(caps('Cobalt Jewel')).toMatchObject({ maxQuality: 20, qualityCap: 20 });
    // A Bejewelled sword: one augment socket and one jewel socket of its two, none to gain; the infuser's quality still.
    expect(caps('Twilight Longsword')).toEqual({ maxSockets: 1, socketCap: 1, maxQuality: 20, qualityCap: 30 });
    expect([items['Twilight Longsword']!.jewelSockets, items[GREATSWORD]!.jewelSockets]).toEqual([1, 0]);
    // A Vaal Orb's quality on a flask, up to 23%.
    expect(caps('Small Life Flask')).toEqual({ maxSockets: 0, socketCap: 0, maxQuality: 20, qualityCap: 23 });
    // Never more sockets than cells; a base with no size counts one.
    expect(caps('Stub Sword')).toMatchObject({ maxSockets: 2, socketCap: 3 });
    expect(caps('Rapier')).toMatchObject({ maxSockets: 1, socketCap: 1, qualityCap: 30 });
  });

  it("takes from the base's template its sockets, its slot, its rarities and its quality", async () => {
    const items = await buildItems(fakeSource());

    expect(items['Plate Shield']).toMatchObject({
      tags: ['armour', 'default', 'shield'],
      maxSockets: 1,
      inventoryType: 'Offhand',
      rarities: ['normal', 'magic', 'rare', 'unique'],
      maxQuality: 20,
      width: 2,
      height: 2,
    });
  });

  it('says whether a base can be corrupted, by its class or a currency of its own, a tablet, and again by one for corrupted items', async () => {
    const source = fakeSource();
    const bases = [
      ...TABLES.BaseItemTypes!,
      { Name: 'Breach Tablet', ItemClass: 13, ItemVisualIdentity: 0 },
      { Id: 'Metadata/Items/Currency/CurrencyIncursionDoubleCorrupt' },
      { Id: 'Metadata/Items/Currency/CurrencyIncursionCorruptTablet' },
      {},
    ];
    const at = TABLES.BaseItemTypes!.length;
    const tables: typeof TABLES = withIds({
      ...TABLES,
      BaseItemTypes: bases,
      // The helmet's class (3) cannot be corrupted a first time, as a support gem's. Rows without a base or classes add nothing.
      Incursion2CorruptionCurrencies: [{ BaseItemType: at + 1, ItemClasses: [0, 3] }, { BaseItemType: at + 2, ItemClasses: [13] }, { BaseItemType: at + 3 }, { BaseItemType: null }],
    });
    const items = await buildItems({ ...source, table: (name) => Promise.resolve(tables[name] ?? []) });
    const flags = (name: string) => [items[name]!.canBeCorrupted, items[name]!.canBeTwiceCorrupted];

    expect([GREATSWORD, 'Viper Cap', 'Breach Tablet'].map(flags)).toEqual([[true, true], [false, false], [true, false]]);
  });

  it.each(['CanBeCorrupted', 'CanBeFractured'])('throws for tables decoded before %s was read, which would let no base be', async (column) => {
    const source = fakeSource();
    const old = TABLES.ItemClasses!.map((row) => ({ ...row, [column]: undefined }));

    await expect(buildItems({ ...source, table: (name) => (name === 'ItemClasses' ? Promise.resolve(old) : source.table(name)) })).rejects.toThrow(
      `ItemClasses has no ${column} column: decode the tables again`,
    );
  });

  it('throws for tables decoded before Unmodifiable was read, which would let every base be modified', async () => {
    const source = fakeSource();
    const old = TABLES.BaseItemTypes!.map((row) => ({ ...row, Unmodifiable: undefined }));

    await expect(buildItems({ ...source, table: (name) => (name === 'BaseItemTypes' ? Promise.resolve(old) : source.table(name)) })).rejects.toThrow(
      'BaseItemTypes has no Unmodifiable column: decode the tables again',
    );
  });

  it('throws for wieldable classes decoded without their slots, which would make every weapon one-handed', async () => {
    const source = fakeSource();
    // As gem-extractor's columns alone decode the table.
    const old = [{ ItemClass: 0 }];

    await expect(buildItems({ ...source, table: (name) => (name === 'WieldableClasses' ? Promise.resolve(old) : source.table(name)) })).rejects.toThrow(
      'WieldableClasses has no TwoWeaponSlots column: decode the tables again',
    );
  });

  it('gives a base without a template none of it: no sockets, slot, rarity or quality, its size unknown', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Viper Cap']).toMatchObject({ maxSockets: 0, inventoryType: null, rarities: [], maxQuality: 0, classFlags: [], width: null, height: null });
  });

  it('gives a gear base the gear category of its class, in the uniques\' vocabulary, and anything else none', async () => {
    const items = await buildItems(fakeSource());

    expect(items.Rapier?.gearCategory).toBe('Sword');
    expect(Object.values(items).filter((item) => item.itemClass === 'Buckler').map((item) => item.gearCategory)).toEqual(['Shield']);
  });

  it('gives no gear category to currency, nor to a unique of a stash category that is not gear (a map)', async () => {
    const firstClass = TABLES.ItemClasses!.length;
    const tables: Record<string, TableRow[]> = withIds({
      ...TABLES,
      ItemClasses: [...TABLES.ItemClasses!, { Id: 'StackableCurrency' }],
      BaseItemTypes: [...TABLES.BaseItemTypes!, { Name: 'Orb', ItemClass: firstClass, ItemVisualIdentity: 0, Tags: [] }],
      UniqueStashTypes: [...TABLES.UniqueStashTypes!, { Id: 'Map' }],
      UniqueStashLayout: [
        ...TABLES.UniqueStashLayout!,
        { WordsKey: TABLES.Words!.length, ItemVisualIdentityKey: 4, UniqueStashTypesKey: TABLES.UniqueStashTypes!.length },
      ],
      Words: [...TABLES.Words!, { Text: 'Unique Map', Text2: 'Unique Map' }],
    });
    const items = await buildItems({ table: (name: string) => Promise.resolve(tables[name] ?? []), file: templateFile });

    expect([items.Orb, items['Unique Map']].map((item) => [item?.category, item?.gearCategory])).toEqual([
      [null, null],
      ['Map', null],
    ]);
  });

  it('labels a base by its class category, link kept only where the text has one', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Viper Cap']).toMatchObject({ classLabel: 'Helmet' });
    expect(items['Viper Cap']).not.toHaveProperty('classLabelMarkup');
    expect(items['Cobalt Jewel']?.classLabel).toBeNull(); // empty text
    expect(items.Rapier?.classLabel).toBeNull(); // category past the table
    expect(items['Crude Bow']?.classLabel).toBeNull(); // no category
  });

  it('gives a base without implicit mods an empty list', async () => {
    const items = await buildItems(fakeSource());

    expect(items.Rapier?.implicits).toEqual([]);
  });

  it('maps a base ModDomain to its name and yields null for a missing or nameless one', async () => {
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.modDomain).toBe('Item');
    expect(items.Rapier?.modDomain).toBeNull(); // no ModDomain on the row
    expect(items['Cobalt Jewel']?.modDomain).toBeNull(); // nameless enum slot
  });

  it('keeps the base ModDomain number, named or not, and null where the row has none', async () => {
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.modDomainId).toBe(1);
    expect(items.Rapier?.modDomainId).toBeNull();
    expect(items['Cobalt Jewel']?.modDomainId).toBe(6);
  });

  it('flags one-handers as not two-handed and defaults missing reqs to 0', async () => {
    const items = await buildItems(fakeSource());

    expect(items.Rapier).toMatchObject({ twoHanded: false, req: { str: 0, dex: 0, int: 0 } });
  });

  it('gives each base of a name its own entry, with the ids of all of them, and the one only a unique is on marked', async () => {
    const items = await buildItems(fakeSource());
    const ids = items[GREATSWORD]!.baseVariants!;

    expect(ids).toEqual([GREATSWORD, 'Metadata/Items/Weapons/Greatsword2Unique']);
    expect(ids.map((id) => items[id])).toMatchObject([
      { name: 'Greatsword', uniqueOnly: false, icon: 'Art/2DItems/Weapons/greatsword.dds', dropLevel: 12, baseVariants: ids },
      { name: 'Greatsword', uniqueOnly: true, icon: 'Art/2DItems/Weapons/greatsword_alt.dds', dropLevel: 0, baseVariants: ids },
    ]);
  });

  it('skips art-less bases and [DNT] placeholders', async () => {
    const items = await buildItems(fakeSource());

    expect(items['No Art']).toBeUndefined();
    expect(items['Dev Base [DNT]']).toBeUndefined();
  });

  it("derives a base one-hander's effective tags from its template chain plus default", async () => {
    const items = await buildItems(fakeSource());

    expect(items.Rapier?.tags).toEqual(['default', 'one_hand_weapon', 'onehand', 'sword', 'weapon']);
  });

  it('adds the tags its implicit mods add', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Grasping Mail']?.tags).toEqual(['default', 'ring']);
  });

  it('gives a base without a template only its own tags plus default', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Cobalt Jewel']?.tags).toEqual(['abyss_jewel', 'default']);
  });

  it('reads base defensive stats from ArmourTypes (evasion here, block 0)', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Viper Cap']?.armour).toEqual({ armour: 0, evasion: 179, energyShield: 0, ward: 0, block: 0 });
  });

  it('defaults the ArmourTypes stat columns a row omits to 0', async () => {
    const items = await buildItems(fakeSource());

    // Crystal Focus' row carries only EnergyShield; armour/evasion/ward fall back to 0.
    expect(items['Crystal Focus']?.armour).toEqual({ armour: 0, evasion: 0, energyShield: 88, ward: 0, block: 0 });
  });

  it('merges ArmourTypes armour with ShieldTypes block on a shield base', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Plate Shield']?.armour).toEqual({ armour: 50, evasion: 0, energyShield: 0, ward: 0, block: 25 });
  });

  it('takes block from a shield-only base absent from ArmourTypes', async () => {
    const items = await buildItems(fakeSource());

    // Wooden Buckler is only in ShieldTypes: armour stats are 0, block comes through.
    expect(items['Wooden Buckler']?.armour).toEqual({ armour: 0, evasion: 0, energyShield: 0, ward: 0, block: 30 });
  });

  it('defaults a merged base block to 0 when its ShieldTypes row omits it', async () => {
    const items = await buildItems(fakeSource());

    // Bronze Kite Shield is in both tables but its ShieldTypes row has no Block column.
    expect(items['Bronze Kite Shield']?.armour).toEqual({ armour: 40, evasion: 0, energyShield: 0, ward: 0, block: 0 });
  });

  it('ignores armour/shield rows that carry no BaseItemType', async () => {
    // The `{ Armour: 5 }` / `{ Block: 7 }` rows have no BaseItemType, so they map to
    // nothing and never bleed onto index-0 (Greatsword, a weapon with no row).
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.armour).toBeNull();
  });

  it('gives a base with no defensive row a null armour, not zeros', async () => {
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.armour).toBeNull(); // weapon
    expect(items['Cobalt Jewel']?.armour).toBeNull(); // jewel
  });

  it('reads melee weapon stats from WeaponTypes', async () => {
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.weapon).toEqual({
      damageMin: 12, damageMax: 21, critical: 500, attackTime: 1450, rangeMax: 13, reloadTime: 0,
    });
  });

  it('defaults the WeaponTypes columns a row omits to 0', async () => {
    const items = await buildItems(fakeSource());

    // Crude Bow's row carries no RangeMax/ReloadTime; both fall back to 0.
    expect(items['Crude Bow']?.weapon).toEqual({
      damageMin: 6, damageMax: 10, critical: 500, attackTime: 850, rangeMax: 0, reloadTime: 0,
    });
  });

  it('carries a crossbow reload time through', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Makeshift Crossbow']?.weapon).toEqual({
      damageMin: 9, damageMax: 15, critical: 500, attackTime: 750, rangeMax: 0, reloadTime: 800,
    });
  });

  it('gives a base with no WeaponTypes row a null weapon, not zeros', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Viper Cap']?.weapon).toBeNull(); // armour
    expect(items['Cobalt Jewel']?.weapon).toBeNull(); // jewel
    expect(items['Shrine Sceptre']?.weapon).toBeNull(); // sceptre without a WeaponTypes fixture row
  });

  it('reads spirit from ItemSpirit and defaults it to 0 elsewhere', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Shrine Sceptre']?.spirit).toBe(100);
    expect(items[GREATSWORD]?.spirit).toBe(0); // no ItemSpirit row
  });

  it('ignores weapon/spirit rows that carry no BaseItemType', async () => {
    // The `{ CritChance: 500 }` / `{ SpiritGranted: 50 }` rows have no BaseItemType,
    // so they never bleed onto index-0 (Greatsword keeps its own row's stats).
    const items = await buildItems(fakeSource());

    expect(items[GREATSWORD]?.weapon?.damageMin).toBe(12);
    expect(items[GREATSWORD]?.spirit).toBe(0);
  });

  it('passes DropLevel through and defaults a base without one to 0', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Makeshift Crossbow']?.dropLevel).toBe(3);
    expect(items.Rapier?.dropLevel).toBe(0); // no DropLevel column on the row
  });
});

describe('buildItems - uniques', () => {
  it('keys a unique by its name in the data (Words.Text), with the name the game shows and its number', async () => {
    const items = await buildItems(fakeSource());

    expect(items["Sekhema's Resolve Fire"]).toMatchObject({ rarity: 'unique', name: "Safrin's Resolve", hash: 2010, itemId: null });
    expect(items).not.toHaveProperty("Safrin's Resolve");
  });

  it('fails on a Words table decoded without its Text2 column, and on a unique whose Text2 is empty', async () => {
    const tables: Record<string, TableRow[]> = { ...TABLES, Words: TABLES.Words!.map(({ Text }) => ({ Text })) };

    await expect(buildItems({ table: (name: string) => Promise.resolve(tables[name] ?? []), file: templateFile })).rejects.toThrow(
      "Words has no Text2 for Oro's Sacrifice: decode the Words table again with its Text2 column",
    );

    // The column there, a row's name empty: no decoding fixes that.
    const empty: Record<string, TableRow[]> = { ...TABLES, Words: TABLES.Words!.map((row, index) => (index === 0 ? { ...row, Text2: '' } : row)) };

    await expect(buildItems({ table: (name: string) => Promise.resolve(empty[name] ?? []), file: templateFile })).rejects.toThrow(
      "Words row 0 (Oro's Sacrifice) has an empty Text2: the game shows the unique under no name",
    );
  });

  it('lists every unique by name, with its id, its categories and its art variants; no base', async () => {
    const list = uniqueList(await buildItems(fakeSource()));

    expect(list.map(({ name }) => name)).toEqual([
      'Azure Vial',
      'Behemoth',
      'Diamond Vial',
      'Greatsword',
      'Mystery Vial',
      "Oro's Sacrifice",
      'Requiem',
      "Safrin's Resolve",
      'Sanguine Vial',
      'Tabula Rasa',
    ]);
    expect(list.find(({ name }) => name === "Safrin's Resolve")).toEqual({
      id: "Sekhema's Resolve Fire",
      name: "Safrin's Resolve",
      category: 'Sword',
      gearCategory: 'Sword',
      variants: [{ id: 'Greatsword', icon: 'Art/2DItems/Weapons/greatsword.dds', showIfEmpty: { standard: false, league: false } }],
    });
  });

  it('maps a unique with its name, icon and stash category', async () => {
    const items = await buildItems(fakeSource());

    expect(items["Oro's Sacrifice"]).toEqual({
      rarity: 'unique',
      name: "Oro's Sacrifice",
      itemId: null,
      hash: 2000,
      uniqueOnly: false,
      icon: 'Art/2DItems/Weapons/oro.dds',
      itemClass: null,
      classLabel: null,
      category: 'Sword',
      gearCategory: 'Sword',
      twoHanded: true,
      req: { str: 0, dex: 0, int: 0 },
      armour: null, // uniques carry no base link, so no defensive stats
      weapon: null, // ... no weapon stats either
      spirit: 0,
      flask: null,
      grantedSkills: [],
      dropLevel: 0,
      // Joined via the `_a`-stripped ItemVisualIdentity id, split into lines.
      flavourText: ['A blade of fire.', 'Forged in endless war.'],
      // Uniques carry no base link, so neither a mod domain nor tags.
      modDomain: null,
      modDomainId: null,
      tags: [],
      // Nor a template: no sockets, slot, rarities, quality or size.
      maxSockets: null,
      socketCap: null,
      socketsAs: null,
      jewelSockets: null,
      inventoryType: null,
      rarities: null,
      maxQuality: null,
      qualityCap: null,
      classFlags: null,
      canBeCorrupted: null,
      canBeTwiceCorrupted: null,
      canBeFractured: null,
      unmodifiable: null,
      limit: 3,
      origin: { id: 'Ezomyte', format: 'Ezomyte {0}' },
      width: null,
      height: null,
      implicits: [],
      // Shown in both, its one variant the icon above.
      showIfEmpty: { standard: true, league: true },
      variants: [{ id: 'UniqueSwordOro_a', icon: 'Art/2DItems/Weapons/oro.dds', showIfEmpty: { standard: true, league: true } }],
      baseVariants: null,
    });
  });

  it("gives a unique every variant's art and stash flags in the table's order, and its first variant's flags", async () => {
    const items = await buildItems(fakeSource());

    // Behemoth's second row: another art, hidden in both; a third without art, hidden in Standard only.
    expect(items.Behemoth?.icon).toBe('Art/2DItems/Weapons/behemoth.dds');
    expect(items.Behemoth?.showIfEmpty).toEqual({ standard: true, league: true });
    expect(items.Behemoth?.variants).toEqual([
      { id: 'UniqueSwordBehemoth', icon: 'Art/2DItems/Weapons/behemoth.dds', showIfEmpty: { standard: true, league: true } },
      { id: 'GreatswordAlt', icon: 'Art/2DItems/Weapons/greatsword_alt.dds', showIfEmpty: { standard: false, league: false } },
      { id: null, icon: null, showIfEmpty: { standard: false, league: true } },
    ]);
    // A row without flags reads as not shown.
    expect(items['Sanguine Vial']?.showIfEmpty).toEqual({ standard: false, league: false });
    // A base has neither.
    expect(items.Rapier).toMatchObject({ showIfEmpty: null, variants: null });
  });

  it("gives a base the flavour text its row names, null without one, and a unique its own", async () => {
    const items = await buildItems(fakeSource());

    expect(items.Rapier?.flavourText).toEqual(['A base has its own.', '- A Smith']);
    expect(Object.values(items).filter((item) => item.rarity !== 'unique' && item.flavourText !== null)).toHaveLength(1);
    expect(items.Behemoth?.flavourText).toEqual(['Heavy is the blade.']);
  });

  it('derives two-handedness of a unique from its weapon category', async () => {
    const items = await buildItems(fakeSource());

    expect(items.Behemoth).toMatchObject({ category: 'SwordTwoHand', twoHanded: true });
    // Gear of the slot a two-handed base takes too.
    expect(items.Behemoth?.gearCategory).toBe('Sword');
  });

  it.each([
    ['Sword', 'twohandswords', true],
    ['Axe', 'TwoHandAxes', true],
    ['Mace', 'TwoHandMaces', true],
    ['Mace', 'OneHandMaces', false],
    ['Mace', 'TwoHandAxes', false],
    ['Sword', 'TwoHandSwordsAlt', false],
    ['Sword', undefined, false],
    ['Wand', 'TwoHandSwords', false],
  ] as const)('reads handedness for %s with model folder %s', async (category, folder, twoHanded) => {
    const tables: Record<string, TableRow[]> = withIds({
      Words: [{ Text: 'Unique Weapon', Text2: 'Unique Weapon' }],
      UniqueStashTypes: [{ Id: category }],
      ItemVisualIdentity: [folder === undefined ? {} : { AOFile: `Metadata/Items/Weapons/${folder}/uniques/WeaponDrop.ao` }],
      UniqueStashLayout: [{ WordsKey: 0, UniqueStashTypesKey: 0, ItemVisualIdentityKey: 0 }],
    });
    const items = await buildItems({ table: (name: string) => Promise.resolve(tables[name] ?? []), file: templateFile });

    expect(items['Unique Weapon']).toMatchObject({ category, gearCategory: category, twoHanded });
  });

  it('counts talismans, trap tools and fishing rods as two-handed, bases and uniques alike', async () => {
    const classes = ['Talisman', 'TrapTool', 'FishingRod'];
    const firstClass = TABLES.ItemClasses!.length;
    const tables: Record<string, TableRow[]> = withIds({
      ...TABLES,
      ItemClasses: [...TABLES.ItemClasses!, ...classes.map((Id) => ({ Id }))],
      WieldableClasses: [...TABLES.WieldableClasses!, ...classes.map((_, i) => ({ ItemClass: firstClass + i, TwoWeaponSlots: true }))],
      BaseItemTypes: [
        ...TABLES.BaseItemTypes!,
        ...classes.map((Id, i) => ({ Name: `Some ${Id}`, ItemClass: firstClass + i, ItemVisualIdentity: 0, Tags: [] })),
      ],
      // Ids as UniqueStashTypes spells them (`Trap`, not the item class `TrapTool`).
      UniqueStashTypes: [...TABLES.UniqueStashTypes!, { Id: 'Talisman' }, { Id: 'Trap' }],
      UniqueStashLayout: [
        ...TABLES.UniqueStashLayout!,
        { WordsKey: TABLES.Words!.length, ItemVisualIdentityKey: 4, UniqueStashTypesKey: TABLES.UniqueStashTypes!.length },
        { WordsKey: TABLES.Words!.length + 1, ItemVisualIdentityKey: 4, UniqueStashTypesKey: TABLES.UniqueStashTypes!.length + 1 },
      ],
      Words: [...TABLES.Words!, { Text: 'Unique Talisman', Text2: 'Unique Talisman' }, { Text: 'Unique Trap', Text2: 'Unique Trap' }],
    });
    const items = await buildItems({ table: (name: string) => Promise.resolve(tables[name] ?? []), file: templateFile });

    for (const id of classes) {
      expect(items[`Some ${id}`]).toMatchObject({ itemClass: id, twoHanded: true });
    }

    expect(items['Unique Talisman']).toMatchObject({ category: 'Talisman', twoHanded: true });
    expect(items['Unique Trap']).toMatchObject({ category: 'Trap', twoHanded: true });
  });

  it('refines a unique flask category to Life/Mana from its AOFile, else keeps Flask', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Sanguine Vial']?.category).toBe('Life Flask'); // FlaskLife7Drop.ao
    expect(items['Azure Vial']?.category).toBe('Mana Flask'); //    FlaskMana9Drop.ao
    expect(items['Mystery Vial']?.category).toBe('Flask'); //       no AOFile -> unrefined
    // Gear, whether split or not.
    expect([items['Sanguine Vial'], items['Azure Vial'], items['Mystery Vial']].map((item) => item?.gearCategory)).toEqual(['Life Flask', 'Mana Flask', 'Flask']);
    expect(items['Diamond Vial']?.category).toBe('Flask'); //       AOFile neither Life nor Mana
  });

  it('keeps a unique and a base or a gem of its name, each by its id', async () => {
    const items = await buildItems(fakeSource());

    expect(items.Greatsword).toMatchObject({ rarity: 'unique', itemClass: null, category: 'SwordTwoHand' });
    expect(items[GREATSWORD]).toMatchObject({ rarity: 'normal', itemClass: 'Two Hand Sword' });
    expect(items.Requiem).toMatchObject({ rarity: 'unique', itemClass: null, category: 'Sword' });
    expect(items['Metadata/Items/Gem/SkillGemCrossbowRequiem']).toMatchObject({ rarity: 'normal', itemClass: 'Active Skill Gem' });
  });

  it('skips placeholders marked other than [DNT]', async () => {
    const items = await buildItems(fakeSource());
    expect(items['[DNT-UNUSED] Axe Chop']).toBeUndefined();
  });

  it('skips [DNT] unique placeholders', async () => {
    const items = await buildItems(fakeSource());

    expect(items['Dev Unique [DNT]']).toBeUndefined();
  });
});

describe('buildItemIcons', () => {
  it('decodes distinct DDS icons to PNG paths and reports misses', async () => {
    const source = fakeSource({ 'Art/2DItems/Weapons/greatsword.dds': px(), 'Art/2DItems/Weapons/greatsword_alt.dds': px() });
    const data = await buildItems(source);
    const { icons, report } = await buildItemIcons(source, data);

    expect(Object.keys(icons)).toContain('Art/2DItems/Weapons/greatsword.png');
    // The art of a base and of a unique's other variant.
    expect(Object.keys(icons)).toContain('Art/2DItems/Weapons/greatsword_alt.png');
    expect(report.packed).toBe(2);
    expect(report.missing).toBe(16);
  });

  it("decodes the icon of each skill an item grants, as its tooltip draws it, once", async () => {
    const skill = { gem: 'G', name: 'Raise Shield', icon: 'Art/2DArt/SkillIcons/Block.dds', maxLevel: 20, source: 'implicit', offHandOnly: false } as const;
    const data = {
      'Crest Shield': { icon: null, grantedSkills: [skill] },
      'Other Shield': { icon: null, grantedSkills: [skill, { ...skill, icon: null }] },
    } as unknown as Parameters<typeof buildItemIcons>[1];
    const { icons, report } = await buildItemIcons(fakeSource({ 'Art/2DArt/SkillIcons/Block.dds': px() }), data);

    expect(Object.keys(icons).sort()).toEqual(['Art/2DArt/SkillIcons/Block.png']);
    expect(report.packed).toBe(1);
  });

  it('composites a flask sheet: fill (frame 2) over the glass-and-cap container (frame 0)', async () => {
    // A 3x2 "sheet" of three 1px-wide layer frames.
    const width = 3;
    const height = 2;
    const rgba = new Uint8Array(width * height * 4);
    const put = (x: number, y: number, r: number, g: number, b: number, a: number): void => {
      const i = (y * width + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    };
    put(0, 0, 200, 100, 0, 255); // container cap (top)
    put(0, 1, 0, 0, 0, 0); //       container body: empty
    put(2, 0, 0, 0, 0, 0); //       fill: no cap
    put(2, 1, 255, 0, 0, 255); //   fill body (red)

    const flaskPath = 'Art/2DItems/Flasks/Basetypes/FlaskLife01.dds';
    const source: GgpkSource & { dds(path: string): Promise<RgbaImage | null> } = {
      table: () => Promise.resolve([]),
      file: () => Promise.resolve(null),
      dds: () => Promise.resolve({ width, height, rgba }),
    };
    const data = { 'Lesser Life Flask': { icon: flaskPath, grantedSkills: [] } } as unknown as Parameters<typeof buildItemIcons>[1];

    const { icons } = await buildItemIcons(source, data);
    const decoded = decodePng(icons['Art/2DItems/Flasks/Basetypes/FlaskLife01.png']!);

    // One frame wide (round(3 / 3) = 1 column), full height.
    expect(decoded.width).toBe(1);
    expect(decoded.height).toBe(2);
    // Top row keeps the container's cap (frame 0), bottom row shows the fill (frame 2).
    expect([...decoded.rgba.slice(0, 4)]).toEqual([200, 100, 0, 255]);
    expect([...decoded.rgba.slice(4, 8)]).toEqual([255, 0, 0, 255]);
  });

  it('leaves a single-frame charm icon untouched', async () => {
    const charm = (): RgbaImage => ({ width: 4, height: 4, rgba: new Uint8Array(4 * 4 * 4).fill(200) });
    const source: GgpkSource & { dds(path: string): Promise<RgbaImage | null> } = {
      table: () => Promise.resolve([]),
      file: () => Promise.resolve(null),
      dds: () => Promise.resolve(charm()),
    };
    const data = { 'Ruby Charm': { icon: 'Art/2DItems/Charms/Basetypes/RubyCharm.dds', grantedSkills: [] } } as unknown as Parameters<typeof buildItemIcons>[1];

    const { icons } = await buildItemIcons(source, data);
    const decoded = decodePng(icons['Art/2DItems/Charms/Basetypes/RubyCharm.png']!);

    expect(decoded.width).toBe(4); // charms are single-frame, no compositing
    expect(decoded.height).toBe(4);
  });
});

describe('buildQualityTypes', () => {
  it('names each kind of quality, its Catalyst, the classes that take it and the tags of the mods it raises', async () => {
    const tables: Record<string, TableRow[]> = {
      AlternateQualityTypes: [{ Id: 'JewelleryQualityMana', Description: 'Quality (Mana Modifiers)', Item: 1, ItemClass: [1, 0], ModEffectStat: 1 }],
      ModEffectStats: [{ Tags: [0], ApplyToImplicit: false, ApplyToExplicit: true }, { Tags: [1], ApplyToImplicit: true, ApplyToExplicit: true }],
      BaseItemTypes: [{ Id: 'Currency/QualityLife' }, { Id: 'Currency/QualityMana' }],
      ItemClasses: [{ Id: 'Amulet' }, { Id: 'Ring' }],
      Tags: [{ Id: 'life' }, { Id: 'mana' }],
    };

    expect(await buildQualityTypes({ table: (name) => Promise.resolve(tables[name]!), file: () => Promise.resolve(null) })).toEqual({
      JewelleryQualityMana: { name: 'Quality (Mana Modifiers)', catalyst: 'Currency/QualityMana', itemClasses: ['Ring', 'Amulet'], tags: ['mana'], implicits: true, explicits: true },
    });
  });
});

describe('extractItems', () => {
  it('returns data and icons in one pass', async () => {
    const source = fakeSource({ 'Art/2DItems/Weapons/greatsword.dds': px() });
    const bundle = await extractItems({
      ...source,
      // The kinds of quality have a test of their own.
      table: (name) => (name === 'AlternateQualityTypes' ? Promise.resolve([]) : source.table(name)),
      resolveSprite: () => Promise.resolve(null),
      uiSprite: () => Promise.resolve(null),
    });

    expect(Object.keys(bundle.data)).toContain(GREATSWORD);
    expect(bundle.icons.report.packed).toBe(1);
    expect(bundle.qualityTypes).toEqual({});
  });
});
