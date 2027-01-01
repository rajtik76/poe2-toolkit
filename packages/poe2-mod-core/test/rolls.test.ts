/** canRoll and gameTier on small hand-made mods. */

import { describe, expect, it } from 'vitest';

import { addableMods, boneFits, canBloodforge, canCorrupt, isBloodforged, canDesecrate, canRoll, enchantmentKind, isDesecrated, isVaalUnique, checkModSources, essenceSources, fitsItemLevel, liquidEmotionSources, gameTier, genesisTreeSources, goesOn, modLadders, rollMods, rollValues, rollWeight, sourceFits, countedMod, stonefistSources, spawnLevel, spawnWeight } from '../src/rolls';
import type { AffixMod, Bone, ModSource, RollableMod, RollMod } from '../src/rolls';

const mod = (level: number, tier: number | null, over: Partial<RollMod> = {}): RollMod => ({
  domain: 'Item',
  generationType: 'Prefix',
  group: 'IncreasedMana',
  level,
  tier,
  spawnWeights: [{ tag: 'wand', weight: 1000 }, { tag: 'default', weight: 0 }],
  ...over,
});

/** Fists of Stone, by id: what a Martial Artist's gloves turn into. */
const FISTS = 'Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancy';

const WAND = { modDomain: 'Item', tags: ['wand', 'default'] };
const RING = { modDomain: 'Item', tags: ['ring', 'default'] };

const MODS: Record<string, RollMod> = {
  Mana1: mod(1, 1),
  Mana2: mod(10, 2),
  Mana3: mod(20, 3),
  // Rolls on a ring only: not counted on a wand.
  ManaRing: mod(30, 4, { spawnWeights: [{ tag: 'ring', weight: 1000 }, { tag: 'default', weight: 0 }] }),
  // Another domain, another generation type: other ladders.
  ManaFlask: mod(40, 5, { domain: 'Flask' }),
  ManaSuffix: mod(50, 6, { generationType: 'Suffix' }),
  // The same level as Mana3, above it by the id's ladder.
  Mana3b: mod(20, 7),
  NoTier: mod(20, null),
  Ungrouped: mod(1, null, { group: null }),
  // No item rolls it.
  Never: mod(5, 8, { spawnWeights: [{ tag: 'default', weight: 0 }] }),
};

describe('canRoll', () => {
  it("rolls in the item's domain where the first weight whose tag the item has is above 0", () => {
    expect(canRoll(WAND, MODS.Mana1!)).toBe(true);
    expect(canRoll(RING, MODS.Mana1!)).toBe(false);
    expect(canRoll(WAND, MODS.ManaFlask!)).toBe(false);
    expect(canRoll({ modDomain: 'Item', tags: [] }, mod(1, 1, { spawnWeights: [{ tag: 'wand', weight: 5 }] }))).toBe(false);
    expect(canRoll({ modDomain: 'Item', tags: [] }, mod(1, 1, { spawnWeights: [{ tag: 'default', weight: 5 }] }))).toBe(true);
  });

  it("matches the domain's number where both have one: a waystone's domain has no name", () => {
    const waystone = { modDomain: null, modDomainId: 6, tags: ['map', 'default'] };
    const mapMod = mod(1, 1, { domain: '6', domainId: 6, spawnWeights: [{ tag: 'map', weight: 1 }] });

    expect(canRoll(waystone, mapMod)).toBe(true);
    // A relic's domain, 8: another number.
    expect(canRoll({ ...waystone, modDomainId: 8 }, mapMod)).toBe(false);
    // The number decides over a name.
    expect(canRoll({ modDomain: 'Item', modDomainId: 1, tags: ['wand'] }, mod(1, 1, { domainId: 2 }))).toBe(false);
    // Without the item's or the mod's number, by name: a null name matches nothing.
    expect(canRoll({ modDomain: null, tags: ['map'] }, mapMod)).toBe(false);
    expect(canRoll({ ...WAND, modDomainId: 1 }, mod(1, 1, { domainId: null }))).toBe(true);
  });
});

describe('enchantmentKind', () => {
  it("names a corruption's mod, its upgraded version, Headhunter's own and an instilled notable, and no other", () => {
    const kind = (id: string, generationType: string, stat = 'base_spirit') => enchantmentKind(id, { generationType, rolls: [{ stat }] });

    expect(kind('CorruptionIncreasedSpirit1', 'Corrupted')).toBe('corruption');
    expect(kind('CorruptionUpgradeIncreasedSpirit1', 'Unique')).toBe('corruption');
    expect(kind('HeadhunterCorruptionRandomShrineMod', 'Unique')).toBe('corruption');
    expect(kind('SpecialCorruptionWarcrySpeed1', 'Unique')).toBe('corruption');
    expect([kind('GrantedPassive', 'Unique', 'mod_granted_passive_hash'), kind('GrantedPassive4', 'Unique', 'mod_granted_passive_hash_4')]).toEqual(['instilled', 'instilled']);
    // An essence's prefix has a stat of its own.
    expect(kind('EssenceGrantedPassive', 'Prefix', 'mod_granted_passive_hash_essence')).toBeNull();
    expect(kind('Spirit1', 'Prefix')).toBeNull();
  });
});

