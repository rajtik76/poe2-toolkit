/** The items worn, by the rules, on a small panel: two weapon sets, a third, a helmet, a belt, a life flask, charms, a third ring. */

import type { ItemInstance } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { charmSlots, equipmentOffHandRules, shownSlots, slotTakes, wornEquipment } from '../src/index';
import type { DollItem, DollSlot, Equipment, OffHandRule, PaperdollCoreData, WornOptions, WornSlot } from '../src/index';

const charm = (id: string): DollSlot => ({ id, inventoryType: 'Flask', itemClasses: ['UtilityFlask'], locked: {} });

const SLOTS: DollSlot[] = [
  { id: 'Helm1', inventoryType: 'Helm' },
  { id: 'Weapon1', inventoryType: 'Weapon', weaponSet: 1 },
  { id: 'Offhand1', inventoryType: 'Offhand', weaponSet: 1 },
  { id: 'Belt1', inventoryType: 'Belt' },
  { id: 'Weapon2', inventoryType: 'Weapon', weaponSet: 2 },
  { id: 'Offhand2', inventoryType: 'Offhand', weaponSet: 2 },
  { id: 'Weapon3', inventoryType: 'Weapon', weaponSet: 3, unlockable: true },
  { id: 'LifeFlask', inventoryType: 'Flask', itemClasses: ['LifeFlask'] },
  charm('Charm1'),
  charm('Charm2'),
  charm('Charm3'),
  { id: 'Ring3', inventoryType: 'Ring', unlockable: true },
  ...['Charm4', 'Charm5', 'Charm6'].map((id) => ({ ...charm(id), unlockable: true as const })),
  ...['IncursionArmLeft', 'IncursionArmRight'].map((id) => ({ id, inventoryType: 'IncursionArm', unlockable: true as const, wornOnly: true as const })),
];

const base = (inventoryType: string | null, width: number | null, height: number | null, more: Partial<DollItem> = {}): DollItem => ({
  itemClass: null,
  inventoryType,
  classFlags: [],
  width,
  height,
  icon: null,
  implicits: [],
  ...more,
});

