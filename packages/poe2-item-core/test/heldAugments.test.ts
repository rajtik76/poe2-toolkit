/** What the augments in an item's sockets do to it, the gear an item takes them as, and those a corrupted item keeps. */

import { describe, expect, it } from 'vitest';

import { affixLimits, assembleItem, augmentTags, craftedLimit, enchantLimits, heldProblem, itemAugmentSlots, ItemPartsError, itemTags, qualityLimit, socket, socketedAugments, socketProblem, withAugments } from '../src/index';
import type { AssembleData, AssembleMod, CoreAugment, CoreBase, ItemInstance, ItemParts } from '../src/index';

const base = (itemClass: string, classFlags: string[], maxSockets: number, extra: Partial<CoreBase> = {}): CoreBase => ({
  name: 'Base',
  itemClass,
  classFlags,
  maxSockets,
  maxQuality: 20,
  modDomain: 'Item',
  tags: ['default'],
  ...extra,
});

const augment = (slots: Record<string, [string[], string | null]>, extra: Partial<CoreAugment> = {}): CoreAugment => ({
  slotClasses: Object.fromEntries(Object.entries(slots).map(([slot, [classes]]) => [slot, classes])),
  slotFlags: Object.fromEntries(Object.entries(slots).map(([slot, [, flag]]) => [slot, flag])),
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
  ...extra,
});

const mod = (generationType: string, family: string, stat = `${family}_stat`, extra: Partial<AssembleMod> = {}): AssembleMod => ({
  domain: 'Item',
  generationType,
  group: family,
  level: 1,
  tier: null,
  spawnWeights: [{ tag: 'default', weight: 1 }],
  families: [family],
  rolls: [{ stat, min: 1, max: 1 }],
  ...extra,
});

const SHIELDS = ['TowerShield', 'Targe', 'CrestShield', 'Buckler'];
const ALL: Record<string, [string[], string | null]> = { 'All Equipment': [[], null] };
const once = { id: 'GenericLimit1', shared: false, count: 1, label: '1' };