describe('canCorrupt', () => {
  const weights = (...tags: [string, number][]) => mod(1, 1, { generationType: 'Unique', spawnWeights: tags.map(([tag, weight]) => ({ tag, weight })) });
  const jewel = { ...RING, modDomain: 'Atlas', modDomainId: 11, itemClass: 'Jewel', tags: ['default', 'jewel'] };

  it('goes by the weights where the mod has any above 0', () => {
    expect(canCorrupt(RING, 'CorruptionA', weights(['ring', 1], ['default', 0]))).toBe(true);
    expect(canCorrupt(RING, 'CorruptionA', weights(['boots', 1], ['default', 0]))).toBe(false);
  });

  it('goes by the tags named where none is, on any item of its domain with none named', () => {
    expect(canCorrupt(RING, 'CorruptionUpgradeA', weights(['ring', 0], ['default', 0]))).toBe(true);
    expect(canCorrupt(RING, 'CorruptionUpgradeA', weights(['boots', 0], ['default', 0]))).toBe(false);
    expect([canCorrupt(RING, 'CorruptionUpgradeA', weights()), canCorrupt(jewel, 'CorruptionUpgradeA', weights())]).toEqual([true, false]);
  });

  it("puts a jewel's upgraded one on a jewel alone, though the data has it in the gear's domain", () => {
    const upgraded = weights(['default', 1]);

    expect([canCorrupt(jewel, 'CorruptionUpgradeJewelColdResist1', upgraded), canCorrupt(RING, 'CorruptionUpgradeJewelColdResist1', upgraded)]).toEqual([true, false]);
  });
});

describe('canBloodforge', () => {
  const blood = (tag: string, over: Partial<RollMod> = {}): RollMod =>
    mod(65, 1, { domain: 'Sentinel', domainId: 30, generationType: 'Suffix', spawnWeights: [{ tag, weight: 1 }, { tag: 'default', weight: 0 }], ...over });

  it("puts a Bloodforged mod where its spawn weights let it, whatever the item's domain, never rolled", () => {
    const item = { ...RING, modDomainId: 1 };

    expect([canBloodforge(item, blood('ring')), canBloodforge(item, blood('boots')), canBloodforge(item, mod(65, 1, { spawnWeights: [{ tag: 'ring', weight: 1 }] }))]).toEqual([true, false, false]);
    expect([goesOn(item, 'Blood', blood('ring')), canRoll(item, blood('ring')), rollWeight(item, blood('ring'), 80)]).toEqual([true, false, 0]);
    // By the number where the mod has it, else by name.
    expect([isBloodforged({ domain: 'Renamed', domainId: 30 }), isBloodforged({ domain: 'Sentinel', domainId: 1 }), isBloodforged({ domain: 'Sentinel' })]).toEqual([true, false, true]);
  });

  it('is offered in a suffix left, one on an item, from its level', () => {
    const affixes = { Chill: { ...blood('ring'), families: ['Chill'] }, Freeze: { ...blood('ring'), families: ['Freeze'] } };
    const offered = (current: string[], options: { rarity: 'magic' | 'rare'; itemLevel?: number }) => addableMods(RING, affixes, current, options);

    expect(offered([], { rarity: 'rare', itemLevel: 65 })).toEqual(['Chill', 'Freeze']);
    expect(offered([], { rarity: 'rare', itemLevel: 64 })).toEqual([]);
    expect(offered(['Chill'], { rarity: 'rare' })).toEqual([]);
    expect(offered([], { rarity: 'magic' })).toEqual(['Chill', 'Freeze']);
  });
});

describe('canDesecrate', () => {
  const desecrated = mod(65, 1, { domain: 'Unveiled', spawnWeights: [{ tag: 'ring', weight: 1 }, { tag: 'default', weight: 0 }] });

  it('offers no desecrated mod beside a usual one a desecration revealed', () => {
    const ring = { ...desecrated, domain: 'Item' };
    const mods = { Usual: { ...ring, families: ['Usual'] }, Other: { ...ring, families: ['Other'] }, Desecrated: { ...desecrated, families: ['Desecrated'] } };
    const offered = (options: { desecrated?: boolean }) => addableMods(RING, mods, ['Usual'], { rarity: 'rare', ...options });

    expect(offered({})).toEqual(['Other', 'Desecrated']);
    expect(offered({ desecrated: true })).toEqual(['Other']);
  });

  it('puts a desecrated mod on an item that takes mods, where its spawn weights let it, never rolled', () => {
    expect(canDesecrate(RING, desecrated)).toBe(true);
    expect(canRoll(RING, desecrated)).toBe(false);
    expect(goesOn(RING, 'Desecrated', desecrated)).toBe(true);
    // Its tags keep it to its items.
    expect(canDesecrate(WAND, desecrated)).toBe(false);
    // On a rare item only, where the rarity is given.
    expect(canDesecrate(RING, desecrated, 'rare')).toBe(true);
    expect(canDesecrate(RING, desecrated, 'magic')).toBe(false);
    expect(goesOn(RING, 'Desecrated', desecrated, [], 'magic')).toBe(false);
    // Whatever the item's domain (a waystone has none of a name); not a mod of another domain.
    expect(canDesecrate({ tags: ['ring'] }, desecrated)).toBe(true);
    expect(canDesecrate(WAND, MODS.Mana1!)).toBe(false);
  });
});