const DATA: PaperdollCoreData = {
  layout: { slots: SLOTS },
  items: {
    'Iron Hat': base('Helm', 2, 2, { icon: 'Hat.dds' }),
    Dagger: base('Weapon', 1, 3, { classFlags: ['ONE_HAND', 'WEAPON'], icon: 'Dagger.dds' }),
    Bow: base('Weapon', 2, 4, { classFlags: ['WEAPON'], icon: 'Bow.dds' }),
    Buckler: base('Offhand', 2, 2, { icon: 'Buckler.dds' }),
    Spear: base('Weapon', 1, 4, { itemClass: 'Spear', classFlags: ['ONE_HAND', 'MELEE', 'WEAPON'] }),
    Mace: base('Weapon', 1, 3, { itemClass: 'One Hand Mace', classFlags: ['ONE_HAND', 'MELEE', 'WEAPON'] }),
    Flail: base('Weapon', 2, 3, { itemClass: 'Flail', classFlags: ['ONE_HAND', 'MELEE', 'WEAPON'] }),
    Claw: base('Weapon', 2, 2, { itemClass: 'Claw', classFlags: ['ONE_HAND', 'MELEE', 'WEAPON'] }),
    // A helmet bigger than its slot: its art and sockets drawn at half size.
    'Tall Hat': base('Helm', 2, 4),
    // A base with no size of its own, and one with no class flags: one cell, a slot of its type only.
    Odd: base('Weapon', null, null, { classFlags: null }),
    'Gold Ring': base('Ring', 1, 1),
    'Rawhide Belt': base('Belt', 2, 1, { implicits: ['FlaskLife', 'CharmSlots3', 'Gone'] }),
    'Life Flask': base('Flask', 1, 2, { itemClass: 'LifeFlask' }),
    'Mana Flask': base('Flask', 1, 2, { itemClass: 'ManaFlask' }),
    'Plain Flask': base('Flask', 1, 2),
    'Thawing Charm': base('Flask', 1, 1, { itemClass: 'UtilityFlask', icon: 'Charm.dds' }),
    'Combat Arm': base('IncursionArm', 1, 1),
    // Two-handed weapons, and what goes beside them by a passive's leave.
    Greatsword: base('Weapon', 2, 4, { itemClass: 'Two Hand Sword', classFlags: ['MELEE', 'WEAPON'], twoHanded: true, icon: 'Greatsword.dds' }),
    'Long Bow': base('Weapon', 2, 4, { itemClass: 'Bow', classFlags: ['WEAPON'], twoHanded: true, icon: 'LongBow.dds' }),
    Talisman: base('Weapon', 2, 4, { itemClass: 'Talisman', twoHanded: true }),
    Staff: base('Weapon', 2, 4, { itemClass: 'Staff', twoHanded: true }),
    Quiver: base('Offhand', 2, 3, { itemClass: 'Quiver', classFlags: ['OFF_HAND'] }),
    Wand: base('Weapon', 1, 3, { itemClass: 'Wand', classFlags: ['ONE_HAND'] }),
    Sceptre: base('Weapon', 1, 3, { itemClass: 'Sceptre', classFlags: ['ONE_HAND'] }),
    Focus: base('Offhand', 2, 2, { itemClass: 'Focus', classFlags: ['OFF_HAND', 'ARMOUR'] }),
    // A unique: its own art, its base's size and slot.
    'Crown of Eyes': base(null, null, null, { classFlags: null, icon: 'Crown.dds' }),
  },
  mods: {
    OneHanded: { rolls: [{ stat: 'can_wield_2h_axe_sword_mace_in_one_hand', min: 1, max: 1 }] },
    GiantsBlood: { rolls: [{ stat: 'keystone_giants_blood', min: 1, max: 1 }] },
    FlaskLife: { rolls: [{ stat: 'flask_life_recovery_+%', min: 10, max: 20 }] },
    CharmSlots3: { rolls: [{ stat: 'local_charm_slots', min: 1, max: 3 }] },
    MoreCharms: { rolls: [{ stat: 'base_life', min: 5, max: 9 }, { stat: 'local_charm_slots', min: 1, max: 1 }] },
    BeltCharm: { rolls: [{ stat: 'local_additional_charm_slots', min: 1, max: 1 }] },
    GlobalCharm: { rolls: [{ stat: 'num_charm_slots', min: 1, max: 1 }] },
  },
  augments: {
    'Rune of Liberation': { slotClasses: { Helmets: ['Helmet'] }, slotFlags: { Helmets: null }, effectStats: [{ slot: 'Helmets', stats: [{ stat: 'num_charm_slots', value: 1 }] }] },
  },
};

const item = (name: string, sockets: (string | null)[] = [], more: Partial<ItemInstance> = {}): ItemInstance => ({ base: name, rarity: 'rare', sockets, ...more });
const slotIn = (equipment: Equipment, id: string, options?: WornOptions): WornSlot => wornEquipment(DATA, equipment, options).slots.find((slot) => slot.id === id)!;

