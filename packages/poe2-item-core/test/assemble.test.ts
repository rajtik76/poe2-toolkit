/** An item put together from its parts, each checked, on a small set of bases, mods, augments and uniques. */

import { describe, expect, it } from 'vitest';

import { assembleItem, canBeInstilled, itemTags, ItemPartsError, uniqueModProblems } from '../src/index';
import type { AssembleData, AssembleMod, CoreAugment, CoreBase, ExplicitMod, ItemMod, ItemParts, ItemProblem } from '../src/index';

const base = (itemClass: string, maxSockets: number, extra: Partial<CoreBase> = {}): CoreBase => ({
  name: 'Base',
  itemClass,
  classFlags: ['ARMOUR'],
  maxSockets,
  maxQuality: 20,
  modDomain: 'Item',
  tags: ['default', 'armour'],
  rarities: ['normal', 'magic', 'rare', 'unique'],
  ...extra,
});

/** An affix of the armour's: a prefix or a suffix of a family, rolling on armour from its level. */
const affix = (generationType: string, family: string, level: number, min = 10, max = 20, extra: Partial<AssembleMod> = {}): AssembleMod => ({
  domain: 'Item',
  generationType,
  group: family,
  level,
  tier: null,
  spawnWeights: [{ tag: 'armour', weight: 1000 }, { tag: 'default', weight: 0 }],
  families: [family],
  rolls: [{ stat: `${family}_stat`, min, max }],
  ...extra,
});

const augment = (classes: string[], extra: Partial<CoreAugment> = {}): CoreAugment => ({
  slotClasses: { Armour: classes },
  slotFlags: { Armour: null },
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: false,
  canSocketInCorruptedSanctified: true,
  ...extra,
});