describe('bones', () => {
  const bone = (over: Partial<Bone> = {}): Bone => ({ id: 'Bone', name: 'Bone', itemClasses: ['Ring'], maxItemLevel: null, minModLevel: null, tag: null, ...over });
  const ring = { ...RING, itemClass: 'Ring' };
  const dark = (level: number, spawnWeights: RollMod['spawnWeights'], over: Partial<AffixMod> = {}): AffixMod => ({ ...mod(level, 1, { domain: 'Unveiled', spawnWeights }), families: [], ...over });
  const MODS = {
    Abyss: dark(65, [{ tag: 'ring', weight: 1 }], { spawnLevel: 1 }),
    Low: dark(1, [{ tag: 'ring', weight: 1 }]),
    Breach: dark(1, [{ tag: 'amulet', weight: 0 }, { tag: 'breach_desecration', weight: 1 }]),
  };
  const offered = (itemLevel: number | undefined, bones?: Bone[], item: typeof ring = ring) =>
    addableMods(item, MODS, [], { rarity: 'rare', ...(itemLevel !== undefined && { itemLevel }), ...(bones !== undefined && { bones }) });

  it('fit an item of their classes within their item level', () => {
    expect([boneFits(ring, bone()), boneFits({ itemClass: 'Wand' }, bone()), boneFits({ itemClass: null }, bone()), boneFits({}, bone())]).toEqual([true, false, false, false]);
    expect([64, 65, undefined].map((level) => boneFits(ring, bone({ maxItemLevel: 64 }), level))).toEqual([true, false, true]);
  });

  it('put a desecrated mod on where the bone allows, its tag given to the item', () => {
    const altered = bone({ tag: 'breach_desecration' });

    expect([canDesecrate(ring, MODS.Breach), canDesecrate(ring, MODS.Breach, 'rare', bone()), canDesecrate(ring, MODS.Breach, 'rare', altered)]).toEqual([false, false, true]);
    // Its first matching weight still decides: an amulet's is 0.
    expect(canDesecrate({ tags: ['amulet'], itemClass: 'Ring' }, MODS.Breach, 'rare', altered)).toBe(false);
    expect(canDesecrate({ ...ring, itemClass: 'Wand' }, MODS.Breach, 'rare', altered)).toBe(false);
    expect(canDesecrate(ring, MODS.Breach, 'magic', altered)).toBe(false);
    // An Ancient bone's lowest mod level, against the mod's level.
    expect([MODS.Low, MODS.Abyss].map((each) => canDesecrate(ring, each, 'rare', bone({ minModLevel: 40 })))).toEqual([false, true]);
    expect(goesOn(ring, 'Breach', MODS.Breach, [], 'rare', [bone(), altered])).toBe(true);
    expect(goesOn(ring, 'Breach', MODS.Breach, [], 'rare', [bone()])).toBe(false);
  });

  it('say which desecrated mods are offered, those that fit the item and its level', () => {
    expect(offered(70)).toEqual(['Abyss', 'Low']);
    expect(offered(70, [bone(), bone({ tag: 'breach_desecration' })])).toEqual(['Abyss', 'Low', 'Breach']);
    expect(offered(70, [])).toEqual([]);
    expect([64, 65, undefined].map((level) => offered(level, [bone({ maxItemLevel: 64 })]).length)).toEqual([2, 0, 2]);
    expect(offered(70, [bone()], { ...ring, itemClass: 'Amulet' })).toEqual([]);
  });
});

describe('spawnLevel', () => {
  it("is the mod's own where it has one, else its level, and keeps it off an item of a lower one", () => {
    const early = { ...mod(65, 1, { spawnLevel: 1 }), families: ['Early'] };
    const late = { ...mod(1, 1, { spawnLevel: 30 }), families: ['Late'] };

    expect([early, late, mod(20, 1)].map(spawnLevel)).toEqual([1, 30, 20]);
    expect([1, 29, 30].map((itemLevel) => addableMods(WAND, { early, late }, [], { rarity: 'rare', itemLevel }))).toEqual([['early'], ['early'], ['early', 'late']]);
  });
});