describe('wornEquipment', () => {
  it('gives every slot of the character, empty, the charm slots locked without a belt', () => {
    const { slots, unshown } = wornEquipment(DATA, {});

    expect(slots.map((slot) => slot.id)).toEqual(['Helm1', 'Weapon1', 'Offhand1', 'Belt1', 'Weapon2', 'Offhand2', 'LifeFlask', 'Charm1', 'Charm2', 'Charm3']);
    expect(slots[0]).toEqual({ id: 'Helm1', worn: null, problem: null, locked: false, ghost: null, blocked: false });
    expect(slots[1]!.weaponSet).toBe(1);
    expect(slots.filter((slot) => slot.locked).map((slot) => slot.id)).toEqual(['Charm1', 'Charm2', 'Charm3']);
    expect(unshown).toEqual([]);
  });

  it('gives the third weapon set and the third ring to a character that has them, else lists their items', () => {
    const equipment = { Weapon3: item('Dagger'), Ring3: item('Iron Hat'), Nope: item('Iron Hat'), Helm1: item('Iron Hat'), Ring1: undefined };

    expect(wornEquipment(DATA, equipment).unshown).toEqual([
      { slot: 'Weapon3', item: equipment.Weapon3, reason: 'not-unlocked' },
      { slot: 'Ring3', item: equipment.Ring3, reason: 'not-unlocked' },
      { slot: 'Nope', item: equipment.Nope, reason: 'no-slot' },
    ]);
    expect(slotIn(equipment, 'Weapon3', { weaponSets: 3 }).worn?.item).toBe(equipment.Weapon3);
    expect(slotIn(equipment, 'Ring3', { thirdRing: true }).problem).toBe('slot');
  });

  it("gives an item with its base's data and its art", () => {
    const hat = item('Iron Hat');

    expect(slotIn({ Helm1: hat }, 'Helm1').worn).toEqual({ item: hat, base: DATA.items['Iron Hat'], image: 'Hat.dds' });
    expect(slotIn({ Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes' }) }, 'Helm1').worn).toMatchObject({ base: DATA.items['Iron Hat'], image: 'Crown.dds' });
  });

  it("takes the art an option of a unique's definition picks, its own where the option picks none or one it lacks", () => {
    const defined: PaperdollCoreData = {
      ...DATA,
      items: { ...DATA.items, 'Crown of Eyes': base(null, null, null, { icon: 'Crown.dds', variants: [{ icon: 'Crown.dds' }, { icon: 'CrownOpen.dds' }] }) },
      uniques: [
        {
          unique: 'Crown of Eyes',
          base: 'Iron Hat',
          explicits: [],
          choices: [{ id: 'eye', label: 'Eye', options: [{ id: 'shut', label: 'Shut' }, { id: 'open', label: 'Open', variant: 1 }, { id: 'odd', label: 'Odd', variant: 5 }] }],
        },
      ],
    };
    const crown = (eye: string, data = defined) => wornEquipment(data, { Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes', picks: { eye } }) }).slots[0]!;

    expect([crown('open'), crown('shut'), crown('odd')].map((slot) => slot.worn?.image)).toEqual(['CrownOpen.dds', 'Crown.dds', 'Crown.dds']);
    // Picks its definition no longer offers.
    expect(crown('gone')).toMatchObject({ worn: null, problem: 'unknown' });
    // A unique entry without variants: its own art.
    expect(crown('open', { ...defined, items: DATA.items }).worn?.image).toBe('Crown.dds');
  });

  it("takes the row of its base's name an item names; not one there is not", () => {
    const row = { ...base('Helm', 2, 2, { icon: 'HatIce.dds' }), id: 'IronHat2' };
    const data = { ...DATA, items: { ...DATA.items, 'Iron Hat': { ...DATA.items['Iron Hat']!, baseVariants: [row] } } };
    const hat = (baseVariant: string) => wornEquipment(data, { Helm1: item('Iron Hat', [], { baseVariant }) }).slots[0]!;

    expect(hat('IronHat2').worn).toMatchObject({ base: row, image: 'HatIce.dds' });
    expect(hat('IronHat9').problem).toBe('unknown');
  });

  it('says why an item is not worn', () => {
    const equipment = {
      Helm1: item('Nothing'),
      Belt1: item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }] }),
      Weapon1: item('Iron Hat', [], { unique: 'Nowhere' }),
      Offhand1: item('Bow'),
      LifeFlask: item('Mana Flask'),
      Charm1: item('Thawing Charm'),
      Charm2: item('Thawing Charm'),
    };

    expect(Object.keys(equipment).map((id) => [id, slotIn(equipment, id).problem, slotIn(equipment, id).worn !== null])).toEqual([
      ['Helm1', 'unknown', false],
      ['Belt1', null, true],
      ['Weapon1', 'unknown', false],
      ['Offhand1', 'slot', false],
      ['LifeFlask', 'slot', false],
      ['Charm1', null, true],
      ['Charm2', 'locked', false],
    ]);
  });

  it('opens no charm slot for an item in the belt slot that is no belt', () => {
    expect(slotIn({ Belt1: item('Iron Hat') }, 'Charm1').locked).toBe(true);
  });

  it('has no main hand for an off hand whose set has no weapon slot', () => {
    const data = { ...DATA, layout: { slots: SLOTS.filter((slot) => slot.id !== 'Weapon1') } };

    expect(wornEquipment(data, { Weapon1: item('Greatsword') }).slots.find((slot) => slot.id === 'Offhand1')?.ghost).toBeNull();
  });
});

describe('shownSlots, and the slots an app asks for', () => {
  const Belt1 = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [2] }] });
  const special = (ids: string[]) => ids.filter((id) => /Charm|Incursion|3$/.test(id));

  it("shows the charm slots past the third once a fourth is opened, and a limb's slot while it holds an item", () => {
    expect(special(shownSlots(DATA, { Belt1 }))).toEqual(['Charm1', 'Charm2', 'Charm3']);
    expect(special(shownSlots(DATA, { Belt1 }, { charmSlots: 1 }))).toEqual(['Charm1', 'Charm2', 'Charm3']);
    expect(special(shownSlots(DATA, { Belt1 }, { charmSlots: 2, thirdRing: true }))).toEqual(['Charm1', 'Charm2', 'Charm3', 'Ring3', 'Charm4', 'Charm5', 'Charm6']);

    const { slots } = wornEquipment(DATA, { Belt1, Charm4: item('Thawing Charm'), Charm5: item('Thawing Charm'), IncursionArmRight: item('Combat Arm') }, { charmSlots: 2 });

    expect(slots.filter(({ id }) => /Charm[4-6]|Incursion/.test(id)).map(({ id, worn, problem, locked }) => [id, worn?.item.base ?? null, problem, locked])).toEqual([
      ['Charm4', 'Thawing Charm', null, false],
      ['Charm5', null, 'locked', true],
      ['Charm6', null, null, true],
      ['IncursionArmRight', 'Combat Arm', null, false],
    ]);
  });

  it("shows no limb's slot for an item that is no limb, but where the app asks for it", () => {
    const equipment = { IncursionArmLeft: item('Iron Hat'), IncursionArmRight: item('Nothing') };

    expect(special(shownSlots(DATA, equipment)).filter((id) => id.startsWith('Incursion'))).toEqual([]);
    expect(wornEquipment(DATA, equipment).unshown.map(({ slot, reason }) => [slot, reason])).toEqual([['IncursionArmLeft', 'not-unlocked'], ['IncursionArmRight', 'not-unlocked']]);
    expect(wornEquipment(DATA, equipment, { slots: ['IncursionArmLeft'] }).slots.map(({ id, problem }) => [id, problem])).toEqual([['IncursionArmLeft', 'slot']]);
  });

  it('shows the slots asked for in place of them, and opens none by it', () => {
    const equipment = { Belt1, Charm3: item('Thawing Charm'), Charm4: item('Thawing Charm'), Ring3: item('Gold Ring', [], { explicits: [{ id: 'GlobalCharm', values: [1] }] }) };
    const slots = ['Charm3', 'Charm4', 'Ring3', 'IncursionArmLeft', 'Nowhere'];
    const worn = wornEquipment(DATA, equipment, { slots });

    // The ring the character has no slot for is not worn, so its charm slot is not opened.
    expect(worn.slots.map(({ id, problem, locked }) => [id, problem, locked])).toEqual([
      ['Charm3', 'locked', true],
      ['Ring3', 'locked', true],
      ['Charm4', 'locked', true],
      ['IncursionArmLeft', null, false],
    ]);
    // What the character has that the app left out, and what it has not.
    expect(worn.unshown.map(({ slot, reason }) => [slot, reason])).toEqual([['Belt1', 'not-shown']]);
    expect(wornEquipment(DATA, equipment).unshown.map(({ slot, reason }) => [slot, reason])).toEqual([['Charm4', 'not-unlocked'], ['Ring3', 'not-unlocked']]);
    // The app's list changes nothing of what the game would show.
    expect(shownSlots(DATA, equipment, { slots })).toEqual(shownSlots(DATA, equipment));
  });
});