const DATA: AssembleData = {
  items: {
    'Vaal Cuirass': base('Body Armour', 2, { socketCap: 4, width: 2, height: 3, implicits: ['ArmourImplicit'] }),
    'Jade Amulet': base('Amulet', 0, { classFlags: ['JEWELLERY'], tags: ['default', 'amulet'] }),
    Garment: base('Body Armour', 2, { socketCap: 4, width: 2, height: 3 }),
    'Iron Ring': base('Ring', 0, { classFlags: ['JEWELLERY'], tags: ['default', 'ring'], socketCap: 0, maxQuality: 0 }),
    'Life Flask': base('LifeFlask', 0, { rarities: ['normal', 'magic', 'unique'], socketCap: 0 }),
    Ruby: base('Jewel', 0, { classFlags: [], tags: ['default', 'jewel'], modDomain: 'Jewel', rarities: ['magic', 'rare', 'unique'], maxQuality: 0 }),
    Emerald: base('Jewel', 0, { classFlags: [], tags: ['default', 'jewel'], modDomain: 'Jewel', rarities: ['magic', 'rare', 'unique'], socketCap: 0, maxQuality: 0 }),
    'Tabula Rasa': { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
    'Grand Spectrum': { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique', variants: [{}, {}] },
  },
  augments: {
    'Iron Rune': augment(['Body Armour']),
    'Ring Rune': augment(['Ring']),
  },
  mods: {
    ArmourImplicit: affix('Implicit', 'ArmourImplicit', 1, 5, 10),
    Life1: affix('Prefix', 'Life', 1),
    Life2: affix('Prefix', 'Life', 30, 30, 40),
    Armour1: affix('Prefix', 'Armour', 1),
    Es1: affix('Prefix', 'EnergyShield', 1),
    Evasion1: affix('Prefix', 'Evasion', 1),
    Fire1: affix('Suffix', 'Fire', 1),
    Cold1: affix('Suffix', 'Cold', 1),
    Lightning1: affix('Suffix', 'Lightning', 70),
    JewelLife: affix('Prefix', 'JewelLife', 1, 5, 9, { domain: 'Jewel', spawnWeights: [{ tag: 'jewel', weight: 1000 }] }),
    Corruption1: affix('Corrupted', 'Corruption', 1),
    CorruptionRing: affix('Corrupted', 'CorruptionRing', 1, 1, 2, { spawnWeights: [{ tag: 'ring', weight: 1 }] }),
    CorruptionUpgrade1: affix('Unique', 'Corruption', 1, 30, 40, { spawnWeights: [] }),
    CorruptionSocket: affix('Corrupted', 'CorruptionSocket', 1, 1, 1, { rolls: [{ stat: 'local_item_max_sockets_+', min: 1, max: 1 }] }),
    CorruptionBleed: affix('Corrupted', 'CorruptionBleed', 1, 10, 20, { spawnWeights: [{ tag: 'sword', weight: 0 }, { tag: 'default', weight: 0 }] }),
    Instillable: affix('Unique', 'Instillable', 1, 1, 1, { rolls: [{ stat: 'local_item_can_be_instilled', min: 1, max: 1 }] }),
    GrantedPassive: affix('Unique', 'GrantedPassive', 1, 0, 0, { rolls: [{ stat: 'mod_granted_passive_hash', min: 0, max: 0 }], spawnWeights: [] }),
    SpectrumLife: affix('Unique', 'SpectrumLife', 1, 2, 2),
    SpectrumSpirit: affix('Unique', 'SpectrumSpirit', 1, 2, 2),
  },
  uniques: [
    { unique: 'Tabula Rasa', base: 'Garment', jewelSockets: 2, explicits: [] },
    {
      unique: 'Grand Spectrum',
      base: 'Ruby',
      explicits: [
        { id: 'SpectrumLife', when: { jewel: ['ruby'] } },
        { id: 'SpectrumSpirit', when: { jewel: ['emerald'] }, rolls: [[1, 3]] },
      ],
      choices: [{ id: 'jewel', label: 'Jewel', options: [{ id: 'ruby', label: 'Ruby' }, { id: 'emerald', label: 'Emerald', base: 'Emerald', variant: 1 }] }],
    },
  ],
};

const mod = (id: string, value = 15) => ({ id, values: [value] });
const cuirass = (extra: ItemParts = {}): ItemParts => ({ base: 'Vaal Cuirass', ...extra });

/** The problems the parts are thrown with. */
function thrown(parts: ItemParts, data: AssembleData = DATA): ItemProblem[] {
  try {
    assembleItem(data, parts);
  } catch (error) {
    expect(error).toBeInstanceOf(ItemPartsError);

    return [...(error as ItemPartsError).problems];
  }

  throw new Error('nothing thrown');
}

describe('assembleItem: a base and its mods', () => {
  it('puts together an item that fits, its rarity from its mods where none is given', () => {
    expect(assembleItem(DATA, cuirass({ explicits: [mod('Life1'), mod('Fire1')], itemLevel: 50, quality: 20, sockets: ['Iron Rune', null] }))).toEqual({
      base: 'Vaal Cuirass',
      rarity: 'magic',
      itemLevel: 50,
      quality: 20,
      explicits: [mod('Life1'), mod('Fire1')],
      sockets: ['Iron Rune', null],
    });
    expect(assembleItem(DATA, cuirass())).toEqual({ base: 'Vaal Cuirass', rarity: 'normal', sockets: [null, null] });
    expect(assembleItem(DATA, cuirass({ explicits: [mod('Life1'), mod('Armour1')] })).rarity).toBe('rare');
    expect(assembleItem(DATA, cuirass({ implicits: [mod('ArmourImplicit', 7)] })).implicits).toEqual([mod('ArmourImplicit', 7)]);
  });

  it('throws for a fourth prefix of a rare, and a magic item given the mods of a rare', () => {
    expect(thrown(cuirass({ rarity: 'rare', explicits: [mod('Life1'), mod('Armour1'), mod('Es1'), mod('Evasion1')] }))).toEqual([
      { part: 'explicit', index: 3, id: 'Evasion1', problem: 'limit' },
    ]);
    expect(thrown(cuirass({ rarity: 'magic', explicits: [mod('Life1'), mod('Armour1'), mod('Fire1'), mod('Cold1')] })).map(({ index, problem }) => [index, problem])).toEqual([
      [1, 'limit'],
      [3, 'limit'],
    ]);
    expect(thrown(cuirass({ rarity: 'normal', explicits: [mod('Life1')] }))).toEqual([{ part: 'explicit', index: 0, id: 'Life1', problem: 'limit' }]);
  });

  it('throws with every problem: two mods of one family, a value outside its roll, a duplicate, an unknown mod, one off the base', () => {
    const problems = thrown(
      cuirass({
        rarity: 'rare',
        itemLevel: 50,
        explicits: [mod('Life1'), mod('Life2', 35), mod('Armour1', 99), { id: 'Fire1', values: [] }, mod('Fire1'), mod('Fire1'), mod('Gone'), mod('JewelLife', 7), mod('Lightning1'), mod('ArmourImplicit')],
      }),
    );

    expect(problems.map(({ index, id, problem }) => [index, id, problem])).toEqual([
      [1, 'Life2', 'family'],
      [2, 'Armour1', 'range'],
      [3, 'Fire1', 'values'],
      [5, 'Fire1', 'duplicate'],
      [6, 'Gone', 'unknown'],
      [7, 'JewelLife', 'not-on-base'],
      [8, 'Lightning1', 'item-level'],
      [9, 'ArmourImplicit', 'not-affix'],
    ]);
  });

  it('puts on a mod its spawn weights keep off the base where a source the data is given puts it there', () => {
    // No weight anywhere: only a source puts it on a body armour.
    const data = { ...DATA, mods: { ...DATA.mods, Wraps: affix('Prefix', 'Wraps', 1, 5, 9, { spawnWeights: [{ tag: 'default', weight: 0 }] }) } };
    const parts = cuirass({ rarity: 'magic', explicits: [mod('Wraps', 7)] });

    expect(thrown(parts, data)).toEqual([{ part: 'explicit', index: 0, id: 'Wraps', problem: 'not-on-base' }]);
    expect(assembleItem({ ...data, modSources: [{ mod: 'Wraps', itemClasses: ['Body Armour'], source: 'trade listing' }] }, parts).explicits).toEqual([mod('Wraps', 7)]);
    // A source of another class does not.
    expect(thrown(parts, { ...data, modSources: [{ mod: 'Wraps', itemClasses: ['Gloves'], source: 'trade listing' }] })).toHaveLength(1);
  });

  it("lists a rarity the base does not have before its implicits' problems", () => {
    expect(thrown({ base: 'Life Flask', rarity: 'rare', implicits: [mod('Gone')] })).toEqual([
      { part: 'rarity', id: 'rare', problem: 'not-on-base' },
      { part: 'implicit', index: 0, id: 'Gone', problem: 'unknown' },
    ]);
  });

  it("takes as many prefixes and suffixes as the base's implicits allow: a Dusk Amulet's 4 + 2 on a rare", () => {
    const data: AssembleData = {
      ...DATA,
      items: { ...DATA.items, 'Dusk Amulet': base('Body Armour', 2, { implicits: ['Dusk'] }) },
      mods: {
        ...DATA.mods,
        Dusk: {
          ...affix('Implicit', 'Dusk', 1),
          rolls: [{ stat: 'local_maximum_prefixes_allowed_+', min: 1, max: 1 }, { stat: 'local_maximum_suffixes_allowed_+', min: -1, max: -1 }],
        },
      },
    };
    const prefixes = [mod('Life1'), mod('Armour1'), mod('Es1'), mod('Evasion1')];

    expect(assembleItem(data, { base: 'Dusk Amulet', rarity: 'rare', explicits: prefixes }).explicits).toEqual(prefixes);
    expect(thrown({ base: 'Dusk Amulet', rarity: 'rare', explicits: [...prefixes, mod('Fire1'), mod('Cold1'), mod('Lightning1', 15)], itemLevel: 80 }, data)).toEqual([
      { part: 'explicit', index: 6, id: 'Lightning1', problem: 'limit' },
    ]);
    // Two prefixes and no suffix fit a magic one: its rarity read from them.
    expect(assembleItem(data, { base: 'Dusk Amulet', explicits: [mod('Life1'), mod('Armour1')] }).rarity).toBe('magic');
    expect(thrown({ base: 'Dusk Amulet', rarity: 'magic', explicits: [mod('Fire1')] }, data)).toEqual([{ part: 'explicit', index: 0, id: 'Fire1', problem: 'limit' }]);
  });

  it('takes 2 + 2 on a rare jewel, and one mod more of either kind on a corrupted one', () => {
    const data: AssembleData = { ...DATA, items: { ...DATA.items, Jewel: { ...base('Body Armour', 0), itemClass: 'Jewel' } } };
    const jewel = (explicits: ItemMod[], corrupted = false): ItemParts => ({ base: 'Jewel', rarity: 'rare', itemLevel: 80, corrupted, explicits });
    const prefixes = [mod('Life1'), mod('Armour1'), mod('Es1'), mod('Evasion1')];
    const suffixes = [mod('Fire1'), mod('Cold1'), mod('Lightning1', 15)];

    expect(assembleItem(data, jewel([...prefixes.slice(0, 2), ...suffixes.slice(0, 2)])).explicits).toHaveLength(4);
    expect(thrown(jewel([...prefixes.slice(0, 3), ...suffixes]), data).map(({ index, problem }) => [index, problem])).toEqual([[2, 'limit'], [5, 'limit']]);
    expect(assembleItem(data, jewel([...prefixes.slice(0, 3), ...suffixes.slice(0, 2)], true)).explicits).toHaveLength(5);
    expect(assembleItem(data, jewel([...prefixes.slice(0, 2), ...suffixes], true)).explicits).toHaveLength(5);
    // Three of each is one too many, and so is a fourth of a kind.
    expect(thrown(jewel([...prefixes.slice(0, 3), ...suffixes], true), data)).toEqual([{ part: 'explicit', index: 5, id: 'Lightning1', problem: 'limit' }]);
    expect(thrown(jewel(prefixes, true), data)).toEqual([{ part: 'explicit', index: 3, id: 'Evasion1', problem: 'limit' }]);
  });

  it("puts a waystone's mod on a waystone by the domain's number, which has no name", () => {
    const data = {
      ...DATA,
      items: {
        ...DATA.items,
        Waystone: base('Map', 0, { classFlags: [], modDomain: null, modDomainId: 6, tags: ['default', 'map'], socketCap: 0, maxQuality: 0 }),
      },
      mods: { ...DATA.mods, MapCrit: affix('Prefix', 'MapCrit', 1, 5, 9, { domain: '6', domainId: 6, spawnWeights: [{ tag: 'map', weight: 1 }] }) },
    };
    const parts: ItemParts = { base: 'Waystone', rarity: 'rare', explicits: [mod('MapCrit', 7)] };

    expect(assembleItem(data, parts).explicits).toEqual([mod('MapCrit', 7)]);
    // Without the base's number, the names (null and "6") do not match.
    const unnumbered = { ...data, items: { ...data.items, Waystone: { ...data.items.Waystone, modDomainId: null } } };

    expect(thrown(parts, unnumbered)).toEqual([{ part: 'explicit', index: 0, id: 'MapCrit', problem: 'not-on-base' }]);
  });

  it('puts on a mod of a tag a warping rune in its sockets gives the item, and a desecrated mod its tags let on', () => {
    // A Soul mod rolls only on an item tagged soul; Medved's Tending gives a body armour that tag, the ring slot nothing.
    const data = {
      ...DATA,
      augments: { ...DATA.augments, 'Medved Rune': augment(['Body Armour', 'Ring'], { itemTags: [{ slot: 'Armour', tags: ['soul'] }] }) },
      mods: {
        ...DATA.mods,
        Soul: affix('Prefix', 'Soul', 1, 5, 9, { spawnWeights: [{ tag: 'soul', weight: 1 }, { tag: 'default', weight: 0 }] }),
        Desecrated: affix('Suffix', 'Desecrated', 1, 5, 9, { domain: 'Unveiled' }),
      },
    };
    const parts = cuirass({ rarity: 'rare', explicits: [mod('Soul', 7), mod('Desecrated', 7)] });

    expect(thrown(parts, data)).toEqual([{ part: 'explicit', index: 0, id: 'Soul', problem: 'not-on-base' }]);
    expect(assembleItem(data, { ...parts, sockets: ['Medved Rune', null] }).explicits).toEqual([mod('Soul', 7), mod('Desecrated', 7)]);
    // A rune past the item's sockets is not in the item made: its tag lets no mod on.
    expect(thrown({ ...parts, sockets: [null, null, 'Medved Rune'] }, data)).toEqual([
      { part: 'socket', index: 2, id: 'Medved Rune', problem: 'limit' },
      { part: 'explicit', index: 0, id: 'Soul', problem: 'not-on-base' },
    ]);
    // A bone desecrates a rare item only.
    expect(thrown(cuirass({ rarity: 'magic', explicits: [mod('Desecrated', 7)] }), data)).toEqual([{ part: 'explicit', index: 0, id: 'Desecrated', problem: 'not-on-base' }]);
  });

  it('keeps an item that is not corrupted to one desecrated mod, a corrupted one to its slots', () => {
    const desecrated = (family: string) => affix('Suffix', family, 1, 5, 9, { domain: 'Unveiled' });
    const data = { ...DATA, mods: { ...DATA.mods, DarkA: desecrated('DarkA'), DarkB: desecrated('DarkB') } };
    const parts = cuirass({ rarity: 'rare', explicits: [mod('DarkA', 7), mod('DarkB', 7)] });

    expect(thrown(parts, data)).toEqual([{ part: 'explicit', index: 1, id: 'DarkB', problem: 'limit' }]);
    // Omen of Putrefaction's: up to six, the item corrupted.
    expect(assembleItem(data, { ...parts, corrupted: true }).explicits).toEqual([mod('DarkA', 7), mod('DarkB', 7)]);
  });

  it('puts on one Bloodforged mod, fractured, where its spawn weights let it', () => {
    const blood = (family: string, tag = 'armour') => affix('Suffix', family, 65, 1, 1, { domain: 'Sentinel', domainId: 30, spawnWeights: [{ tag, weight: 1 }, { tag: 'default', weight: 0 }] });
    const data = { ...DATA, mods: { ...DATA.mods, Chill: blood('Chill'), Freeze: blood('Freeze'), Ring: blood('Ring', 'ring') } };
    const fractured = (id: string): ExplicitMod => ({ id, values: [1], fractured: true });
    const parts = (...explicits: ExplicitMod[]): ItemParts => cuirass({ rarity: 'rare', itemLevel: 80, explicits });

    // Another fractured mod may be beside it: a Forgemark makes those.
    expect(assembleItem(data, parts(fractured('Chill'), { ...mod('Fire1', 15), fractured: true })).explicits).toHaveLength(2);
    expect(thrown(parts(mod('Chill', 1)), data)).toEqual([{ part: 'explicit', index: 0, id: 'Chill', problem: 'not-fractured' }]);
    expect(thrown(parts(fractured('Chill'), fractured('Freeze')), data)).toEqual([{ part: 'explicit', index: 1, id: 'Freeze', problem: 'limit' }]);
    expect(thrown(parts(fractured('Ring')), data)).toEqual([{ part: 'explicit', index: 0, id: 'Ring', problem: 'not-on-base' }]);
    // Its level holds, as no other fractured mod's does.
    expect(thrown({ ...parts(fractured('Chill')), itemLevel: 64 }, data)).toEqual([{ part: 'explicit', index: 0, id: 'Chill', problem: 'item-level' }]);
    expect(assembleItem(data, { ...parts(fractured('Chill')), itemLevel: 65 }).explicits).toHaveLength(1);
  });

  it('keeps the marks of its mods, one crafted at most, a fractured one whatever the item level', () => {
    const marked = (id: string, marks: object): ExplicitMod => ({ id, values: [15], ...marks });
    const parts = (explicits: ExplicitMod[], more: Partial<ItemParts> = {}): ItemParts => ({ base: 'Garment', rarity: 'rare', explicits, ...more });
    const problem = (explicits: ExplicitMod[], more: Partial<ItemParts> = {}, data = DATA): string[] => {
      try {
        assembleItem(data, parts(explicits, more));
      } catch (error) {
        return (error as ItemPartsError).problems.map((one) => one.problem);
      }

      return [];
    };
    const [fractured, crafted, desecrated] = [{ fractured: true }, { crafted: true }, { desecrated: true }];
    const all = [marked('Lightning1', fractured), marked('Life1', {}), marked('Armour1', desecrated), marked('Fire1', crafted), marked('Es1', { fractured: true, crafted: false })];

    // Lightning1 is of level 70: only fractured is it on an item of level 8.
    expect(assembleItem(DATA, parts(all, { itemLevel: 8 })).explicits).toEqual(all);
    expect(problem([marked('Lightning1', {})], { itemLevel: 8 })).toEqual(['item-level']);
    expect(problem([marked('Fire1', crafted), marked('Life1', crafted)])).toEqual(['limit']);
    expect(problem([marked('Fire1', desecrated), marked('Life1', desecrated)])).toEqual(['limit']);
    expect(problem([marked('Fire1', desecrated), marked('Life1', desecrated)], { corrupted: true })).toEqual([]);
    expect(problem([marked('Fire1', { fractured: true, desecrated: true })])).toEqual(['not-fracturable']);
    expect(problem([marked('Fire1', { crafted: true, desecrated: true })])).toEqual(['not-craftable']);
    // Each on a mod of its own, as on players' rares.
    expect(problem([marked('Fire1', crafted), marked('Life1', desecrated)])).toEqual([]);
    expect(problem([marked('Fire1', desecrated)], { rarity: 'magic' })).toEqual(['not-rare']);

    const never = { ...DATA, items: { ...DATA.items, Garment: { ...DATA.items.Garment!, canBeFractured: false } } };

    expect(problem([marked('Fire1', fractured)], {}, never)).toEqual(['not-fracturable']);
    expect(problem([marked('Fire1', crafted)], {}, never)).toEqual([]);
  
    // Only on a class a bone desecrates, whatever the item level; without the bones it is not checked.
    const bone = { id: 'Rib', name: 'Rib', itemClasses: ['Body Armour'], maxItemLevel: 64, minModLevel: null, tag: null };

    expect(problem([marked('Fire1', desecrated)], { itemLevel: 80 }, { ...DATA, bones: [bone] })).toEqual([]);
    expect(problem([marked('Fire1', desecrated)], {}, { ...DATA, bones: [{ ...bone, itemClasses: ['Ring'] }] })).toEqual(['not-on-base']);
    // It makes the item rare where no rarity is given.
    expect(assembleItem(DATA, { base: 'Garment', explicits: [marked('Fire1', desecrated)] }).rarity).toBe('rare');
    expect(assembleItem(DATA, { base: 'Garment', explicits: [marked('Fire1', crafted)] }).rarity).toBe('magic');
  });

  it('checks the marks of a unique by the same rules, and lets no implicit or enchantment have one', () => {
    // Tabula Rasa with an implicit of its own.
    const data = { ...DATA, uniques: [{ unique: 'Tabula Rasa', base: 'Garment', implicits: [{ id: 'ArmourImplicit' }], explicits: [] }, ...DATA.uniques!.slice(1)] };
    const problems = (parts: ItemParts): string[] => {
      try {
        assembleItem(data, parts);
      } catch (error) {
        return (error as ItemPartsError).problems.map(({ part, problem }) => `${part} ${problem}`);
      }

      return [];
    };
    const unique = (marks: object): ItemParts => ({ unique: 'Grand Spectrum', explicits: [{ id: 'SpectrumLife', values: [2], ...marks }] });
    const implicit: ExplicitMod = { id: 'ArmourImplicit', values: [7], fractured: true };
    const enchant: ExplicitMod = { id: 'Corruption1', values: [15], crafted: true };

    expect(assembleItem(DATA, unique({ fractured: true })).explicits).toEqual([{ id: 'SpectrumLife', values: [2], fractured: true }]);
    expect(problems(unique({ desecrated: true }))).toEqual(['explicit not-rare']);
    expect(problems(unique({ desecrated: true, fractured: true }))).toEqual(['explicit not-fracturable']);

    // A passive its definition gives a range for is not picked until the item names it (From Nothing's keystone).
    const nothing = {
      ...DATA,
      mods: { ...DATA.mods, Around: { ...affix('Unique', 'Around', 1, 0, 0), rolls: [{ stat: 'keystone_hash', min: 0, max: 0, passive: true }, { stat: 'radius', min: 9, max: 9 }] } },
      uniques: [{ unique: 'Tabula Rasa', base: 'Garment', explicits: [{ id: 'Around', rolls: [[100, 65535], [9, 9]] }] }, ...DATA.uniques!.slice(1)],
    } as unknown as typeof DATA;
    const around = (value: number) => assembleItem(nothing, { unique: 'Tabula Rasa', explicits: [{ id: 'Around', values: [value, 9] }] });

    expect(assembleItem(nothing, { unique: 'Tabula Rasa' }).explicits).toEqual([{ id: 'Around', values: [0, 9] }]);
    expect(around(0).explicits).toEqual([{ id: 'Around', values: [0, 9] }]);
    expect(uniqueModProblems(nothing, around(0))).toEqual([]);
    expect(around(57513).explicits).toEqual([{ id: 'Around', values: [57513, 9] }]);
    expect(() => around(5)).toThrow('range');
    // A definition of one passive names it.
    const fixed = { ...nothing, uniques: [{ unique: 'Tabula Rasa', base: 'Garment', explicits: [{ id: 'Around', rolls: [[57513, 57513], [9, 9]] }] }] } as unknown as typeof DATA;

    expect(assembleItem(fixed, { unique: 'Tabula Rasa' }).explicits).toEqual([{ id: 'Around', values: [57513, 9] }]);

    // Heart of the Well's own mods are of the desecrated pool, several of them.
    const pool = affix('Unique', 'Heart', 1, 1, 9, { domain: 'Unveiled' });
    const heart = {
      ...DATA,
      mods: { ...DATA.mods, HeartA: pool, HeartB: pool },
      bones: [{ itemClasses: ['Ring'], minItemLevel: 1, maxItemLevel: 100, tag: null }],
      uniques: [{ unique: 'Tabula Rasa', base: 'Garment', explicits: [{ id: 'HeartA' }, { id: 'HeartB' }] }, ...DATA.uniques!.slice(1)],
    } as unknown as typeof DATA;
    const explicits = [{ id: 'HeartA', values: [5] }, { id: 'HeartB', values: [6] }];

    expect(assembleItem(heart, { unique: 'Tabula Rasa', explicits }).explicits).toEqual(explicits);

    // Marked as the game shows them on Undying Hate, all of them.
    const revealed = explicits.map((mod) => ({ ...mod, desecrated: true }));

    expect(assembleItem(heart, { unique: 'Tabula Rasa', explicits: revealed }).explicits).toEqual(revealed);
    expect(() => assembleItem(heart, { unique: 'Tabula Rasa', explicits: [{ ...revealed[0]!, fractured: true }] })).toThrow('not-fracturable');
    expect(problems({ base: 'Vaal Cuirass', implicits: [implicit] })).toEqual(['implicit not-explicit']);
    expect(problems({ unique: 'Tabula Rasa', implicits: [implicit] })).toEqual(['implicit not-explicit']);
    expect(problems({ unique: 'Tabula Rasa', implicits: [{ id: 'ArmourImplicit', values: [7] }] })).toEqual([]);
    expect(problems({ base: 'Vaal Cuirass', corrupted: true, enchants: [enchant] })).toEqual(['enchant not-explicit']);
  });

  it('lets a desecrated mod on only where a bone given puts it, by its class, level and tag', () => {
    const breach = affix('Suffix', 'Breach', 1, 5, 9, { domain: 'Unveiled', spawnWeights: [{ tag: 'breach_desecration', weight: 1 }] });
    const bone = { id: 'Bone', name: 'Bone', itemClasses: ['Body Armour'], maxItemLevel: 64, minModLevel: null, tag: 'breach_desecration' };
    const data = { ...DATA, mods: { ...DATA.mods, Breach: breach } };
    const parts = cuirass({ rarity: 'rare', itemLevel: 64, explicits: [mod('Breach', 7)] });
    const off = [{ part: 'explicit', index: 0, id: 'Breach', problem: 'not-on-base' }];

    expect(thrown(parts, data)).toEqual(off);
    expect(assembleItem({ ...data, bones: [bone] }, parts).explicits).toEqual([mod('Breach', 7)]);
    expect(thrown({ ...parts, itemLevel: 65 }, { ...data, bones: [bone] })).toEqual(off);
    expect(thrown(parts, { ...data, bones: [{ ...bone, itemClasses: ['Ring'] }] })).toEqual(off);
  });

  it("asks no item level of a mod a source puts on the item", () => {
    const parts = cuirass({ itemLevel: 32, explicits: [mod('Lightning1')] });
    const essence = { mod: 'Lightning1', itemClasses: ['Body Armour'], source: 'essence' };

    expect(thrown(parts)).toEqual([{ part: 'explicit', index: 0, id: 'Lightning1', problem: 'item-level' }]);
    expect(assembleItem({ ...DATA, modSources: [essence] }, parts).explicits).toEqual([mod('Lightning1')]);
    expect(thrown(parts, { ...DATA, modSources: [{ ...essence, itemClasses: ['Ring'] }] })).toHaveLength(1);
  });

  it('asks the item level again of a mod whose source needed a tag of an augment the item does not keep', () => {
    // The rune's tag lets the source put the mod on; the item, its sockets destroyed, has neither the rune nor the tag.
    const data = {
      ...DATA,
      augments: {
        ...DATA.augments,
        Warping: augment(['Body Armour'], { itemTags: [{ slot: 'Armour', tags: ['soul'] }] }),
        Cadigan: augment(['Body Armour'], { effectStats: [{ slot: 'Armour', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }] }),
      },
      modSources: [{ mod: 'Lightning1', itemClasses: ['Body Armour'], tags: ['soul'], source: 'trade listing' }],
    };
    const parts = cuirass({ itemLevel: 32, explicits: [mod('Lightning1')], sockets: ['Warping', null] });

    expect(assembleItem(data, parts).explicits).toEqual([mod('Lightning1')]);
    expect(thrown({ ...parts, sockets: ['Warping', 'Cadigan'] }, data)).toEqual([{ part: 'explicit', index: 0, id: 'Lightning1', problem: 'item-level' }]);
  });

  it("reads a mod's own spawn level against the item level, else its level", () => {
    const data = { ...DATA, mods: { ...DATA.mods, Early: affix('Prefix', 'Early', 65, 10, 20, { spawnLevel: 1 }), Late: affix('Suffix', 'Late', 1, 10, 20, { spawnLevel: 30 }) } };
    const parts = cuirass({ itemLevel: 29, explicits: [mod('Early'), mod('Late')] });

    expect(thrown(parts, data)).toEqual([{ part: 'explicit', index: 1, id: 'Late', problem: 'item-level' }]);
    expect(assembleItem(data, { ...parts, itemLevel: 30 }).explicits).toHaveLength(2);
  });

  it("throws for an implicit of another base, unknown or out of its roll", () => {
    expect(thrown(cuirass({ implicits: [mod('ArmourImplicit', 7), mod('Life1'), mod('Gone'), mod('ArmourImplicit', 99)] })).map(({ index, problem }) => [index, problem])).toEqual([
      [1, 'not-implicit'],
      [2, 'unknown'],
      [3, 'range'],
    ]);
  });

  it("throws for a rarity the base does not have and a unique's on a base", () => {
    expect(thrown({ base: 'Life Flask', rarity: 'rare' })).toEqual([{ part: 'rarity', id: 'rare', problem: 'not-on-base' }]);
    expect(thrown(cuirass({ rarity: 'unique' }))).toEqual([{ part: 'rarity', id: 'unique', problem: 'not-on-base' }]);
    // A base the data gives no rarities.
    expect(assembleItem({ ...DATA, items: { ...DATA.items, Odd: base('Body Armour', 1, { rarities: null }) } }, { base: 'Odd', rarity: 'rare' }).rarity).toBe('rare');
  });

  it('reads a base without implicits, a mods domain or tags as having none', () => {
    const bare: CoreBase = { name: 'Bare', itemClass: 'Body Armour', classFlags: ['ARMOUR'], maxSockets: null, maxQuality: 20 };

    expect(thrown({ base: 'Bare', rarity: 'magic', implicits: [mod('ArmourImplicit')], explicits: [mod('Life1')] }, { ...DATA, items: { ...DATA.items, Bare: bare } }).map(({ part, problem }) => [part, problem])).toEqual([
      ['implicit', 'not-implicit'],
      ['explicit', 'not-on-base'],
    ]);
  });

  it('throws for an unknown base, or none given', () => {
    expect(thrown({ base: 'Nowhere' })).toEqual([{ part: 'base', id: 'Nowhere', problem: 'unknown' }]);
    expect(thrown({})).toEqual([{ part: 'base', problem: 'unknown' }]);
    expect(() => assembleItem(DATA, {})).toThrow('the parts make no valid item: base unknown');
  });
});

describe('assembleItem: a corrupted unique', () => {
  const spectrum = (value: number, more: object = {}): ItemParts => ({ unique: 'Grand Spectrum', picks: { jewel: 'emerald' }, explicits: [mod('SpectrumSpirit', value)], ...more });
  const range = [{ part: 'explicit', index: 0, id: 'SpectrumSpirit', problem: 'range' }];

  it("takes an explicit's value as far as 78% to 122% of its line's range, here 1 to 3", () => {
    expect(assembleItem(DATA, spectrum(4, { corrupted: true })).explicits).toEqual([mod('SpectrumSpirit', 4)]);
    expect(thrown(spectrum(5, { corrupted: true }))).toEqual(range);
    expect(thrown(spectrum(4))).toEqual(range);
  });

  it('holds a value that stands for a name to its roll', () => {
    const named = { ...DATA.mods.SpectrumSpirit!, rolls: [{ ...DATA.mods.SpectrumSpirit!.rolls[0]!, named: true as const }] };
    const data = { ...DATA, mods: { ...DATA.mods, SpectrumSpirit: named } };

    expect(assembleItem(data, spectrum(3, { corrupted: true })).explicits).toEqual([mod('SpectrumSpirit', 3)]);
    expect([0, 4].map((value) => thrown(spectrum(value, { corrupted: true }), data))).toEqual([range, range]);
  });

  it('has no problem in uniqueModProblems that it has not here', () => {
    const made = assembleItem(DATA, spectrum(4, { corrupted: true }));

    expect(uniqueModProblems(DATA, made)).toEqual([]);
    expect(uniqueModProblems(DATA, { ...made, explicits: [mod('SpectrumSpirit', 5)] })).toEqual([{ mod: 'SpectrumSpirit', problem: 'out-of-range', roll: 0 }]);
    expect(uniqueModProblems(DATA, { ...made, corrupted: false })).toEqual([{ mod: 'SpectrumSpirit', problem: 'out-of-range', roll: 0 }]);
  });

  it('holds its implicits to their rolls, and a corrupted item that is no unique to all of them', () => {
    const data = { ...DATA, uniques: [{ unique: 'Grand Spectrum', base: 'Ruby', implicits: [{ id: 'SpectrumLife' }], explicits: [] }] };

    expect(uniqueModProblems(data, { base: 'Ruby', rarity: 'unique', unique: 'Grand Spectrum', sockets: [], corrupted: true, implicits: [mod('SpectrumLife', 3)] })).toEqual([{ mod: 'SpectrumLife', problem: 'out-of-range', roll: 0 }]);
    expect(thrown({ unique: 'Grand Spectrum', corrupted: true, implicits: [mod('SpectrumLife', 3)] }, data)).toEqual([{ part: 'implicit', index: 0, id: 'SpectrumLife', problem: 'range' }]);
    expect(thrown(cuirass({ rarity: 'rare', corrupted: true, explicits: [mod('Life1', 21)] }))).toEqual([{ part: 'explicit', index: 0, id: 'Life1', problem: 'range' }]);
  });
});

describe('assembleItem: a sanctified item', () => {
  it("takes each mod's values as far as 78% to 122% of its roll, a negative one's too", () => {
    const data = { ...DATA, mods: { ...DATA.mods, Reduced: affix('Suffix', 'Reduced', 1, -60, -56) } };

    // Life1 rolls 10 to 20: sanctified, 7 to 25 (7.8 down, 24.4 up).
    expect(assembleItem(data, cuirass({ rarity: 'rare', sanctified: true, explicits: [mod('Life1', 25), mod('Reduced', -73)], implicits: [mod('ArmourImplicit', 3)] }))).toMatchObject({
      sanctified: true,
      explicits: [mod('Life1', 25), mod('Reduced', -73)],
    });
    expect(assembleItem(data, cuirass({ rarity: 'rare', sanctified: true, explicits: [mod('Life1', 7)] })).explicits).toEqual([mod('Life1', 7)]);
    expect(thrown(cuirass({ rarity: 'rare', sanctified: true, explicits: [mod('Life1', 26), mod('Fire1', 6)] }), data).map(({ index, problem }) => [index, problem])).toEqual([
      [0, 'range'],
      [1, 'range'],
    ]);
    // Not sanctified: its roll.
    expect(thrown(cuirass({ explicits: [mod('Life1', 25)] }))).toEqual([{ part: 'explicit', index: 0, id: 'Life1', problem: 'range' }]);
  });

  it('throws for one that is not rare: normal, magic by its mods, unique', () => {
    const problem = { part: 'sanctified', problem: 'not-rare' };

    expect(thrown(cuirass({ sanctified: true }))).toEqual([problem]);
    expect(thrown(cuirass({ sanctified: true, explicits: [mod('Life1')] }))).toEqual([problem]);
    // Its values are still read as a sanctified item's: the one problem is the rarity.
    expect(thrown({ unique: 'Grand Spectrum', sanctified: true, picks: { jewel: 'emerald' }, explicits: [mod('SpectrumSpirit', 4)] })).toEqual([problem]);
  });
});

describe('assembleItem: quality, flags and sockets', () => {
  it('throws for an item level outside 1 to 100', () => {
    for (const itemLevel of [0, 101, 50.5, Number.NaN]) {
      expect(thrown(cuirass({ itemLevel }))).toEqual([{ part: 'itemLevel', problem: 'range' }]);
    }
  });

  it('gives an item whose sockets are not given as many as it may have, none after an augment destroyed them', () => {
    const data = {
      ...DATA,
      augments: {
        ...DATA.augments,
        Cadigan: augment(['Body Armour'], { effectStats: [{ slot: 'Armour', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }] }),
      },
    };

    expect(assembleItem(data, cuirass({ socketsDestroyedBy: 'Cadigan' }))).toEqual({ base: 'Vaal Cuirass', rarity: 'normal', socketsDestroyedBy: 'Cadigan', sockets: [], jewels: [null] });
    expect(thrown(cuirass({ socketsDestroyedBy: 'Iron Rune' }), data)).toEqual([{ part: 'socketsDestroyedBy', id: 'Iron Rune', problem: 'not-on-base' }]);
    expect(thrown(cuirass({ socketsDestroyedBy: 'Gone' }), data)).toEqual([{ part: 'socketsDestroyedBy', id: 'Gone', problem: 'unknown' }]);
  });


  it('keeps the quality and the flags where the base takes them, and throws past them', () => {
    expect(assembleItem(DATA, cuirass({ rarity: 'rare', quality: 20, corrupted: true, sanctified: true, exceptional: true }))).toEqual({
      base: 'Vaal Cuirass',
      rarity: 'rare',
      corrupted: true,
      sanctified: true,
      exceptional: true,
      quality: 20,
      sockets: [null, null],
    });
    expect(thrown(cuirass({ quality: 25 }))).toEqual([{ part: 'quality', problem: 'limit' }]);
    expect(thrown(cuirass({ quality: -5 }))).toEqual([{ part: 'quality', problem: 'limit' }]);
    expect(thrown({ base: 'Iron Ring', exceptional: true })).toEqual([{ part: 'exceptional', problem: 'not-on-base' }]);
  });

  it("keeps the kind of a quality its item class takes, and throws for another, an unknown one or one without quality", () => {
    const data: AssembleData = {
      ...DATA,
      items: { ...DATA.items, 'Gold Ring': base('Ring', 0, { classFlags: ['JEWELLERY'], tags: ['default', 'ring'] }), Classless: base('Ring', 0, { itemClass: null }) },
      qualityTypes: { Mana: { itemClasses: ['Ring', 'Amulet'] }, JewelMana: { itemClasses: ['Jewel'] } },
    };
    const ring = (qualityType: string, quality = 20): ItemParts => ({ base: 'Gold Ring', quality, qualityType });
    const problem = (id: string, why: string) => [{ part: 'qualityType', id, problem: why }];

    expect(assembleItem(data, ring('Mana'))).toEqual({ base: 'Gold Ring', rarity: 'normal', quality: 20, qualityType: 'Mana', sockets: [] });
    expect(thrown(ring('JewelMana'), data)).toEqual(problem('JewelMana', 'not-on-base'));
    expect(thrown({ ...ring('Mana'), base: 'Classless' }, data)).toEqual(problem('Mana', 'not-on-base'));
    expect(thrown(ring('Gone'), data)).toEqual(problem('Gone', 'unknown'));
    expect(thrown(ring('Mana', 0), data)).toEqual(problem('Mana', 'limit'));
    // Data without the kinds knows none.
    expect(thrown(cuirass({ quality: 20, qualityType: 'Mana' }))).toEqual(problem('Mana', 'unknown'));
  });

  it('throws for a corrupted item of a base that cannot be, and takes one where the data does not say', () => {
    const data = { ...DATA, items: { ...DATA.items, Omen: base('Omen', 0, { canBeCorrupted: false }), Tablet: base('TowerAugmentation', 0, { canBeCorrupted: true }) } };

    expect(thrown({ base: 'Omen', corrupted: true }, data)).toEqual([{ part: 'corrupted', problem: 'not-on-base' }]);
    expect(assembleItem(data, { base: 'Omen' }).corrupted).toBeUndefined();
    expect(assembleItem(data, { base: 'Tablet', corrupted: true }).corrupted).toBe(true);
    expect(assembleItem(data, { base: 'Iron Ring', corrupted: true }).corrupted).toBe(true);
  });

  it('keeps a second corruption of a corrupted item whose base can have one, and throws for another', () => {
    const data = { ...DATA, items: { ...DATA.items, Flask: base('LifeFlask', 0, { canBeCorrupted: true, canBeTwiceCorrupted: false }), Ruby: base('Jewel', 0, { canBeCorrupted: true, canBeTwiceCorrupted: true }) } };
    const twice = { corrupted: true, twiceCorrupted: true };

    expect(assembleItem(data, { base: 'Ruby', ...twice })).toMatchObject(twice);
    expect(assembleItem(data, { base: 'Ruby', corrupted: true })).not.toHaveProperty('twiceCorrupted');
    // The data does not say: not checked.
    expect(assembleItem(data, { base: 'Iron Ring', ...twice })).toMatchObject(twice);
    expect(thrown({ base: 'Flask', ...twice }, data)).toEqual([{ part: 'twiceCorrupted', problem: 'not-on-base' }]);
    expect(thrown({ base: 'Ruby', twiceCorrupted: true }, data)).toEqual([{ part: 'twiceCorrupted', problem: 'not-corrupted' }]);
  });

  it("throws for a rune that does not go in the base, and sockets past the item's", () => {
    expect(thrown(cuirass({ sockets: ['Ring Rune', 'Iron Rune', null, 'Iron Rune'] }))).toEqual([
      { part: 'socket', index: 2, problem: 'limit' },
      { part: 'socket', index: 3, id: 'Iron Rune', problem: 'limit' },
      { part: 'socket', index: 0, id: 'Ring Rune', problem: 'slot' },
    ]);
    // Exceptional and corrupted: four.
    expect(assembleItem(DATA, cuirass({ exceptional: true, corrupted: true, sockets: [null, null, null, 'Iron Rune'] })).sockets).toEqual([null, null, null, 'Iron Rune']);
  });
});

describe('assembleItem: enchantments, copies and foils', () => {
  const problem = (index: number, id: string, why: string) => ({ part: 'enchant', index, id, problem: why });

  it("keeps a corruption's mods on a corrupted item and the notable an amulet is instilled with", () => {
    const enchants = [mod('Corruption1'), mod('CorruptionUpgrade1', 35)];

    expect(assembleItem(DATA, cuirass({ corrupted: true, enchants }))).toEqual({ base: 'Vaal Cuirass', rarity: 'normal', corrupted: true, enchants, sockets: [null, null] });
    expect(assembleItem(DATA, { base: 'Jade Amulet', enchants: [mod('GrantedPassive', 4959)] }).enchants).toEqual([mod('GrantedPassive', 4959)]);
    expect(assembleItem(DATA, cuirass())).not.toHaveProperty('enchants');
    // On a unique too.
    expect(assembleItem(DATA, { unique: 'Tabula Rasa', corrupted: true, enchants: [mod('Corruption1')] }).enchants).toEqual([mod('Corruption1')]);
  });

  it('takes an instilled notable on what a mod or an augment lets be instilled, and nowhere else', () => {
    const shard = augment(['Body Armour'], { effectStats: [{ slot: 'Armour', stats: [{ stat: 'local_item_can_be_instilled', value: 1 }] }] });
    const data: AssembleData = {
      ...DATA,
      augments: { ...DATA.augments, 'Raven-Touched Shard': shard },
      uniques: [{ unique: 'Tabula Rasa', base: 'Garment', explicits: [{ id: 'Instillable' }] }],
    };
    const enchants = [mod('Corruption1'), mod('GrantedPassive', 4959)];
    const refused = [problem(1, 'GrantedPassive', 'not-on-base')];

    expect(thrown(cuirass({ corrupted: true, enchants }), data)).toEqual(refused);
    expect(thrown(cuirass({ corrupted: true, enchants, sockets: ['Iron Rune', null] }), data)).toEqual(refused);
    expect(assembleItem(data, cuirass({ corrupted: true, enchants, sockets: [null, 'Raven-Touched Shard'] })).enchants).toEqual(enchants);
    expect(assembleItem(data, { unique: 'Tabula Rasa', enchants: [mod('GrantedPassive', 4959)] }).enchants).toEqual([mod('GrantedPassive', 4959)]);
    expect(canBeInstilled(data, { base: 'Nothing', rarity: 'rare', sockets: [] })).toBe(false);
  });

  it('takes a mod that weighs nothing on what its tags name, one of no tags anywhere', () => {
    const data = { ...DATA, items: { ...DATA.items, Blade: base('Two Hand Sword', 0, { tags: ['default', 'sword'] }) } };

    expect(assembleItem(data, { base: 'Blade', corrupted: true, enchants: [mod('CorruptionBleed')] }).enchants).toEqual([mod('CorruptionBleed')]);
    expect(thrown(cuirass({ corrupted: true, enchants: [mod('CorruptionBleed')] }), data)).toEqual([problem(0, 'CorruptionBleed', 'not-on-base')]);
  });

  it('counts an enchantment as a mod of the item: a socket more', () => {
    const three = cuirass({ corrupted: true, sockets: [null, null, null, null] });

    expect(thrown(three)).toEqual([{ part: 'socket', index: 3, problem: 'limit' }]);
    expect(assembleItem(DATA, { ...three, enchants: [mod('CorruptionSocket', 1)] }).sockets).toHaveLength(4);
  });

  it('throws for what is no enchantment, one the base does not take, one twice and values that do not fit', () => {
    const enchants = [mod('Gone'), mod('Life1'), mod('CorruptionRing', 1), mod('Corruption1'), mod('Corruption1'), mod('CorruptionUpgrade1', 50), mod('GrantedPassive', 0)];

    expect(thrown(cuirass({ corrupted: true, enchants }))).toEqual([
      problem(0, 'Gone', 'unknown'),
      problem(1, 'Life1', 'not-enchant'),
      problem(2, 'CorruptionRing', 'not-on-base'),
      problem(4, 'Corruption1', 'duplicate'),
      problem(5, 'CorruptionUpgrade1', 'range'),
      problem(6, 'GrantedPassive', 'values'),
    ]);
    expect(thrown(cuirass({ enchants: [mod('Corruption1')] }))).toEqual([problem(0, 'Corruption1', 'not-corrupted')]);
    // A base of no domain and no tags takes none.
    const bare = { ...DATA, items: { ...DATA.items, Bare: { name: 'Bare', itemClass: null, classFlags: null, maxSockets: 0, maxQuality: 0 } } };
    expect(thrown({ base: 'Bare', corrupted: true, enchants: [mod('Corruption1')] }, bare)).toEqual([problem(0, 'Corruption1', 'not-on-base')]);
  });

  it('keeps a mirrored copy and a foil unique, and throws for a foil of no unique', () => {
    expect(assembleItem(DATA, cuirass({ mirrored: true }))).toMatchObject({ mirrored: true });
    expect(assembleItem(DATA, { unique: 'Tabula Rasa', foil: true })).toMatchObject({ unique: 'Tabula Rasa', foil: true });
    expect(thrown(cuirass({ foil: true }))).toEqual([{ part: 'foil', problem: 'not-unique' }]);
  });
});

describe("assembleItem: values from before their mods' rolls changed", () => {
  const legacy = (parts: ItemParts) => {
    const told: ItemProblem[] = [];
    const made = assembleItem(DATA, parts, { onLegacyValue: (problem) => told.push(problem) });

    return { made, told };
  };

  it('keeps a value outside its roll and tells it, on an implicit, an explicit, an enchantment and a unique', () => {
    const old = cuirass({ rarity: 'rare', corrupted: true, implicits: [mod('ArmourImplicit', 99)], explicits: [mod('Life1', 158)], enchants: [mod('Corruption1', 1)] });
    const { made, told } = legacy(old);

    expect(made).toMatchObject({ implicits: old.implicits, explicits: old.explicits, enchants: old.enchants });
    expect(told).toEqual([
      { part: 'implicit', index: 0, id: 'ArmourImplicit', problem: 'range' },
      { part: 'explicit', index: 0, id: 'Life1', problem: 'range' },
      { part: 'enchant', index: 0, id: 'Corruption1', problem: 'range' },
    ]);

    const unique = legacy({ unique: 'Grand Spectrum', picks: { jewel: 'emerald' }, explicits: [mod('SpectrumSpirit', 9)] });

    expect(unique.made.explicits).toEqual([mod('SpectrumSpirit', 9)]);
    expect(unique.told).toEqual([{ part: 'explicit', index: 0, id: 'SpectrumSpirit', problem: 'range' }]);
  });

  it('keeps no value that is no number, whatever the option', () => {
    for (const value of [NaN, Infinity]) {
      expect(() => assembleItem(DATA, cuirass({ explicits: [mod('Life1', value)] }), { onLegacyValue: () => {} })).toThrow('explicit 0 Life1 values');
    }
  });

  it("keeps a jewel's, and still throws for every other problem", () => {
    const { made, told } = legacy({ unique: 'Tabula Rasa', jewels: [{ base: 'Ruby', rarity: 'rare', explicits: [mod('JewelLife', 50)] }] });

    expect(made.jewels?.[0]?.explicits).toEqual([mod('JewelLife', 50)]);
    expect(told).toEqual([{ part: 'explicit', index: 0, id: 'JewelLife', problem: 'range' }]);
    expect(() => legacy(cuirass({ explicits: [mod('Gone')] }))).toThrow(ItemPartsError);
    expect(() => legacy(cuirass({ itemLevel: 101 }))).toThrow(ItemPartsError);
  });
});

describe('assembleItem: uniques and jewels', () => {
  it('makes a unique from its definition at its picks, its mods at the values given', () => {
    expect(assembleItem(DATA, { unique: 'Grand Spectrum', picks: { jewel: 'emerald' }, explicits: [mod('SpectrumSpirit', 3)] })).toEqual({
      base: 'Emerald',
      rarity: 'unique',
      unique: 'Grand Spectrum',
      sockets: [],
      picks: { jewel: 'emerald' },
      explicits: [mod('SpectrumSpirit', 3)],
    });
    // A value not given: the top of its range.
    expect(assembleItem(DATA, { unique: 'Grand Spectrum', base: 'Ruby', rarity: 'unique' }).explicits).toEqual([mod('SpectrumLife', 2)]);
  });

  it('throws for a pick, a base, a rarity and mods its definition does not give, and a value outside its line', () => {
    expect(
      thrown({ unique: 'Grand Spectrum', base: 'Ruby', rarity: 'rare', picks: { jewel: 'emerald', other: 'x' }, explicits: [mod('SpectrumSpirit', 9), mod('Life1')], implicits: [mod('ArmourImplicit')] }),
    ).toEqual([
      { part: 'pick', id: 'other:x', problem: 'unknown' },
      { part: 'base', id: 'Ruby', problem: 'unique-base' },
      { part: 'rarity', id: 'rare', problem: 'not-on-base' },
      { part: 'implicit', index: 0, id: 'ArmourImplicit', problem: 'not-in-definition' },
      { part: 'explicit', index: 0, id: 'SpectrumSpirit', problem: 'range' },
      { part: 'explicit', index: 1, id: 'Life1', problem: 'not-in-definition' },
    ]);
  });

  it("keeps a unique's implicits; throws for picks of a unique without choices", () => {
    const data = { ...DATA, uniques: [{ unique: 'Tabula Rasa', base: 'Garment', implicits: [{ id: 'ArmourImplicit' }], explicits: [] }] };

    expect(assembleItem(data, { unique: 'Tabula Rasa', implicits: [mod('ArmourImplicit', 6)] })).toEqual({
      base: 'Garment',
      rarity: 'unique',
      unique: 'Tabula Rasa',
      sockets: [null, null],
      implicits: [mod('ArmourImplicit', 6)],
    });
    expect(thrown({ unique: 'Tabula Rasa', picks: { jewel: 'ruby' } }, data)).toEqual([{ part: 'pick', id: 'jewel:ruby', problem: 'unknown' }]);
  });

  it('throws for a unique without a definition, or one whose definition does not fit', () => {
    expect(thrown({ unique: 'Nobody' })).toEqual([{ part: 'unique', id: 'Nobody', problem: 'unknown' }]);
    expect(thrown({ unique: 'Tabula Rasa' }, { ...DATA, uniques: [{ unique: 'Tabula Rasa', base: 'Nowhere', explicits: [] }] })).toEqual([
      { part: 'unique', id: 'Tabula Rasa', problem: 'definition' },
    ]);
  });

  it("throws for a jewel Tabula Rasa does not take, one past its sockets, and one that is no valid item", () => {
    expect(
      thrown({
        unique: 'Tabula Rasa',
        jewels: [{ base: 'Ruby', rarity: 'rare', explicits: [mod('JewelLife', 7), mod('Life1')] }, { unique: 'Grand Spectrum' }, null, { base: 'Emerald' }],
      }),
    ).toEqual([
      { part: 'jewel', index: 2, problem: 'no-socket' },
      { part: 'jewel', index: 3, problem: 'no-socket' },
      { part: 'jewel', index: 0, problem: 'jewel', problems: [{ part: 'explicit', index: 1, id: 'Life1', problem: 'not-on-base' }] },
      { part: 'jewel', index: 1, problem: 'unique' },
    ]);
    // An empty jewel socket, and a jewel that fits.
    expect(assembleItem(DATA, { unique: 'Tabula Rasa', jewels: [null, { base: 'Ruby', rarity: 'magic', explicits: [mod('JewelLife', 7)] }] }).jewels).toEqual([
      null,
      { base: 'Ruby', rarity: 'magic', explicits: [mod('JewelLife', 7)], sockets: [] },
    ]);
  });

  it("throws what is no problem of a jewel's parts as it is", () => {
    const broken = affix('Prefix', 'Broken', 1);

    Object.defineProperty(broken, 'generationType', {
      get: () => {
        throw new TypeError('a bug');
      },
    });

    expect(() => assembleItem({ ...DATA, mods: { ...DATA.mods, Broken: broken } }, { unique: 'Tabula Rasa', jewels: [{ base: 'Ruby', rarity: 'magic', explicits: [mod('Broken')] }] })).toThrow(
      new TypeError('a bug'),
    );
  });

  it("throws for a jewel's own socket problems", () => {
    const data = { ...DATA, items: { ...DATA.items, Ruby: { ...DATA.items['Ruby']!, maxSockets: 1 } } };

    expect(thrown({ unique: 'Tabula Rasa', jewels: [{ base: 'Ruby', rarity: 'magic', sockets: ['Iron Rune'] }] }, data)).toEqual([
      { part: 'jewel', index: 0, problem: 'jewel', problems: [{ part: 'socket', index: 0, id: 'Iron Rune', problem: 'slot' }] },
    ]);
  });

  it("keeps the augment that destroyed an item's sockets, the jewel sockets it made, and no socket since", () => {
    const data = {
      ...DATA,
      augments: {
        ...DATA.augments,
        Cadigan: augment(['Body Armour'], { effectStats: [{ slot: 'Armour', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }] }),
      },
    };

    expect(assembleItem(data, cuirass({ socketsDestroyedBy: 'Cadigan', sockets: [], jewels: [{ base: 'Ruby', rarity: 'magic' }] }))).toEqual({
      base: 'Vaal Cuirass',
      rarity: 'normal',
      socketsDestroyedBy: 'Cadigan',
      sockets: [],
      jewels: [{ base: 'Ruby', rarity: 'magic', sockets: [] }],
    });
    // No socket since.
    expect(thrown(cuirass({ socketsDestroyedBy: 'Cadigan', sockets: ['Iron Rune'] }), data)).toEqual([{ part: 'socket', index: 0, id: 'Iron Rune', problem: 'limit' }]);
  });
});

describe('itemTags', () => {
  const data = {
    ...DATA,
    augments: {
      ...DATA.augments,
      // Tags in a slot of body armours and in one of rings.
      Warping: augment(['Body Armour'], { slotClasses: { Armour: ['Body Armour'], Rings: ['Ring'] }, slotFlags: { Armour: null, Rings: null }, itemTags: [{ slot: 'Armour', tags: ['soul', 'armour'] }, { slot: 'Rings', tags: ['decay'] }] }),
    },
  };

  it("gives an item's base tags and those its socketed augments give it in their slots that apply, each once", () => {
    expect(itemTags(data, { base: 'Vaal Cuirass', rarity: 'normal', sockets: ['Warping', 'Iron Rune', null, 'Gone'] })).toEqual(['default', 'armour', 'soul']);
    expect(itemTags(data, { base: 'Vaal Cuirass', rarity: 'normal', sockets: [] })).toEqual(['default', 'armour']);
  });

  it('gives none for a base the data does not have, and only the augments for a base without tags', () => {
    expect(itemTags(data, { base: 'Gone', rarity: 'normal', sockets: ['Warping'] })).toEqual([]);
    const bare: CoreBase = { name: 'Bare', itemClass: 'Body Armour', classFlags: ['ARMOUR'], maxSockets: 1, maxQuality: 20 };

    expect(itemTags({ ...data, items: { Bare: bare } }, { base: 'Bare', rarity: 'normal', sockets: ['Warping'] })).toEqual(['soul', 'armour']);
  });
});

describe('assembleItem: the modifiers a Vaal Cultivation Orb puts on a unique', () => {
  const ofVaal = { spawnWeights: [], tagIds: ['mutatedunique_vaal'] };
  const TETHER = ['TetherShield', 'TetherIntelligence', 'TetherLoss'];
  const data: AssembleData = {
    ...DATA,
    items: { ...DATA.items, Tether: { ...DATA.items['Tabula Rasa']!, origin: { id: 'Vaal' } }, Other: { ...DATA.items['Tabula Rasa']!, origin: { id: 'Ezomyte' } } },
    mods: {
      ...DATA.mods,
      ...Object.fromEntries(TETHER.map((id) => [id, affix('Unique', id, 1)])),
      ...Object.fromEntries(['Recovery', 'Degeneration', 'Third'].map((id) => [id, affix('Unique', id, 1, 10, 15, ofVaal)])),
    },
    uniques: ['Tether', 'Other'].map((unique) => ({ unique, base: 'Garment', explicits: TETHER.map((id) => ({ id })) })),
  };
  const tether = (...explicits: ExplicitMod[]): ItemParts => ({ unique: 'Tether', corrupted: true, explicits });
  const [shield, loss] = [mod('TetherShield'), mod('TetherLoss')];
  const own = [shield, mod('TetherIntelligence'), loss];

  it('puts each in the place of one of its own, wherever it is given', () => {
    expect(assembleItem(data, tether(shield, mod('Recovery', 11), loss)).explicits).toEqual([shield, mod('Recovery', 11), loss]);
    expect(assembleItem(data, tether(loss, shield, mod('Recovery', 11))).explicits).toEqual([shield, mod('Recovery', 11), loss]);
    expect(assembleItem(data, tether(mod('Recovery', 11), mod('Degeneration', 12), loss)).explicits).toEqual([mod('Recovery', 11), mod('Degeneration', 12), loss]);
  });

  it('adds one that replaced none of its own, as one in the place of a hidden modifier', () => {
    expect(assembleItem(data, tether(...own, mod('Recovery', 11))).explicits).toEqual([...own, mod('Recovery', 11)]);
  });

  it('refuses one on an item not corrupted, on a unique of another origin and on none', () => {
    expect(thrown({ ...tether(shield, mod('Recovery'), loss), corrupted: false }, data)).toEqual([{ part: 'explicit', index: 1, id: 'Recovery', problem: 'not-corrupted' }]);
    expect(thrown({ ...tether(shield, mod('Recovery'), loss), unique: 'Other' }, data)).toEqual([{ part: 'explicit', index: 1, id: 'Recovery', problem: 'not-in-definition' }]);
    expect(thrown(cuirass({ corrupted: true, explicits: [mod('Recovery')] }), data)).toEqual([{ part: 'explicit', index: 0, id: 'Recovery', problem: 'not-affix' }]);
  });

  it('refuses a third, one given twice, a value outside its roll and a mark it cannot have', () => {
    const again = mod('Recovery');

    expect(thrown(tether(shield, mod('Recovery'), mod('Degeneration'), mod('Third')), data)).toEqual([{ part: 'explicit', index: 3, id: 'Third', problem: 'limit' }]);
    expect(thrown(tether(shield, again, again, loss), data)).toEqual([{ part: 'explicit', index: 2, id: 'Recovery', problem: 'duplicate' }]);
    expect(thrown(tether(shield, mod('Recovery', 16), loss), data)).toEqual([{ part: 'explicit', index: 1, id: 'Recovery', problem: 'range' }]);
    expect(thrown(tether(shield, { ...mod('Recovery'), desecrated: true }, loss), data)).toEqual([{ part: 'explicit', index: 1, id: 'Recovery', problem: 'not-rare' }]);
  });

  it('counts the crafted ones together', () => {
    const crafted = (id: string): ExplicitMod => ({ ...mod(id), crafted: true });

    expect(assembleItem(data, tether(shield, crafted('Recovery'), loss)).explicits).toEqual([shield, crafted('Recovery'), loss]);
    expect(thrown(tether(crafted('Recovery'), crafted('Degeneration'), loss), data)).toEqual([{ part: 'explicit', index: 1, id: 'Degeneration', problem: 'limit' }]);
  });

  it('counts none that does not go on as one that replaced a modifier', () => {
    const missing = (...ids: string[]) => ids.map((id) => ({ part: 'explicit', id, problem: 'missing' }));

    expect(thrown(tether(mod('Recovery'), mod('Degeneration'), mod('Third')), data)).toEqual([{ part: 'explicit', index: 2, id: 'Third', problem: 'limit' }, ...missing(...TETHER)]);
    expect(thrown(tether(shield, mod('Recovery'), mod('Recovery')), data)).toEqual([
      { part: 'explicit', index: 2, id: 'Recovery', problem: 'duplicate' },
      ...missing('TetherIntelligence', 'TetherLoss'),
    ]);
  });

  it('takes one of Fists of Stone on them alone, and there no other that has such a one', () => {
    const hands: AssembleData = {
      ...data,
      items: { ...data.items, Garment: { ...data.items.Garment!, implicits: [] }, Fists: { ...data.items.Garment!, implicits: ['HandsImplicit'] } },
      mods: {
        ...data.mods,
        Implicit: affix('Unique', 'Implicit', 1),
        HandsImplicit: { ...affix('Unique', 'HandsImplicit', 1), transformedFrom: 'Implicit' },
        HandsRecovery: { ...affix('Suffix', 'HandsRecovery', 1, 10, 15, ofVaal), transformedFrom: 'Recovery' },
      },
    };
    const problems = (parts: ItemParts) => thrown(parts, hands).map(({ id, problem }) => `${id} ${problem}`);
    const onFists = (...explicits: ExplicitMod[]): ItemParts => ({ ...tether(...explicits), base: 'Fists' });

    expect(problems(tether(shield, mod('HandsRecovery'), loss))).toEqual(['HandsRecovery not-in-definition']);
    expect(problems(onFists(shield, mod('Recovery'), loss))).toEqual(['Recovery not-in-definition']);
    expect(assembleItem(hands, onFists(shield, mod('HandsRecovery'), loss)).explicits).toEqual([shield, mod('HandsRecovery'), loss]);
    // One without such a one stays as it is.
    expect(assembleItem(hands, onFists(shield, mod('Degeneration'), loss)).explicits).toEqual([shield, mod('Degeneration'), loss]);
  });

  it('asks for its own modifiers where it lacks more than were replaced: nothing says which those are', () => {
    expect(thrown(tether(mod('Recovery'), loss), data)).toEqual([
      { part: 'explicit', id: 'TetherShield', problem: 'missing' },
      { part: 'explicit', id: 'TetherIntelligence', problem: 'missing' },
    ]);
    // Without a Vaal one, those left out are at the top of their rolls, as before.
    expect(assembleItem(data, tether(loss)).explicits).toEqual([mod('TetherShield', 20), mod('TetherIntelligence', 20), loss]);
  });

  it('finds the same problems on an item already made', () => {
    const item = { ...assembleItem(data, tether(...own)), explicits: [shield, mod('Recovery', 11), loss] };
    const problems = (extra: object) => uniqueModProblems(data, { ...item, ...extra }).map(({ mod: id, problem }) => `${id} ${problem}`);

    expect(problems({})).toEqual([]);
    expect(problems({ corrupted: false })).toEqual(['Recovery not-corrupted', 'TetherIntelligence missing']);
    expect(problems({ unique: 'Other' })).toEqual(['Recovery not-in-definition', 'TetherIntelligence missing']);
    expect(problems({ explicits: [shield, mod('Recovery', 9), mod('Degeneration'), mod('Third')] })).toEqual(['Recovery out-of-range', 'Third limit']);
    expect(problems({ explicits: [mod('Recovery'), mod('Degeneration'), mod('Third')] })).toEqual(['Third limit', ...TETHER.map((id) => `${id} missing`)]);
    expect(problems({ explicits: [mod('Recovery'), mod('Recovery'), loss] })).toEqual(['Recovery duplicate', 'TetherShield missing', 'TetherIntelligence missing']);
    // A base the data lacks is read as none gloves turn into.
    expect(problems({ base: 'Gone' })).toEqual([]);
    expect(problems({ explicits: [mod('Recovery'), loss] })).toEqual(['TetherShield missing', 'TetherIntelligence missing']);
    expect(problems({ explicits: own, implicits: [mod('Recovery')] })).toEqual(['Recovery not-in-definition']);
  });

  it("keeps Hinekora's Lock on any item", () => {
    expect(assembleItem(DATA, cuirass({ hinekorasLock: true }))).toMatchObject({ hinekorasLock: true });
    expect(assembleItem(DATA, cuirass({ hinekorasLock: false }))).not.toHaveProperty('hinekorasLock');
    expect(assembleItem(DATA, cuirass({ hinekorasLock: true, sockets: ['Iron Rune'] }))).toMatchObject({ hinekorasLock: true, sockets: ['Iron Rune'] });
    expect(assembleItem(DATA, { unique: 'Tabula Rasa', hinekorasLock: true, jewels: [{ base: 'Ruby', rarity: 'magic' }] })).toMatchObject({ hinekorasLock: true, jewels: [{ base: 'Ruby' }, null] });
  });
});