describe('gameTier', () => {
  it('counts from the highest level among the mods of its ladder that roll on the item', () => {
    expect(gameTier(WAND, MODS, 'Mana3b')).toBe(1);
    expect(gameTier(WAND, MODS, 'Mana3')).toBe(2);
    // A mod without a ladder tier ties below one of the same level.
    expect(gameTier(WAND, MODS, 'NoTier')).toBe(3);
    expect(gameTier(WAND, MODS, 'Mana1')).toBe(5);
    expect(gameTier(RING, MODS, 'ManaRing')).toBe(1);
  });

  it("does not ask the item's domain: a desecrated mod is T1 of its own ladder", () => {
    const mods = { ...MODS, Desecrated: mod(65, 1, { domain: 'Unveiled', generationType: 'Suffix', group: 'Marked', spawnWeights: [{ tag: 'wand', weight: 1 }] }) };

    expect(canRoll(WAND, mods.Desecrated)).toBe(false);
    expect(gameTier(WAND, mods, 'Desecrated')).toBe(1);
    // Its spawn weights still have to let it onto the item.
    expect(gameTier(RING, mods, 'Desecrated')).toBeNull();
  });

  it("counts a desecrated mod with the tag a bone of the item's class gives it", () => {
    const breach = (level: number) => mod(level, level, { domain: 'Unveiled', group: 'Breach', spawnWeights: [{ tag: 'breach_desecration', weight: 1 }] });
    const mods = { ...MODS, Low: breach(1), High: breach(2), Natural: { ...breach(1), domain: 'Item' } };
    const bones = [{ itemClasses: ['Belt'], tag: null }, { itemClasses: ['Ring'], tag: 'breach_desecration' }];
    const ring = { ...RING, itemClass: 'Ring' };

    expect([gameTier(ring, mods, 'Low'), gameTier(ring, mods, 'Low', bones), gameTier(ring, mods, 'High', bones)]).toEqual([null, 2, 1]);
    // Another class, none known, and a mod no bone puts on.
    expect([gameTier({ ...ring, itemClass: 'Belt' }, mods, 'Low', bones), gameTier(RING, mods, 'Low', bones), gameTier(ring, mods, 'Natural', bones)]).toEqual([null, null, null]);
  });

  it("counts a mod an essence puts on the item's class, whose spawn weights are 0, and keeps it in the ladders", () => {
    const essence = (level: number) => mod(level, 1, { group: 'Skills', spawnWeights: [{ tag: 'default', weight: 0 }], essenceItemClasses: ['Wand'] });
    const mods = { ...MODS, Essence: essence(72), Low: essence(1), Rolls: mod(40, 2, { group: 'Skills' }) };
    const wand = { ...WAND, itemClass: 'Wand' };

    // Among those that roll there: T1 above them all, below the one of a higher level.
    expect([gameTier(wand, mods, 'Essence'), gameTier(wand, mods, 'Low')]).toEqual([1, 2]);
    expect([gameTier(wand, modLadders(mods), 'Essence'), gameTier(wand, modLadders(mods), 'Low')]).toEqual([1, 2]);
    // Not on another class, nor on an item of none.
    expect([gameTier({ ...wand, itemClass: 'Ring' }, mods, 'Essence'), gameTier(WAND, mods, 'Essence')]).toEqual([null, null]);
  });

  it('has none for a mod it cannot place', () => {
    expect(gameTier(WAND, MODS, 'Ungrouped')).toBeNull();
    expect(gameTier(WAND, MODS, 'ManaRing')).toBeNull();
    expect(gameTier(WAND, MODS, 'Nope')).toBeNull();
    expect(gameTier(WAND, MODS, 'constructor')).toBeNull();
  });

  it('keeps the ladders of each mod data apart', () => {
    const other = { Mana1: mod(1, 1) };

    expect(gameTier(WAND, MODS, 'Mana1')).toBe(5);
    expect(gameTier(WAND, other, 'Mana1')).toBe(1);
  });
});

describe('modLadders', () => {
  it('keeps the mods some item can roll, with only what a tier reads, and the same tiers', () => {
    const full = { ...MODS, Mana2: { ...MODS.Mana2!, stats: ['+(15-24) to maximum Mana'] } as RollMod };
    const ladders = modLadders(full);

    expect(Object.keys(ladders)).not.toContain('Ungrouped');
    expect(Object.keys(ladders)).not.toContain('Never');
    expect(ladders.Mana2).toEqual(mod(10, 2));

    for (const id of Object.keys(ladders)) {
      expect(gameTier(WAND, ladders, id)).toBe(gameTier(WAND, full, id));
    }
  });
});

describe('spawnWeight', () => {
  it("gives the weight of the first spawn weight whose tag the item has, 0 when none does", () => {
    const weighted = mod(1, 1, { spawnWeights: [{ tag: 'ring', weight: 500 }, { tag: 'wand', weight: 800 }, { tag: 'default', weight: 100 }] });

    expect(spawnWeight(WAND, weighted)).toBe(800);
    expect(spawnWeight(RING, weighted)).toBe(500);
    expect(spawnWeight({ tags: [] }, weighted)).toBe(100);
    expect(spawnWeight({ tags: [] }, mod(1, 1, { spawnWeights: [{ tag: 'wand', weight: 5 }] }))).toBe(0);
  });
});