describe('charmSlots', () => {
  it("counts a belt's charm slots: its implicit as rolled, else at the top of its range", () => {
    expect(charmSlots(DATA, item('Rawhide Belt'))).toBe(3);
    expect(charmSlots(DATA, item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [2] }] }))).toBe(2);
  });

  it('adds the charm slots of its explicits, as rolled or at the top of their range', () => {
    const belt = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }], explicits: [{ id: 'MoreCharms', values: [7] }, { id: 'Unknown', values: [1] }] });

    expect(charmSlots(DATA, belt)).toBe(2);
    expect(charmSlots(DATA, { ...belt, explicits: [{ id: 'MoreCharms', values: [7, 1] }] })).toBe(2);
    // An enchantment's too.
    expect(charmSlots(DATA, { ...belt, enchants: [{ id: 'MoreCharms', values: [7, 1] }] })).toBe(3);
  });

  it('counts "Has +1 Charm Slot" and "+1 Charm Slot" too, 6 slots at most, all the panel holds', () => {
    const belt = (...ids: string[]) => item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }], explicits: ids.map((id) => ({ id, values: [1] })) });

    expect([belt(), belt('BeltCharm'), belt('GlobalCharm'), belt('BeltCharm', 'GlobalCharm', 'MoreCharms'), belt(...Array<string>(9).fill('GlobalCharm'))].map((one) => charmSlots(DATA, one))).toEqual([1, 2, 2, 4, 6]);
  });

  it('opens the slots other items and passives add, an item its slot does not take aside', () => {
    const opened = (equipment: Equipment, options?: WornOptions) => wornEquipment(DATA, equipment, options).slots.filter(({ id, locked }) => id.startsWith('Charm') && !locked).length;
    const Belt1 = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }] });
    const more = { explicits: [{ id: 'GlobalCharm', values: [1] }] };

    expect(opened({ Belt1 })).toBe(1);
    expect(opened({ Belt1, Helm1: item('Iron Hat', [], more) })).toBe(2);
    // A belt's own "Has +1 Charm Slot" is the belt's alone.
    expect(opened({ Belt1, Helm1: item('Iron Hat', [], { explicits: [{ id: 'BeltCharm', values: [1] }] }) })).toBe(1);
    expect(opened({ Belt1, Helm1: item('Dagger', [], more), LifeFlask: item('Nothing', [], more) })).toBe(1);
    // Nor one the character does not wear: in a slot not unlocked, or an off hand its main hand blocks.
    const ring = item('Gold Ring', [], more);
    const shield = item('Buckler', [], more);
    expect([opened({ Belt1, Ring3: ring }), opened({ Belt1, Ring3: ring }, { thirdRing: true })]).toEqual([1, 2]);
    expect([opened({ Belt1, Weapon1: item('Greatsword'), Offhand1: shield }), opened({ Belt1, Weapon1: item('Mace'), Offhand1: shield })]).toEqual([1, 2]);
    expect(opened({ Belt1 }, { charmSlots: 1 })).toBe(2);
    expect(opened({ Belt1, Helm1: item('Iron Hat', [], more) }, { charmSlots: 5 })).toBe(6);
  });

  it('opens those the augments of a worn item add, for the slots of theirs that apply', () => {
    const data = { ...DATA, items: { ...DATA.items, Hood: base('Helm', 2, 2, { itemClass: 'Helmet' }) } };
    const Belt1 = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }] });
    const opened = (of: PaperdollCoreData, Helm1: ItemInstance) => wornEquipment(of, { Belt1, Helm1 }).slots.filter(({ id, locked }) => id.startsWith('Charm') && !locked).length;

    expect(opened(data, item('Hood', ['Rune of Liberation', null]))).toBe(2);
    expect(opened(data, item('Hood', [null]))).toBe(1);
    // An item none of the augment's slots applies to, and data without the augments.
    expect(opened(data, item('Iron Hat', ['Rune of Liberation']))).toBe(1);
    expect(opened({ layout: data.layout, items: data.items, mods: data.mods }, item('Hood', ['Rune of Liberation']))).toBe(1);
  });

  it('counts the weapon set that adds the most, not the sets together', () => {
    const Belt1 = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }] });
    const more = { explicits: [{ id: 'GlobalCharm', values: [1] }] };
    const opened = (equipment: Equipment) => wornEquipment(DATA, { Belt1, ...equipment }).slots.filter(({ id, locked }) => id.startsWith('Charm') && !locked).length;

    expect(opened({ Weapon1: item('Mace', [], more), Weapon2: item('Mace', [], more) })).toBe(2);
    expect(opened({ Weapon2: item('Mace', [], more) })).toBe(2);
    expect(opened({ Weapon1: item('Mace', [], more), Offhand1: item('Buckler', [], more) })).toBe(3);
  });

  it('opens none without a belt, or for one the data does not have', () => {
    expect(charmSlots(DATA, undefined)).toBe(0);
    expect(charmSlots(DATA, item('Nothing'))).toBe(0);
    // A name of the prototype's is none, nor a mod of one.
    expect(charmSlots(DATA, item('toString'))).toBe(0);
    expect(charmSlots(DATA, item('Rawhide Belt', [], { explicits: [{ id: 'constructor', values: [1] }] }))).toBe(3);
    expect(slotIn({ Helm1: item('toString') }, 'Helm1').problem).toBe('unknown');
  });
});