const DATA: AssembleData = {
  items: {
    Bow: base('Bow', ['WEAPON'], 2, { socketCap: 4, width: 2, height: 4 }),
    Mace: base('One Hand Mace', ['WEAPON'], 1, { qualityCap: 30 }),
    Cuirass: base('Body Armour', ['ARMOUR'], 2, { socketCap: 4, width: 2, height: 3 }),
    Gloves: base('Gloves', ['ARMOUR'], 1, { socketCap: 3 }),
    Amulet: base('Amulet', ['JEWELLERY'], 0),
    Belt: base('Belt', ['JEWELLERY'], 0),
    Darkness: { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
    Glimpse: { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
    Strings: { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
    Headhunter: { name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
  },
  augments: {
    Serle: augment(ALL, { limit: once, socketBound: true, canSocketInCorruptedSanctified: false, effectStats: [{ slot: 'All Equipment', stats: [{ stat: 'local_maximum_suffixes_allowed_+', value: 1 }] }] }),
    Astrid: augment(ALL, { socketBound: true, canSocketInCorruptedSanctified: false, effectStats: [{ slot: 'All Equipment', stats: [{ stat: 'local_can_have_additional_crafted_mods', value: 1 }] }] }),
    Grit: augment({ 'One Hand Maces': [['One Hand Mace'], null] }, { effectStats: [{ slot: 'One Hand Maces', stats: [{ stat: 'local_maximum_quality_is_%', value: 40 }] }] }),
    Cadigan: augment({ Gloves: [['Gloves'], null] }, { effectStats: [{ slot: 'Gloves', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }] }),
    Medved: augment({ 'Body Armours': [['Body Armour'], null] }, { canSocketInCorruptedSanctified: false, itemTags: [{ slot: 'Body Armours', tags: ['soul'] }] }),
    Retaliation: augment({ Shields: [SHIELDS, null] }, { type: 'Rune' }),
    // An idol of two exclusive kinds of shield, and of a helmet.
    Greust: augment({ 'Parrying Shields': [['Buckler', 'Targe'], null], 'Other Shields': [['TowerShield', 'CrestShield'], null], Helmets: [['Helmet'], null] }, { type: 'Idol' }),
    Body: augment({ 'Martial Weapon': [[], 'WEAPON'], Armour: [[], 'ARMOUR'] }, { type: 'Rune' }),
    Zalatl: augment({ 'Martial Weapon': [[], 'WEAPON'], Helmets: [['Helmet'], null] }, { type: 'Soul Core' }),
    HelmetRune: augment({ Helmets: [['Helmet'], null] }, { type: 'Rune' }),
    Untyped: augment({ Helmets: [['Helmet'], null] }),
  },
  mods: {
    ...Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map((id) => [`Suffix${id}`, mod('Suffix', id)])),
    Soul: mod('Prefix', 'Soul', 'soul_stat', { spawnWeights: [{ tag: 'soul', weight: 1 }, { tag: 'default', weight: 0 }] }),
    AsShield: mod('Unique', 'AsShield', 'local_item_benefit_socketable_as_if_shield'),
    AsNothing: mod('Unique', 'AsNothing', 'local_item_benefit_socketable_as_if_hat'),
    AlsoHelmet: mod('Unique', 'AlsoHelmet', 'local_soul_core_gain_benefits_from_helmet_as_well'),
    Chaotic: mod('Unique', 'Chaotic', 'local_item_allow_modification_while_corrupted'),
    ...Object.fromEntries(['A', 'B', 'C'].map((id) => [`Corruption${id}`, mod('Corrupted', `Corruption${id}`)])),
    ...Object.fromEntries(['A', 'B', 'C'].map((id) => [`SpecialCorruption${id}`, mod('Unique', `Special${id}`, `special_${id}`, { spawnWeights: [] })])),
    ...Object.fromEntries(['', '2', '3', '4'].map((n) => [`GrantedPassive${n}`, mod('Unique', `GrantedPassive${n}`, `mod_granted_passive_hash${n && `_${n}`}`)])),
    MoreInstilled: mod('Unique', 'MoreInstilled', 'local_item_can_have_x_additional_enchantments', { rolls: [{ stat: 'local_item_can_have_x_additional_enchantments', min: 3, max: 3 }] }),
    Steals: mod('Unique', 'Steals', 'gain_rare_monster_mods_on_kill_ms'),
    HeadhunterCorruptionRandomShrineMod: mod('Unique', 'Shrine', 'headhunter_corruption_mod_index_X_into_random_shrine_mod', { spawnWeights: [] }),
  },
  uniques: [
    { unique: 'Darkness', base: 'Belt', sockets: 2, explicits: [{ id: 'AsShield' }] },
    { unique: 'Glimpse', base: 'Cuirass', explicits: [{ id: 'Chaotic' }] },
    { unique: 'Strings', base: 'Amulet', explicits: [{ id: 'MoreInstilled' }] },
    { unique: 'Headhunter', base: 'Belt', explicits: [{ id: 'Steals' }] },
  ],
};

const value = (id: string) => ({ id, values: [1] });
const item = (of: string, extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: of, rarity: 'rare', sockets: [null, null], ...extra });

/** The problems the parts are thrown with, as "part index problem". */
function problems(parts: ItemParts): string[] {
  try {
    assembleItem(DATA, parts);
  } catch (error) {
    if (error instanceof ItemPartsError) {
      return error.problems.map(({ part, index, problem }) => [part, index, problem].filter((each) => each !== undefined).join(' '));
    }

    throw error;
  }

  return [];
}

describe("an augment's effect on the item's limits", () => {
  const suffixes = ['SuffixA', 'SuffixB', 'SuffixC', 'SuffixD', 'SuffixE'].map(value);

  it("allows a fourth suffix with Serle's Triumph in a socket, not a fifth, nor one without it", () => {
    expect(affixLimits(DATA, item('Bow', { sockets: ['Serle', null] }), 'rare')).toEqual({ prefixes: 3, suffixes: 4 });
    expect(problems({ base: 'Bow', rarity: 'rare', explicits: suffixes.slice(0, 4), sockets: ['Serle', null] })).toEqual([]);
    expect(problems({ base: 'Bow', rarity: 'rare', explicits: suffixes, sockets: ['Serle', null] })).toEqual(['explicit 4 limit']);
    expect(problems({ base: 'Bow', rarity: 'rare', explicits: suffixes.slice(0, 4) })).toEqual(['explicit 3 limit']);
  });

  it('counts none of an augment the item does not keep', () => {
    expect(problems({ base: 'Bow', rarity: 'rare', explicits: suffixes.slice(0, 4), sockets: [null, null, 'Serle'] })).toEqual(['socket 2 limit', 'explicit 3 limit']);
  });

  it("allows a second crafted mod with Astrid's Creativity in a socket, not a third, nor one without it", () => {
    const crafted = suffixes.slice(0, 3).map((each) => ({ ...each, crafted: true }));
    const bow = { base: 'Bow', rarity: 'rare' } as const;

    expect(craftedLimit(DATA, item('Bow'))).toBe(1);
    expect(craftedLimit(DATA, item('Bow', { sockets: ['Astrid', null] }))).toBe(2);
    expect(craftedLimit(DATA, item('Nothing'))).toBe(0);
    expect(problems({ ...bow, explicits: crafted.slice(0, 2), sockets: ['Astrid', null] })).toEqual([]);
    expect(problems({ ...bow, explicits: crafted, sockets: ['Astrid', null] })).toEqual(['explicit 2 limit']);
    expect(problems({ ...bow, explicits: crafted.slice(0, 2) })).toEqual(['explicit 1 limit']);
    // A socket the bow does not have holds no rune; a mod not crafted beside the two is no problem of theirs.
    expect(problems({ ...bow, explicits: [...crafted.slice(0, 2), value('SuffixC')], sockets: [null, null, 'Astrid'] })).toEqual(['socket 2 limit', 'explicit 1 limit']);
  });

  it("takes a mace's quality to what Legacy of Serle's Grit sets", () => {
    expect(qualityLimit(DATA, item('Mace', { sockets: ['Grit'] }))).toBe(40);
    // On another base its slot does not apply.
    expect(qualityLimit(DATA, item('Bow', { sockets: ['Grit'] }))).toBe(20);
    expect(problems({ base: 'Mace', quality: 40, sockets: ['Grit'] })).toEqual([]);
    expect(problems({ base: 'Mace', quality: 40 })).toEqual(['quality limit']);
  });
});

describe('itemAugmentSlots', () => {
  const slots = (of: ItemInstance, name: string) => itemAugmentSlots(DATA, of, DATA.augments[name]!);
  const darkness = item('Belt', { rarity: 'unique', unique: 'Darkness', explicits: [value('AsShield')] });
  const splendour = item('Cuirass', { rarity: 'unique', explicits: [value('AlsoHelmet')] });

  it('takes augments as the gear a mod says in place of its own: Darkness Enthroned as a shield', () => {
    expect(slots(darkness, 'Retaliation')).toEqual(['Shields']);
    expect(slots(darkness, 'Body')).toEqual(['Armour']);
    expect(slots(item('Belt'), 'Body')).toEqual([]);
    expect(assembleItem(DATA, { unique: 'Darkness', sockets: ['Retaliation', 'Body'] }).sockets).toEqual(['Retaliation', 'Body']);
    expect(socketedAugments(DATA, { ...darkness, sockets: ['Retaliation', 'Body'] }).augmentSlots).toEqual(['Shields', 'Armour']);
  });

  it('takes no slot of one kind of shield alone: the data does not say which it is', () => {
    expect(slots(darkness, 'Greust')).toEqual([]);
    expect(problems({ unique: 'Darkness', sockets: ['Greust'] })).toEqual(['socket 0 slot']);
  });

  it("gives each augment its own slots: a soul core's gear is no idol's", () => {
    expect(socketedAugments(DATA, { ...splendour, sockets: ['Zalatl', 'Body'] }).augments.map((each) => each.slots)).toEqual([['Helmets'], ['Armour']]);
  });

  it('takes soul cores alone as the gear a mod adds, beside its own', () => {
    expect(slots(splendour, 'Zalatl')).toEqual(['Helmets']);
    expect(slots(splendour, 'Body')).toEqual(['Armour']);
    expect([slots(splendour, 'HelmetRune'), slots(splendour, 'Untyped')]).toEqual([[], []]);
    expect(slots(item('Cuirass'), 'Zalatl')).toEqual([]);
  });

  it('has none for a base the data lacks, and throws for gear it does not know', () => {
    expect(slots(item('Nothing'), 'Body')).toEqual([]);
    expect(() => slots(item('Belt', { explicits: [value('AsNothing')] }), 'Body')).toThrow('hat');
  });
});

describe('an augment that does not go in a corrupted item', () => {
  const medved: ItemParts = { base: 'Cuirass', rarity: 'rare', explicits: [value('Soul')], sockets: ['Medved', 'Body'] };

  it('stays in one corrupted or sanctified after it went in, its mods with it', () => {
    expect(assembleItem(DATA, { ...medved, corrupted: true })).toMatchObject({ corrupted: true, sockets: ['Medved', 'Body'], explicits: [value('Soul')] });
    expect(problems({ ...medved, sanctified: true })).toEqual([]);
    expect(withAugments(DATA, item('Cuirass', { corrupted: true }), ['Medved', null]).sockets).toEqual(['Medved', null]);
  });

  it('does not go in one now', () => {
    expect(heldProblem(DATA, item('Cuirass', { corrupted: true }), 0, 'Medved')).toBeNull();
    expect(socketProblem(DATA, item('Cuirass', { corrupted: true }), 0, 'Medved')).toBe('corrupted');
    expect(() => socket(DATA, item('Cuirass', { corrupted: true }), 0, 'Medved')).toThrow('corrupted');
  });

  it('is in no more sockets than the item had before', () => {
    expect(problems({ base: 'Bow', corrupted: true, sockets: ['Astrid', 'Astrid', 'Body'] })).toEqual([]);
    expect(problems({ base: 'Bow', corrupted: true, sockets: ['Astrid', 'Astrid', 'Astrid'] })).toEqual(['socket 2 corrupted']);
    // Its own limit holds all the same.
    expect(problems({ base: 'Bow', corrupted: true, sockets: ['Serle', 'Serle'] })).toEqual(['socket 1 limit']);
  });
});

describe('an augment in a corrupted unique without a definition', () => {
  it('is told by the sockets the unique has, less the one corruption may have added', () => {
    const unique = item('Gloves', { rarity: 'unique', unique: 'Unknown', corrupted: true, sockets: ['Astrid', null, null] });

    expect(heldProblem(DATA, { ...unique, base: 'Cuirass' }, 1, 'Medved')).toBeNull();
    expect(heldProblem(DATA, { ...unique, base: 'Cuirass', sockets: ['Astrid', 'Astrid', null] }, 2, 'Medved')).toBe('corrupted');
    // Sanctifying adds no socket.
    expect(heldProblem(DATA, { ...unique, base: 'Cuirass', corrupted: false, sanctified: true, sockets: ['Astrid', 'Astrid', null] }, 2, 'Medved')).toBeNull();
  });
});

describe('enchantLimits', () => {
  const notables = (...ids: string[]) => ids.map((n) => ({ id: `GrantedPassive${n}`, values: [100] }));

  it('is two notables on what can be instilled, more where a mod allows, two of a corruption on a corrupted item', () => {
    expect(enchantLimits(DATA, item('Amulet'))).toEqual({ instilled: 2, corruptions: 0 });
    expect(enchantLimits(DATA, item('Amulet', { corrupted: true, explicits: [{ id: 'MoreInstilled', values: [3] }] }))).toEqual({ instilled: 4, corruptions: 2 });
    expect(enchantLimits(DATA, item('Cuirass', { corrupted: true }))).toEqual({ instilled: 0, corruptions: 2 });
    expect(enchantLimits(DATA, item('Cuirass', { corrupted: true, explicits: [value('Chaotic')] }))).toEqual({ instilled: 0, corruptions: 8 });
    expect(enchantLimits(DATA, item('Nothing', { corrupted: true }))).toEqual({ instilled: 0, corruptions: 0 });
  });

  it('is kept by assembleItem, each kind on its own', () => {
    const three = ['CorruptionA', 'CorruptionB', 'CorruptionC'].map(value);

    expect(problems({ base: 'Amulet', corrupted: true, enchants: [...notables(''), ...three.slice(0, 2)] })).toEqual([]);
    expect(problems({ base: 'Amulet', corrupted: true, enchants: [...notables('', '2'), ...three] })).toEqual(['enchant 4 limit']);
    expect(problems({ base: 'Amulet', enchants: notables('', '2', '3') })).toEqual(['enchant 2 limit']);
    expect(problems({ unique: 'Strings', enchants: notables('', '2', '3', '4') })).toEqual([]);
  });

  it("lets Glimpse of Chaos have its own corruptions, past two, and no other item one", () => {
    const special = ['SpecialCorruptionA', 'SpecialCorruptionB', 'SpecialCorruptionC'].map(value);

    expect(problems({ unique: 'Glimpse', corrupted: true, enchants: special })).toEqual([]);
    expect(problems({ base: 'Cuirass', corrupted: true, enchants: special.slice(0, 1) })).toEqual(['enchant 0 not-on-base']);
  });
});

describe('the tags of augments', () => {
  it('gives those of the slots that apply, each once', () => {
    expect(augmentTags(DATA.augments, DATA.items.Cuirass!, ['Medved', 'Medved', 'Body', 'Nothing', null])).toEqual(['soul']);
    expect(augmentTags(DATA.augments, DATA.items.Bow!, ['Medved'])).toEqual([]);
    expect(itemTags(DATA, item('Cuirass', { sockets: ['Medved'] }))).toEqual(['default', 'soul']);
  });
});

describe("Headhunter's own corruptions", () => {
  const enchants = [value('HeadhunterCorruptionRandomShrineMod')];

  it('go on a corrupted item that steals modifiers, on no other', () => {
    expect(problems({ unique: 'Headhunter', corrupted: true, enchants })).toEqual([]);
    expect(problems({ unique: 'Headhunter', enchants })).toEqual(['enchant 0 not-corrupted']);
    expect(problems({ base: 'Belt', corrupted: true, enchants })).toEqual(['enchant 0 not-on-base']);
  });
});