describe('addableMods', () => {
  const affix = (generationType: string, families: string[], level = 1, over: Partial<AffixMod> = {}): AffixMod => ({
    ...mod(level, 1, { generationType, spawnWeights: [{ tag: 'default', weight: 100 }] }),
    families,
    ...over,
  });
  const AFFIXES: Record<string, AffixMod> = {
    Life: affix('Prefix', ['Life']),
    LifeHybrid: affix('Prefix', ['Life', 'Armour']),
    Armour: affix('Prefix', ['Armour']),
    Mana: affix('Prefix', ['Mana']),
    Fire: affix('Suffix', ['FireResistance']),
    Cold: affix('Suffix', ['ColdResistance']),
    Lightning: affix('Suffix', ['LightningResistance']),
    Chaos: affix('Suffix', ['ChaosResistance']),
    High: affix('Suffix', ['High'], 80),
    Implicit: affix('Unique', ['Implicit']),
    Monster: affix('Prefix', ['Monster'], 1, { domain: 'Monster' }),
    NoSpawn: affix('Prefix', ['NoSpawn'], 1, { spawnWeights: [{ tag: 'default', weight: 0 }] }),
  };

  it('offers the prefixes and suffixes that roll on the item, by level, none on a normal one', () => {
    expect(addableMods(WAND, AFFIXES, [], { rarity: 'rare', itemLevel: 50 })).toEqual(['Life', 'LifeHybrid', 'Armour', 'Mana', 'Fire', 'Cold', 'Lightning', 'Chaos']);
    expect(addableMods(WAND, AFFIXES, [], { rarity: 'rare' })).toContain('High');
    expect(addableMods(WAND, AFFIXES, [], { rarity: 'normal' })).toEqual([]);
  });

  it('keeps a family to one mod and each kind to its slots', () => {
    // A magic item with a prefix: no prefix left, and its family is taken.
    expect(addableMods(WAND, AFFIXES, ['Life'], { rarity: 'magic', itemLevel: 50 })).toEqual(['Fire', 'Cold', 'Lightning', 'Chaos']);
    // A rare item: the hybrid shares a family with each, so it and both go.
    expect(addableMods(WAND, AFFIXES, ['Life'], { rarity: 'rare', itemLevel: 50 })).toEqual(['Armour', 'Mana', 'Fire', 'Cold', 'Lightning', 'Chaos']);
    expect(addableMods(WAND, AFFIXES, ['Life', 'Armour', 'Mana', 'Fire', 'Cold', 'Lightning'], { rarity: 'rare', itemLevel: 50 })).toEqual([]);
    // A mod of no family is not offered twice.
    const loose = { ...AFFIXES, Loose: affix('Prefix', []) };

    expect(addableMods(WAND, loose, ['Loose'], { rarity: 'rare', itemLevel: 50 })).not.toContain('Loose');
    // Limits of its own, and an id the data lacks takes nothing.
    expect(addableMods(WAND, AFFIXES, ['Gone', 'Fire'], { rarity: 'rare', itemLevel: 50, limits: { prefixes: 0, suffixes: 2 } })).toEqual(['Cold', 'Lightning', 'Chaos']);
    // A total closes both kinds once reached, a slot of each left or not.
    const total = { rarity: 'rare' as const, itemLevel: 50, limits: { prefixes: 4, suffixes: 4, total: 2 } };

    expect(addableMods(WAND, AFFIXES, ['Life'], total)).toEqual(['Armour', 'Mana', 'Fire', 'Cold', 'Lightning', 'Chaos']);
    expect(addableMods(WAND, AFFIXES, ['Life', 'Fire'], total)).toEqual([]);
  });
});