describe('slotTakes', () => {
  it("takes an item of the slot's type and class, and a one-hand weapon in the off hand", () => {
    expect(slotTakes(DATA, 'Offhand1', item('Dagger'))).toBe(true);
    expect(slotTakes(DATA, 'Offhand1', item('Buckler'))).toBe(true);
    expect(slotTakes(DATA, 'Offhand1', item('Bow'))).toBe(false);
    expect(slotTakes(DATA, 'Offhand1', item('Spear'))).toBe(true);
    expect(slotTakes(DATA, 'Weapon1', item('Spear'))).toBe(true);
    expect(slotTakes(DATA, 'LifeFlask', item('Life Flask'))).toBe(true);
    expect(slotTakes(DATA, 'LifeFlask', item('Mana Flask'))).toBe(false);
    // A flask of no class goes in no slot that names its classes.
    expect(slotTakes(DATA, 'LifeFlask', item('Plain Flask'))).toBe(false);
    expect(slotTakes(DATA, 'Charm1', item('Thawing Charm'))).toBe(true);
  });

  it('takes nothing for a slot or an item the data does not have', () => {
    expect(slotTakes(DATA, 'Ring1', item('Iron Hat'))).toBe(false);
    expect(slotTakes(DATA, 'Helm1', item('Nothing'))).toBe(false);
  });
});