describe('mod sources', () => {
  const GLOVES = { modDomain: 'Item', tags: ['gloves', 'runeforged', 'default'], itemClass: 'Gloves' };
  const PLAIN_GLOVES = { ...GLOVES, tags: ['gloves', 'default'] };
  const wraps: ModSource = { mod: 'SourcedLife', itemClasses: ['Gloves'], tags: ['runeforged'], source: 'Path of Building' };
  const belt: ModSource = { mod: 'BeltRecovery', itemClasses: ['Belt'], source: 'trade listing' };
  const zero = (generationType = 'Prefix', over: Partial<AffixMod> = {}): AffixMod => ({
    ...mod(1, 1, { generationType, spawnWeights: [{ tag: 'default', weight: 0 }] }),
    families: [],
    ...over,
  });
  const MODS: Record<string, AffixMod> = { SourcedLife: zero(), BeltRecovery: zero('Suffix'), Elsewhere: zero('Prefix', { domain: 'Monster' }) };

  it("fits an item of one of its classes, with one of its tags where it names any", () => {
    expect([sourceFits(GLOVES, wraps), sourceFits(PLAIN_GLOVES, wraps), sourceFits({ ...GLOVES, itemClass: 'Boots' }, wraps)]).toEqual([true, false, false]);
    expect([sourceFits({ ...WAND, itemClass: 'Belt' }, belt), sourceFits(WAND, belt), sourceFits({ ...WAND, itemClass: null }, belt)]).toEqual([true, false, false]);
  });

  it('puts a mod of the item\'s domain on it where a source of it fits, beside the ones that roll there', () => {
    expect(goesOn(GLOVES, 'SourcedLife', MODS.SourcedLife!, [wraps])).toBe(true);
    expect(goesOn(GLOVES, 'SourcedLife', MODS.SourcedLife!)).toBe(false);
    // A source of another mod, and a mod of another domain.
    expect(goesOn(GLOVES, 'BeltRecovery', MODS.BeltRecovery!, [wraps])).toBe(false);
    expect(goesOn(GLOVES, 'Elsewhere', MODS.Elsewhere!, [{ ...wraps, mod: 'Elsewhere' }])).toBe(false);
    // One that rolls there needs no source.
    expect(goesOn(WAND, 'Mana1', mod(1, 1))).toBe(true);
    expect(addableMods(GLOVES, MODS, [], { rarity: 'rare', sources: [wraps, belt] })).toEqual(['SourcedLife']);
    expect(addableMods(PLAIN_GLOVES, MODS, [], { rarity: 'rare', sources: [wraps, belt] })).toEqual([]);
  });

  it('asks no item level of a mod a source puts on the item, and never rolls it above its level', () => {
    const high = { ...zero('Suffix', { level: 72, spawnWeights: [{ tag: 'gloves', weight: 5 }], families: ['High'] }), rolls: [{ min: 1, max: 1 }] };
    const source: ModSource = { mod: 'High', itemClasses: ['Gloves'], source: 'essence' };

    expect([fitsItemLevel(GLOVES, 'High', high, 32), fitsItemLevel(GLOVES, 'High', high, 32, [source]), fitsItemLevel(GLOVES, 'High', high, 72), fitsItemLevel(GLOVES, 'High', high)]).toEqual([false, true, true, true]);
    // A source of another class or another mod.
    expect(fitsItemLevel({ ...GLOVES, itemClass: 'Boots' }, 'High', high, 32, [source])).toBe(false);
    expect(fitsItemLevel(GLOVES, 'Other', high, 32, [source])).toBe(false);
    expect(addableMods(GLOVES, { High: high }, [], { rarity: 'rare', itemLevel: 32, sources: [source] })).toEqual(['High']);
    // It rolls on gloves of its level, not below, though the source offers it there.
    const roll = (itemLevel: number) => rollMods(GLOVES, { High: high }, [], { rarity: 'rare', itemLevel, sources: [source] }, () => 0).length;

    expect([roll(32), roll(72)]).toEqual([0, 1]);
    expect([rollWeight(GLOVES, high, 32), rollWeight(GLOVES, high, 72), rollWeight(GLOVES, high), rollWeight(PLAIN_GLOVES, MODS.SourcedLife!, 80)]).toEqual([0, 5, 5, 0]);
  });

  it('never rolls a mod only a source puts on the item: it has no weight there', () => {
    const rollable = { SourcedLife: { ...MODS.SourcedLife!, rolls: [{ min: 1, max: 2 }] } };

    expect(rollMods(GLOVES, rollable, [], { rarity: 'rare', sources: [wraps] }, () => 0)).toEqual([]);
  });

  it("gives an essence's mods as sources on the classes it goes on", () => {
    expect(essenceSources({ A: { essenceItemClasses: ['Gloves', 'Boots'] }, B: { essenceItemClasses: [] }, C: {} })).toEqual([
      { mod: 'A', itemClasses: ['Gloves', 'Boots'], source: 'essence' },
    ]);
  });

  it("gives a Liquid Emotion's mods as sources on the jewels it goes on, by the item's base", () => {
    const sources = liquidEmotionSources({ A: { liquidEmotionBases: ['Metadata/Items/Jewels/JewelStr', 'Metadata/Items/Jewels/JewelRadiusStr'] }, B: {} });
    const ruby = { itemClass: 'Jewel', tags: ['jewel'], base: 'Metadata/Items/Jewels/JewelStr' };

    expect(sources).toEqual([{ mod: 'A', itemClasses: ['Jewel'], bases: ['Metadata/Items/Jewels/JewelStr', 'Metadata/Items/Jewels/JewelRadiusStr'], source: 'liquid emotion' }]);
    expect([sourceFits(ruby, sources[0]!), sourceFits({ ...ruby, base: 'Emerald' }, sources[0]!)]).toEqual([true, false]);
    // An item that does not say its base.
    expect(sourceFits({ itemClass: 'Jewel', tags: ['jewel'] }, sources[0]!)).toBe(false);
  });

  it("gives the modifiers a Martial Artist's gloves turn into as sources on Fists of Stone, an affix's alone", () => {
    const from = (generationType: string, transformedFrom?: string | null) => ({ generationType, ...(transformedFrom !== undefined && { transformedFrom }) });
    const sources = stonefistSources({
      Life: from('Prefix'), Speed: from('Unique'), HandWrapsLife: from('Prefix', 'Life'),
      // A unique's, one of a unique that is an affix itself, one of no ordinary modifier, one the data does not have.
      HandWrapsSpeed: from('Unique', 'Speed'), HandWrapsVaal: from('Suffix', 'Speed'), HandWrapsOdd: from('Suffix', null), HandWrapsGone: from('Suffix', 'Gone'),
    });

    expect(sources).toEqual([{ mod: 'HandWrapsLife', itemClasses: ['Gloves'], bases: [FISTS, `${FISTS}Verisium`], source: 'way of the stonefist' }]);
    expect([FISTS, `${FISTS}Verisium`, 'Metadata/Items/Armours/Gloves/FourGlovesStr1Verisium'].map((base) => sourceFits({ itemClass: 'Gloves', tags: ['gloves'], base }, sources[0]!))).toEqual([true, true, false]);
  });

  it('counts a modifier of Fists of Stone as the ordinary one it was: its family, prefix or suffix', () => {
    const affix = (generationType: string, family: string, from?: string): AffixMod => ({ ...zero(generationType), families: [family], ...(from !== undefined && { transformedFrom: from }) });
    const mods = {
      Armour: affix('Prefix', 'Armour'), Evasion: affix('Prefix', 'Evasion'), Pierce: affix('Suffix', 'Pierce'),
      WrapArmour: affix('Prefix', 'More', 'Armour'), WrapEvasion: affix('Prefix', 'More', 'Evasion'), WrapPierce: affix('Prefix', 'Pierce', 'Pierce'), WrapGone: affix('Suffix', 'Gone', 'Gone'),
    };
    const fists = { ...PLAIN_GLOVES, base: FISTS };
    const sources = ['WrapArmour', 'WrapEvasion', 'WrapPierce', 'WrapGone'].map((id): ModSource => ({ mod: id, itemClasses: ['Gloves'], bases: [FISTS], source: 'way of the stonefist' }));

    expect(addableMods(fists, mods, ['WrapArmour'], { rarity: 'rare', sources })).toEqual(['WrapEvasion', 'WrapPierce', 'WrapGone']);
    // A magic pair's one suffix is taken by what is a prefix there.
    expect(addableMods(fists, mods, ['WrapPierce'], { rarity: 'magic', sources })).toEqual(['WrapArmour', 'WrapEvasion']);
    // One that was desecrated: one at a time, on a rare pair.
    const abyss = { ...mods, Abyss: { ...affix('Suffix', 'Abyss'), domain: 'Unveiled', domainId: 28 }, Lord: { ...affix('Suffix', 'Lord'), domain: 'Unveiled' }, WrapAbyss: affix('Suffix', 'Abyss', 'Abyss'), WrapLord: affix('Suffix', 'Lord', 'Lord') };
    const lords = ['WrapAbyss', 'WrapLord'].map((id): ModSource => ({ mod: id, itemClasses: ['Gloves'], source: 'way of the stonefist' }));

    expect(addableMods(fists, abyss, [], { rarity: 'rare', sources: lords })).toEqual(['WrapAbyss', 'WrapLord']);
    expect(addableMods(fists, abyss, ['WrapAbyss'], { rarity: 'rare', sources: lords })).toEqual([]);
    expect(addableMods(fists, abyss, [], { rarity: 'magic', sources: lords })).toEqual([]);
    expect(countedMod(mods, mods.WrapPierce)).toMatchObject({ generationType: 'Suffix', families: ['Pierce'] });
    expect(countedMod(mods, mods.WrapGone)).toBe(mods.WrapGone);
    expect(countedMod(mods, mods.Armour)).toBe(mods.Armour);
  });

  it("gives the Genesis Tree's affixes as sources on the class their weights name", () => {
    const named = (tag: string) => ({ spawnWeights: [{ tag: 'default', weight: 0 }, { tag, weight: 0 }] });
    const mods = { GenesisTreeBeltSplashCrafted: named('belt'), GenesisTreeBeltSplash: named('ring'), FireDamageCrafted: named('ring'), GenesisTreeOddCrafted: named('boots') };
    const sources = genesisTreeSources(mods);

    expect(sources).toEqual([
      { mod: 'GenesisTreeBeltSplashCrafted', itemClasses: ['Belt'], source: 'genesis tree' },
      { mod: 'GenesisTreeOddCrafted', itemClasses: [], source: 'genesis tree' },
    ]);
    expect(checkModSources({ GenesisTreeBeltSplashCrafted: { generationType: 'Suffix' }, GenesisTreeOddCrafted: { generationType: 'Suffix' } }, sources)).toEqual([
      { mod: 'GenesisTreeOddCrafted', problem: 'no-item-class', source: 'genesis tree' },
    ]);
  });

  it('reports a source of a mod the data lacks, of no affix, or of no item class', () => {
    const data = { ...MODS, Implicit: zero('Unique') };

    expect(
      checkModSources(data, [wraps, { ...belt, mod: 'Gone' }, { ...belt, mod: 'Implicit' }, { ...belt, mod: 'constructor' }, { ...wraps, itemClasses: [] }]),
    ).toEqual([
      { mod: 'Gone', problem: 'unknown-mod', source: 'trade listing' },
      { mod: 'Implicit', problem: 'not-affix', source: 'trade listing' },
      { mod: 'constructor', problem: 'unknown-mod', source: 'trade listing' },
      { mod: 'SourcedLife', problem: 'no-item-class', source: 'Path of Building' },
    ]);
  });
});

describe('rollMods', () => {
  const affix = (generationType: string, family: string, weight: number, rolls: [number, number][]): RollableMod => ({
    ...mod(1, 1, { generationType, spawnWeights: [{ tag: 'default', weight }] }),
    families: [family],
    rolls: rolls.map(([min, max]) => ({ min, max })),
  });
  const MODS: Record<string, RollableMod> = {
    Life: affix('Prefix', 'Life', 100, [[10, 19]]),
    Mana: affix('Prefix', 'Mana', 300, [[5, 9]]),
    Fire: affix('Suffix', 'Fire', 100, [[6, 10], [1, 1]]),
  };
  const ITEM = { modDomain: 'Item', tags: ['default'] };
  /** Random numbers that go through the values given, then repeat the last. */
  const sequence = (...values: number[]) => () => (values.length > 1 ? values.shift()! : values[0]!);

  it('fills the slots of the rarity, each mod by its weight among those that can still go on, each roll in its range', () => {
    // 0.3 of 500: Life (0-100), no, Mana (100-400); its roll 0.5 of 5-9: 7. Then the suffix: Fire, 6 + 0, and 1.
    expect(rollMods(ITEM, MODS, [], { rarity: 'magic' }, sequence(0.3, 0.5, 0, 0, 0))).toEqual([
      { id: 'Mana', values: [7] },
      { id: 'Fire', values: [6, 1] },
    ]);
  });

  it("keeps the mods it has, first, and rolls none on a normal item or one with no slot left", () => {
    const life = { id: 'Life', values: [12] };

    expect(rollMods(ITEM, MODS, [life], { rarity: 'magic' }, sequence(0))).toEqual([life, { id: 'Fire', values: [6, 1] }]);
    expect(rollMods(ITEM, MODS, [life], { rarity: 'normal' }, sequence(0))).toEqual([life]);
  });

  it('stops at the count of mods given, those it has among them', () => {
    const life = { id: 'Life', values: [12] };

    expect(rollMods(ITEM, MODS, [], { rarity: 'rare', count: 2 }, sequence(0))).toHaveLength(2);
    expect(rollMods(ITEM, MODS, [life], { rarity: 'rare', count: 1 }, sequence(0))).toEqual([life]);
    // No more than can go on.
    expect(rollMods(ITEM, MODS, [], { rarity: 'rare', count: 6 }, sequence(0))).toHaveLength(3);
  });

  it('never rolls a mod that goes on only by desecration', () => {
    const mods = { ...MODS, Desecrated: { ...affix('Prefix', 'Dark', 1000, [[1, 1]]), domain: 'Unveiled' } };

    expect(addableMods(ITEM, mods, [], { rarity: 'rare' })).toContain('Desecrated');
    // A magic item is desecrated by no bone.
    expect(addableMods(ITEM, mods, [], { rarity: 'magic' })).not.toContain('Desecrated');
    // One at a time: not on an item that has a desecrated mod already.
    const other = { ...mods, Other: { ...mods.Desecrated, families: ['Other'], generationType: 'Suffix' } };

    expect(addableMods(ITEM, other, ['Desecrated'], { rarity: 'rare' })).not.toContain('Other');
    expect(isDesecrated(mods.Desecrated)).toBe(true);
    expect(isDesecrated(MODS.Life!)).toBe(false);
    // By the number where the mod has it: 28, whatever its name.
    expect(isDesecrated({ domain: 'Renamed', domainId: 28 })).toBe(true);
    expect(isDesecrated({ domain: 'Unveiled', domainId: 1 })).toBe(false);
    // 0.99 of the 500 the rolling mods weigh: Fire, not the desecrated mod its 1000 would have made it.
    expect(rollMods(ITEM, mods, [], { rarity: 'rare', limits: { prefixes: 1, suffixes: 1 } }, sequence(0.99, 0, 0, 0)).map(({ id }) => id)).toEqual(['Fire', 'Life']);
  });

  it('takes the last mod for a random number that rounds past the last weight', () => {
    expect(rollMods(ITEM, MODS, [], { rarity: 'magic', limits: { prefixes: 1, suffixes: 0 } }, () => 1)[0]!.id).toBe('Mana');
  });

  it('rolls with Math.random when given no random numbers', () => {
    const rolled = rollMods(ITEM, MODS, [], { rarity: 'rare' });

    expect(rolled.map(({ id }) => id).sort()).toEqual(['Fire', 'Life', 'Mana']);
    expect(rollValues(MODS.Life!)[0]).toBeGreaterThanOrEqual(10);
    expect(rollValues(MODS.Life!)[0]).toBeLessThanOrEqual(19);
  });
});

describe('isVaalUnique', () => {
  it('knows a Vaal unique modifier by its tag, none without tags', () => {
    expect(isVaalUnique({ tagIds: ['defences', 'mutatedunique_vaal'] })).toBe(true);
    expect(isVaalUnique({ tagIds: ['defences'] })).toBe(false);
    expect(isVaalUnique({})).toBe(false);
  });
});