describe('wornEquipment, a two-handed weapon', () => {
  const offhand = (equipment: Equipment, rules: OffHandRule[] = []) => slotIn(equipment, 'Offhand1', { offHandRules: rules });

  it('leaves the off hand empty, its ghost in it, and an item given for it blocked', () => {
    const empty = offhand({ Weapon1: item('Greatsword', [null, null]) });

    expect(empty.ghost).toMatchObject({ image: 'Greatsword.dds', item: { base: 'Greatsword' } });
    // The slot is blocked, empty or not: nothing goes in it.
    expect(empty.blocked).toBe(true);
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Buckler') })).toMatchObject({ worn: null, problem: 'blocked', ghost: null, blocked: true });
    // A one-handed main hand, or none the main slot takes: no ghost, the off hand as it is.
    expect(offhand({ Weapon1: item('Dagger'), Offhand1: item('Buckler') })).toMatchObject({ problem: null, ghost: null });
    expect(offhand({ Weapon1: item('Nothing') }).ghost).toBeNull();
    expect(offhand({ Weapon1: item('Focus') }).ghost).toBeNull();
  });

  it("leaves a bow's off hand to a quiver: no ghost", () => {
    expect(offhand({ Weapon1: item('Long Bow') })).toMatchObject({ ghost: null, blocked: false });
    expect(offhand({ Weapon1: item('Long Bow'), Offhand1: item('Quiver') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Long Bow'), Offhand1: item('Wand') }).problem).toBe('blocked');
  });

  it('lets in what a passive lets in beside it', () => {
    expect(offhand({ Weapon1: item('Long Bow'), Offhand1: item('Wand') }, ['arcaneArchery']).problem).toBeNull();
    expect(offhand({ Weapon1: item('Staff'), Offhand1: item('Focus') }, ['instrumentsOfPower']).problem).toBeNull();
    expect(offhand({ Weapon1: item('Staff') }, ['instrumentsOfPower']).ghost).toBeNull();
    expect(offhand({ Weapon1: item('Talisman'), Offhand1: item('Sceptre') }, ['lordOfTheWilds']).problem).toBeNull();
    expect(offhand({ Weapon1: item('Talisman') }, ['lordOfTheWilds']).ghost).toBeNull();
    // Not a unique sceptre.
    expect(offhand({ Weapon1: item('Talisman'), Offhand1: item('Sceptre', [], { rarity: 'unique' }) }, ['lordOfTheWilds']).problem).toBe('blocked');
    // Giant's Blood: anything but a quiver, a two-handed sword in the off hand too.
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Greatsword') }, ['giantsBlood']).problem).toBeNull();
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Quiver') }, ['giantsBlood']).problem).toBe('blocked');
    expect(offhand({ Weapon1: item('Greatsword') }, ['giantsBlood'])).toMatchObject({ ghost: null, blocked: false });
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Greatsword') }).problem).toBe('slot');
    expect(slotTakes(DATA, 'Offhand1', item('Greatsword'), ['giantsBlood'])).toBe(true);
  });

  it('takes any one-hand weapon in the off hand alone', () => {
    expect(['Dagger', 'Mace', 'Wand', 'Spear', 'Flail', 'Claw', 'Sceptre'].map((off) => offhand({ Offhand1: item(off) }).problem)).toEqual(Array(7).fill(null));
  });

  it('lets two one-hand weapons together as the game does (tried in 1.0.1.2.2, the flail and the claw by its texts)', () => {
    const goes = (main: string, off: string) => offhand({ Weapon1: item(main), Offhand1: item(off) }).problem === null;

    // Seen in the game.
    expect(goes('Mace', 'Wand')).toBe(false);
    expect([goes('Sceptre', 'Wand'), goes('Wand', 'Sceptre'), goes('Sceptre', 'Spear'), goes('Sceptre', 'Mace')]).toEqual([true, true, true, true]);
    // By the game's keywords.
    expect([goes('Wand', 'Wand'), goes('Spear', 'Mace'), goes('Mace', 'Spear'), goes('Flail', 'Flail'), goes('Mace', 'Flail')]).toEqual([false, false, false, false, false]);
    expect([goes('Mace', 'Mace'), goes('Flail', 'Buckler'), goes('Spear', 'Buckler')]).toEqual([true, true, true]);
    expect([goes('Claw', 'Claw'), goes('Claw', 'Buckler'), goes('Claw', 'Mace'), goes('Mace', 'Claw'), goes('Claw', 'Sceptre')]).toEqual([true, false, false, false, false]);
    // Giant's Blood wields a two-handed one in one hand: the same pairs.
    const giant = (off: string) => offhand({ Weapon1: item('Greatsword'), Offhand1: item(off) }, ['giantsBlood']).problem;
    expect([giant('Mace'), giant('Wand'), giant('Buckler')]).toEqual([null, 'blocked', null]);
  });

  it('keeps a quiver for a bow', () => {
    expect(offhand({ Weapon1: item('Dagger'), Offhand1: item('Quiver') })).toMatchObject({ worn: null, problem: 'blocked', blocked: false });
    // An empty main hand takes no quiver either, but a shield.
    expect(offhand({ Offhand1: item('Quiver') }).problem).toBe('blocked');
    expect(offhand({ Offhand1: item('Buckler') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Wand'), Offhand1: item('Dagger') }).problem).toBe('blocked');
    expect(offhand({ Weapon1: item('Sceptre'), Offhand1: item('Focus') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Dagger'), Offhand1: item('Dagger') }).problem).toBeNull();
  });

  it('takes a sceptre in the off hand beside any one-hand weapon but a sceptre, as the game says', () => {
    expect(['Wand', 'Dagger'].map((main) => offhand({ Weapon1: item(main), Offhand1: item('Sceptre') }).problem)).toEqual([null, null]);
    expect(offhand({ Offhand1: item('Sceptre') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Sceptre'), Offhand1: item('Sceptre') }).problem).toBe('blocked');
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Sceptre') }).problem).toBe('blocked');
  });

  it("reads Giant's Blood off a worn item's mods, and not off one its slot does not take", () => {
    const rain = (id: string, more: Partial<ItemInstance> = { explicits: [{ id, values: [1] }] }) => item('Iron Hat', [], more);
    const pair = { Weapon1: item('Greatsword'), Offhand1: item('Sceptre') };

    expect(offhand({ ...pair, Helm1: rain('OneHanded') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Greatsword'), Helm1: rain('OneHanded') })).toMatchObject({ ghost: null, blocked: false });
    expect(offhand({ ...pair, Offhand1: item('Greatsword'), Helm1: rain('GiantsBlood') }).problem).toBeNull();
    // Once, however many give it, by an implicit and an enchantment too.
    const both = rain('', { implicits: [{ id: 'OneHanded', values: [1] }], enchants: [{ id: 'GiantsBlood', values: [1] }] });
    expect(equipmentOffHandRules(DATA, { Helm1: both })).toEqual(['giantsBlood']);
    expect(equipmentOffHandRules(DATA, { Helm1: rain('Gone'), Belt1: rain('OneHanded'), Weapon1: item('Nothing') })).toEqual([]);
  });

  it('asks each off hand of its own set', () => {
    expect(slotIn({ Weapon1: item('Greatsword') }, 'Offhand2')).toMatchObject({ ghost: null, blocked: false });
    expect(slotIn({ Weapon2: item('Greatsword') }, 'Offhand2')).toMatchObject({ ghost: { image: 'Greatsword.dds' }, blocked: true });
  });
});
