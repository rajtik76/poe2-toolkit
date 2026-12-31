/** The scene on a small panel: two weapon sets, a helmet, a belt, a life flask and three charm slots. */

import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { DollItem } from '@poe2-toolkit/paperdoll-core';
import { describe, expect, it } from 'vitest';

import { buildScene } from '../src/index';
import type { DollArt, DollLayout, OffHandRule, PaperdollSceneData, SceneSlot } from '../src/index';

const art = (name: string): DollArt => ({ image: `${name}.dds`, image4k: `4K/${name}.dds` });
const LOCKED = art('CharmBlocker');

const LAYOUT: DollLayout = {
  width: 980,
  height: 764,
  cell: 78,
  background: art('Background'),
  slots: [
    { id: 'Helm1', inventoryType: 'Helm', x: 408, y: 62, width: 156, height: 156 },
    { id: 'Weapon1', inventoryType: 'Weapon', x: 102, y: 82, width: 156, height: 312, weaponSet: 1 },
    { id: 'Offhand1', inventoryType: 'Offhand', x: 714, y: 82, width: 156, height: 312, weaponSet: 1 },
    { id: 'Belt1', inventoryType: 'Belt', x: 408, y: 490, width: 156, height: 78 },
    { id: 'Weapon2', inventoryType: 'Weapon', x: 102, y: 82, width: 156, height: 312, weaponSet: 2 },
    { id: 'Offhand2', inventoryType: 'Offhand', x: 714, y: 82, width: 156, height: 312, weaponSet: 2 },
    { id: 'LifeFlask', inventoryType: 'Flask', itemClasses: ['LifeFlask'], x: 257, y: 587, width: 78, height: 156 },
    { id: 'Charm1', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 372, y: 622, width: 78, height: 78, locked: LOCKED },
    { id: 'Charm2', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 450, y: 622, width: 78, height: 78, locked: LOCKED },
    { id: 'Charm3', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 528, y: 622, width: 78, height: 78, locked: LOCKED },
  ],
  pieces: [{ id: 'LifeFlask', x: 232, y: 577, width: 128, height: 176, ...art('LifeFrame') }],
  weaponSetTabs: [
    { set: 1, side: 'weapon', x: 131, y: 48, width: 56, height: 48, active: art('Tab1Active'), inactive: art('Tab1') },
    { set: 2, side: 'weapon', x: 179, y: 48, width: 56, height: 48, active: art('Tab2Active'), inactive: art('Tab2') },
  ],
  otherSetSlots: [
    { side: 'weapon', x: 8, y: 73, width: 84, height: 140, ...art('Mini') },
    { side: 'offhand', x: 867, y: 73, width: 84, height: 140, ...art('Mini') },
  ],
  sockets: { ring: 'Ring', width: 62, height: 62, pitch: 78, offset: { x: -2, y: -5 } },
};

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

const DATA: PaperdollSceneData = {
  layout: LAYOUT,
  items: {
    'Iron Hat': base('Helm', 2, 2, { icon: 'Hat.dds' }),
    Dagger: base('Weapon', 1, 3, { classFlags: ['ONE_HAND', 'WEAPON'], icon: 'Dagger.dds' }),
    Bow: base('Weapon', 2, 4, { classFlags: ['WEAPON'], icon: 'Bow.dds' }),
    Buckler: base('Offhand', 2, 2, { icon: 'Buckler.dds' }),
    Spear: base('Weapon', 1, 4, { itemClass: 'Spear', classFlags: ['ONE_HAND', 'MELEE', 'WEAPON'] }),
    // A helmet bigger than its slot: its art and sockets drawn at half size.
    'Tall Hat': base('Helm', 2, 4),
    // A base with no size of its own, and one with no class flags: one cell, a slot of its type only.
    Odd: base('Weapon', null, null, { classFlags: null }),
    'Rawhide Belt': base('Belt', 2, 1, { implicits: ['FlaskLife', 'CharmSlots3', 'Gone'] }),
    'Life Flask': base('Flask', 1, 2, { itemClass: 'LifeFlask' }),
    'Mana Flask': base('Flask', 1, 2, { itemClass: 'ManaFlask' }),
    'Plain Flask': base('Flask', 1, 2),
    'Thawing Charm': base('Flask', 1, 1, { itemClass: 'UtilityFlask', icon: 'Charm.dds' }),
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
  augments: { FireRune: { name: 'Fire Rune', socketArtShown: 'RuneSocketFilledFire', slotClasses: {}, slotFlags: {} }, CarvedCunning: { name: 'Carved Cunning', socketArtShown: null, slotClasses: {}, slotFlags: {} } },
  mods: {
    FlaskLife: { rolls: [{ stat: 'flask_life_recovery_+%', min: 10, max: 20 }] },
    CharmSlots3: { rolls: [{ stat: 'local_charm_slots', min: 1, max: 3 }] },
    MoreCharms: { rolls: [{ stat: 'base_life', min: 5, max: 9 }, { stat: 'local_charm_slots', min: 1, max: 1 }] },
  },
};

const item = (name: string, sockets: (string | null)[] = [], more: Partial<ItemInstance> = {}): ItemInstance => ({ base: name, rarity: 'rare', sockets, ...more });
const slotOf = (slots: SceneSlot[], id: string): SceneSlot => slots.find((slot) => slot.id === id)!;

describe('buildScene', () => {
  it('gives the empty panel: the first weapon set shown, its tab active, every charm slot locked without a belt', () => {
    const scene = buildScene(DATA, {});

    expect([scene.width, scene.height, scene.weaponSet, scene.background, scene.pieces]).toEqual([980, 764, 1, LAYOUT.background, LAYOUT.pieces]);
    expect(scene.slots.map((slot) => slot.id)).toEqual(['Helm1', 'Weapon1', 'Offhand1', 'Belt1', 'LifeFlask', 'Charm1', 'Charm2', 'Charm3']);
    expect(slotOf(scene.slots, 'Helm1')).toEqual({ id: 'Helm1', x: 408, y: 62, width: 156, height: 156, frame: null, item: null, emptyArt: null, locked: null, closed: false, problem: null, ghost: null, blocked: false });
    expect(scene.slots.filter((slot) => slot.locked !== null).map((slot) => slot.id)).toEqual(['Charm1', 'Charm2', 'Charm3']);
    expect(scene.tabs.map((tab) => [tab.set, tab.active, tab.art])).toEqual([[1, true, art('Tab1Active')], [2, false, art('Tab2')]]);
    expect(scene.otherSetSlots.map((slot) => [slot.slot, slot.item])).toEqual([['Weapon2', null], ['Offhand2', null]]);
  });

  it("draws the runes on the body for a character with the sockets, each rune's art in its socket", () => {
    const button = { x: 52, y: 662, width: 62, height: 62, ...art('Button'), frame: { normal: art('Frame'), hover: art('FrameHover'), pressed: art('FramePressed') } };
    const panel = { x: -322, y: 745, width: 332, height: 448, ...art('Panel') };
    const sockets = [{ x: 137, y: 69, width: 62, height: 62, itemClass: 'Helmet' }, { x: 96, y: 144, width: 62, height: 62, itemClass: 'Body Armour' }];
    const rune = { name: 'Storm Rune', socketArtShown: 'StormArt', slotClasses: { Helmets: ['Helmet'] }, slotFlags: { Helmets: null }, canSocketInMartialArtistSlots: true };
    const data: PaperdollSceneData = { ...DATA, layout: { ...LAYOUT, tattoos: { button, panel, sockets } }, augments: { Storm: rune } };
    const options = { tattoos: true, tattooedRunes: ['Storm', 'Storm'] };

    expect(buildScene(data, {}, 1, options).tattoos).toEqual({
      button,
      panel,
      sockets: [
        { ...sockets[0], rune: 'Storm', name: 'Storm Rune', slots: ['Helmets'], problem: null, art: 'StormArt' },
        { ...sockets[1], rune: 'Storm', name: 'Storm Rune', slots: [], problem: 'slot', art: null },
      ],
    });
    expect(buildScene(data, {}, 1, { tattoos: true }).tattoos!.sockets.map(({ rune: each, art: shown }) => [each, shown])).toEqual([[null, null], [null, null]]);
    // One the data lacks: its id for a name.
    expect(buildScene(data, {}, 1, { tattoos: true, tattooedRunes: ['Gone'] }).tattoos!.sockets[0]).toMatchObject({ rune: 'Gone', name: 'Gone', problem: 'unknown', art: null });
    // Without the passive, and with data from before them.
    expect([buildScene(data, {}, 1, { tattooedRunes: ['Storm'] }).tattoos, buildScene(DATA, {}, 1, options).tattoos]).toEqual([null, null]);
  });

  describe('the charm slots past the third and the limbs', () => {
    const arm = (id: string, y: number, name: string) => ({
      id,
      inventoryType: 'IncursionArm',
      x: 151,
      y,
      width: 68,
      height: 68,
      unlockable: true as const,
      wornOnly: true as const,
      itemArt: art(name),
      alone: { x: 151, y: 456, width: 68, height: 68 },
    });
    const large = { x: 361, y: 577, width: 256, height: 176, ...art('LargeFrame') };
    const layout: DollLayout = {
      ...LAYOUT,
      slots: [
        ...LAYOUT.slots,
        { id: 'Charm4', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 367, y: 660, width: 78, height: 78, locked: LOCKED, unlockable: true },
        { id: 'Ring3', inventoryType: 'Ring', x: 294, y: 218, width: 78, height: 78, unlockable: true },
        arm('IncursionArmLeft', 426, 'Hand1'),
        arm('IncursionArmRight', 486, 'Hand2'),
      ],
      pieces: [...LAYOUT.pieces, { id: 'Charms', x: 361, y: 616, width: 256, height: 96, ...art('SmallFrame') }],
      charms: { largeFrame: { ...large, slots: { Charm1: { x: 367, y: 582, width: 78, height: 78 }, Charm4: { x: 367, y: 660, width: 78, height: 78 } } } },
    };
    const data: PaperdollSceneData = { ...DATA, layout, items: { ...DATA.items, 'Combat Arm': base('IncursionArm', 1, 1, { icon: 'StandIn.dds' }) } };
    const belt = item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [3] }] });

    it('draws the large frame, the charm slots at their places in it, once a fourth is opened, else the small one', () => {
      const opened = buildScene(data, { Belt1: belt, Charm4: item('Thawing Charm') }, 1, { charmSlots: 1 });

      expect(opened.pieces).toEqual([LAYOUT.pieces[0], { id: 'Charms', ...large }]);
      expect(slotOf(opened.slots, 'Charm1')).toMatchObject({ x: 367, y: 582 });
      expect(slotOf(opened.slots, 'Charm4')).toMatchObject({ closed: false, item: { x: 367, y: 660, width: 78 } });

      const three = buildScene(data, { Belt1: belt });

      expect(three.pieces).toEqual(layout.pieces);
      expect([slotOf(three.slots, 'Charm1').y, three.slots.some((slot) => slot.id === 'Charm4')]).toEqual([622, false]);
    });

    it("draws one limb between the two places, two at their own, each by its slot's picture", () => {
      const limbs = (equipment: Record<string, ItemInstance>) =>
        buildScene(data, equipment).slots.filter((slot) => slot.id.startsWith('Incursion')).map(({ id, y, item: drawn }) => [id, y, drawn?.image, drawn?.width]);

      expect(limbs({})).toEqual([]);
      expect(limbs({ IncursionArmRight: item('Combat Arm') })).toEqual([['IncursionArmRight', 456, 'Hand2.dds', 68]]);
      expect(limbs({ IncursionArmLeft: item('Combat Arm'), IncursionArmRight: item('Combat Arm') })).toEqual([
        ['IncursionArmLeft', 426, 'Hand1.dds', 68],
        ['IncursionArmRight', 486, 'Hand2.dds', 68],
      ]);
    });

    it('gives the 4K variant of a limb\'s picture, and none of an item\'s own art', () => {
      const { slots } = buildScene(data, { IncursionArmLeft: item('Combat Arm'), Helm1: item('Iron Hat') });

      expect(slotOf(slots, 'IncursionArmLeft').item).toMatchObject(art('Hand1'));
      expect(slotOf(slots, 'Helm1').item).not.toHaveProperty('image4k');
    });

    it("keeps a limb alone in the middle beside an item that is no limb, which is not shown", () => {
      const scene = buildScene(data, { IncursionArmLeft: item('Combat Arm'), IncursionArmRight: item('Iron Hat') });

      expect(scene.slots.filter((slot) => slot.id.startsWith('Incursion')).map(({ id, y }) => [id, y])).toEqual([['IncursionArmLeft', 456]]);
      expect(scene.unshown.map(({ slot }) => slot)).toEqual(['IncursionArmRight']);
    });

    it("lists the item of a third weapon set's slot asked for without the set, which is drawn nowhere", () => {
      const third: PaperdollSceneData = { ...data, layout: { ...layout, slots: [...layout.slots, { id: 'Weapon3', inventoryType: 'Weapon', x: 102, y: 82, width: 156, height: 312, weaponSet: 3, unlockable: true }] } };
      const scene = buildScene(third, { Weapon3: item('Bow'), Weapon2: item('Bow') }, 3, { slots: ['Weapon1', 'Weapon2', 'Weapon3'] });

      expect(scene.slots.map((slot) => slot.id)).toEqual(['Weapon1']);
      expect(scene.unshown.map(({ slot, reason }) => [slot, reason])).toEqual([['Weapon3', 'not-unlocked']]);
    });

    it('draws the slots an app asks for: closed where the character has them not, a limb empty with its picture', () => {
      const { slots } = buildScene(data, { IncursionArmLeft: item('Combat Arm') }, 1, { slots: ['Helm1', 'Charm4', 'Ring3', 'IncursionArmLeft', 'IncursionArmRight'] });

      expect(slots.map(({ id, closed, locked, emptyArt }) => [id, closed, locked, emptyArt])).toEqual([
        ['Helm1', false, null, null],
        ['Charm4', true, LOCKED, null],
        // The third ring has no locked art: closed alone says it.
        ['Ring3', true, null, null],
        ['IncursionArmLeft', false, null, null],
        ['IncursionArmRight', false, null, art('Hand2')],
      ]);
    });
  });

  it("places an item's art at its size in cells, centred in its slot, and its sockets over it", () => {
    const scene = buildScene(DATA, { Helm1: item('Iron Hat', ['FireRune']), Weapon1: item('Bow', [null, 'CarvedCunning']), Offhand1: item('Dagger') });
    const hat = slotOf(scene.slots, 'Helm1').item!;

    expect(hat).toMatchObject({ image: 'Hat.dds', x: 408, y: 62, width: 156, height: 156 });
    // The ring at its size, its centre the art's moved by the offset: (486 - 2, 140 - 5).
    expect(hat.sockets).toEqual([{ x: 453, y: 104, width: 62, height: 62, ring: 'Ring', augment: 'FireRune', name: 'Fire Rune', art: 'RuneSocketFilledFire' }]);

    // Two sockets in a row, a cell apart about their centre (178, 233); the empty one and the idol show no art over the ring.
    const bow = slotOf(scene.slots, 'Weapon1').item!;
    expect(bow.sockets.map(({ x, y, augment, art: over }) => [x, y, augment, over])).toEqual([
      [108, 202, null, null],
      [186, 202, 'CarvedCunning', null],
    ]);

    // A one-hand weapon in the off hand: 1x3 cells, centred in the 2x4 slot.
    expect(slotOf(scene.slots, 'Offhand1').item).toMatchObject({ x: 753, y: 121, width: 78, height: 234, sockets: [] });
  });

  it("draws a unique with its own art at its base's size, where its base goes", () => {
    const scene = buildScene(DATA, { Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes' }) });

    expect(slotOf(scene.slots, 'Helm1').item).toMatchObject({ image: 'Crown.dds', width: 156, height: 156 });
  });

  it("draws the art an option of a unique's definition picks, its own where the option picks none or one it lacks", () => {
    const defined: PaperdollSceneData = {
      ...DATA,
      items: { ...DATA.items, 'Crown of Eyes': base(null, null, null, { classFlags: null, icon: 'Crown.dds', variants: [{ icon: 'Crown.dds' }, { icon: 'CrownOpen.dds' }] }) },
      uniques: [
        {
          unique: 'Crown of Eyes',
          base: 'Iron Hat',
          explicits: [],
          choices: [{ id: 'eye', label: 'Eye', options: [{ id: 'shut', label: 'Shut' }, { id: 'open', label: 'Open', variant: 1 }, { id: 'odd', label: 'Odd', variant: 5 }] }],
        },
      ],
    };
    const crown = (eye: string) => slotOf(buildScene(defined, { Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes', picks: { eye } }) }).slots, 'Helm1').item!.image;

    expect([crown('open'), crown('shut'), crown('odd')]).toEqual(['CrownOpen.dds', 'Crown.dds', 'Crown.dds']);
    // Picks its definition no longer offers: not drawn, its slot says so.
    const stale = slotOf(buildScene(defined, { Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes', picks: { eye: 'gone' } }) }).slots, 'Helm1');

    expect([stale.item, stale.problem]).toEqual([null, 'unknown']);
    // A unique entry without variants: its own art.
    expect(slotOf(buildScene({ ...defined, items: DATA.items }, { Helm1: item('Iron Hat', [], { rarity: 'unique', unique: 'Crown of Eyes', picks: { eye: 'open' } }) }).slots, 'Helm1').item!.image).toBe('Crown.dds');
  });

  it("draws an item as the row of its base's name it names, in its art; not one there is not", () => {
    const rows: PaperdollSceneData = {
      ...DATA,
      items: { ...DATA.items, 'Iron Hat': { ...DATA.items['Iron Hat']!, baseVariants: [{ ...base('Helm', 2, 2, { icon: 'HatIce.dds' }), id: 'IronHat2' }] } },
    };
    const drawn = (baseVariant: string) => slotOf(buildScene(rows, { Helm1: item('Iron Hat', [], { baseVariant }) }).slots, 'Helm1');

    expect(drawn('IronHat2').item!.image).toBe('HatIce.dds');
    expect([drawn('IronHat9').item, drawn('IronHat9').problem]).toEqual([null, 'unknown']);
  });

  it('makes an item bigger than its slot smaller to fit, its sockets with it', () => {
    const hat = slotOf(buildScene(DATA, { Helm1: item('Tall Hat', [null, null]) }).slots, 'Helm1').item!;

    expect(hat).toMatchObject({ x: 447, y: 62, width: 78, height: 156 });
    // Half the ring, half the pitch, half the offset: their centre (485, 137.5).
    expect(hat.sockets.map(({ x, y, width, height }) => [x, y, width, height])).toEqual([
      [450, 122, 31, 31],
      [489, 122, 31, 31],
    ]);
  });

  it('draws two sockets to a row, winding: the third under the second, the fourth under the first', () => {
    const centres = (count: number) =>
      slotOf(buildScene(DATA, { Weapon1: item('Bow', Array.from({ length: count }, () => null)) }).slots, 'Weapon1').item!.sockets.map(
        ({ x, y, width, height }) => [x + width / 2, y + height / 2],
      );

    // Three: a block of two by two, a cell apart, centred on the bow's (178, 233), its bottom left empty.
    expect(centres(3)).toEqual([
      [139, 194],
      [217, 194],
      [217, 272],
    ]);
    expect(centres(4)).toEqual([...centres(3), [139, 272]]);
  });

  it('draws the two sockets of an item one cell wide one under the other, three of them two to a row', () => {
    const jewelled: PaperdollSceneData = { ...DATA, layout: { ...LAYOUT, jewelSockets: { ring: 'JewelRing', width: 60, height: 60, fills: {} } } };
    const centres = (count: number, jewels: number) => {
      const spear = item('Spear', Array.from({ length: count }, () => null), { jewels: Array.from({ length: jewels }, () => null) });
      const shown = slotOf(buildScene(jewelled, { Weapon1: spear }).slots, 'Weapon1').item!;

      return [...shown.sockets, ...shown.jewelSockets].map(({ x, y, width, height }) => [x + width / 2, y + height / 2]);
    };

    // A cell apart, centred on the spear's (178, 233).
    expect(centres(2, 0)).toEqual([
      [178, 194],
      [178, 272],
    ]);
    expect(centres(1, 0)).toEqual([[178, 233]]);
    expect(centres(3, 0)).toEqual([
      [139, 194],
      [217, 194],
      [217, 272],
    ]);
    // A jewel socket goes under them, in the same column.
    expect(centres(2, 1)).toEqual([
      [178, 155],
      [178, 233],
      [178, 311],
    ]);
  });

  it("draws an item's jewel sockets two to a row, row by row, each jewel's fill over the ring", () => {
    const withJewels: PaperdollSceneData = {
      ...DATA,
      layout: { ...LAYOUT, jewelSockets: { ring: 'JewelRing', width: 60, height: 60, fills: { Ruby: 'Red', Emerald: 'Green' } } },
    };
    const jewel = (name: string): ItemInstance => item(name);
    const tabula = item('Bow', [], { jewels: [jewel('Ruby'), null, jewel('Emerald'), jewel('Time-Lost Ruby'), null, null] });
    const shown = slotOf(buildScene(withJewels, { Weapon1: tabula }).slots, 'Weapon1').item!;

    // Six: a block of two by three, a cell apart, centred on the bow's (178, 233), not winding.
    expect(shown.jewelSockets.map(({ x, y, width, height }) => [x + width / 2, y + height / 2, width])).toEqual([
      [139, 155, 60],
      [217, 155, 60],
      [139, 233, 60],
      [217, 233, 60],
      [139, 311, 60],
      [217, 311, 60],
    ]);
    // A jewel without a known fill, and an empty socket, show the ring alone.
    expect(shown.jewelSockets.map((socket) => [socket.ring, socket.jewel?.base ?? null, socket.art])).toEqual([
      ['JewelRing', 'Ruby', 'Red'],
      ['JewelRing', null, null],
      ['JewelRing', 'Emerald', 'Green'],
      ['JewelRing', 'Time-Lost Ruby', null],
      ['JewelRing', null, null],
      ['JewelRing', null, null],
    ]);
    expect(slotOf(buildScene(withJewels, { Weapon1: item('Bow') }).slots, 'Weapon1').item!.jewelSockets).toEqual([]);
    // Sockets and jewel sockets on one item: one block, the jewel sockets in the rows under the sockets.
    const both = slotOf(buildScene(withJewels, { Weapon1: item('Bow', [null, null], { jewels: [null, null] }) }).slots, 'Weapon1').item!;
    const centre = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => [x + width / 2, y + height / 2];

    expect([...both.sockets.map(centre), ...both.jewelSockets.map(centre)]).toEqual([
      [139, 194],
      [217, 194],
      [139, 272],
      [217, 272],
    ]);
    // Without the jewel sockets' art (older paperdoll-extractor data), none drawn.
    expect(slotOf(buildScene(DATA, { Weapon1: tabula }).slots, 'Weapon1').item!.jewelSockets).toEqual([]);
  });

  it('draws an augment the data does not have as its ring alone', () => {
    const hat = slotOf(buildScene(DATA, { Helm1: item('Iron Hat', ['Nothing']) }).slots, 'Helm1').item!;

    expect(hat.sockets[0]).toMatchObject({ augment: 'Nothing', name: 'Nothing', art: null });
  });

  it('draws an item of no size of its own in one cell', () => {
    expect(slotOf(buildScene(DATA, { Weapon1: item('Odd') }).slots, 'Weapon1').item).toMatchObject({ image: null, x: 141, y: 199, width: 78, height: 78 });
  });

  it('says why an item is not drawn: no such base or unique, a slot that does not take it, a charm slot the belt keeps locked', () => {
    const scene = buildScene(DATA, {
      Helm1: item('Nothing'),
      Belt1: item('Rawhide Belt', [], { implicits: [{ id: 'CharmSlots3', values: [1] }] }),
      Weapon1: item('Iron Hat', [], { unique: 'Nowhere' }),
      Offhand1: item('Bow'),
      LifeFlask: item('Mana Flask'),
      Charm1: item('Thawing Charm'),
      Charm2: item('Thawing Charm'),
    });

    expect(scene.slots.map((slot) => [slot.id, slot.problem, slot.item !== null])).toEqual([
      ['Helm1', 'unknown', false],
      ['Weapon1', 'unknown', false],
      ['Offhand1', 'slot', false],
      ['Belt1', null, true],
      ['LifeFlask', 'slot', false],
      ['Charm1', null, true],
      ['Charm2', 'locked', false],
      ['Charm3', null, false],
    ]);
    expect(slotOf(scene.slots, 'Charm1').locked).toBeNull();
    expect(slotOf(scene.slots, 'Charm3').locked).toEqual(LOCKED);
  });

  it("shows the second weapon set in the big slots and the first set's items, smaller, in the small ones", () => {
    const scene = buildScene(DATA, { Weapon1: item('Bow', [null, null]), Offhand1: item('Iron Hat'), Weapon2: item('Dagger') }, 2);

    expect(scene.slots.filter((slot) => slot.id.startsWith('Weapon') || slot.id.startsWith('Offhand')).map((slot) => slot.id)).toEqual(['Weapon2', 'Offhand2']);
    expect(slotOf(scene.slots, 'Weapon2').item).toMatchObject({ image: 'Dagger.dds' });
    expect(scene.tabs.map((tab) => [tab.set, tab.active])).toEqual([[1, false], [2, true]]);

    const [weapon, offhand] = scene.otherSetSlots;

    // The bow's 156 x 312 scaled to the small slot's 140 px height, centred, its sockets small with it.
    expect(weapon).toMatchObject({ slot: 'Weapon1', item: { image: 'Bow.dds', x: 15, y: 73, width: 70, height: 140 } });
    expect(weapon!.item!.sockets.map((socket) => Math.round(socket.width))).toEqual([28, 28]);
    // A helmet is no off hand item: not shown.
    expect(offhand).toMatchObject({ slot: 'Offhand1', item: null });
  });

  it('opens no charm slot for an item in the belt slot that is no belt', () => {
    const scene = buildScene(DATA, { Belt1: item('Iron Hat'), Charm1: item('Thawing Charm') });

    expect(slotOf(scene.slots, 'Belt1').problem).toBe('slot');
    expect(slotOf(scene.slots, 'Charm1').problem).toBe('locked');
  });

  it('gives a small slot its own box and art only', () => {
    expect(Object.keys(buildScene(DATA, {}).otherSetSlots[0]!).sort()).toEqual(['blocked', 'ghost', 'height', 'image', 'image4k', 'item', 'side', 'slot', 'width', 'x', 'y']);
  });

  it('shows nothing in a small slot for an item the data does not have', () => {
    expect(buildScene(DATA, { Weapon2: item('Nothing') }).otherSetSlots[0]!.item).toBeNull();
  });

  it('shows nothing in a small slot whose set has no such slot in the data', () => {
    const data = { ...DATA, layout: { ...LAYOUT, slots: LAYOUT.slots.filter((slot) => slot.id !== 'Weapon2') } };

    expect(buildScene(data, { Weapon2: item('Dagger') }).otherSetSlots[0]!.item).toBeNull();
  });
});

describe('buildScene, what only some characters have', () => {
  const tab = (set: 1 | 2 | 3, sets: 2 | 3, x: number) => ({ set, sets, side: 'weapon' as const, x, y: 48, width: 56, height: 48, active: art(`Tab${set}On`), inactive: art(`Tab${set}`) });
  const mini = (sets: 2 | 3, place: 1 | 2, y: number) => ({ side: 'weapon' as const, sets, place, x: 2, y, width: 112, height: 188, inside: { x: 11, y: y + 7, width: 84, height: 161 }, ...art('Mini') });
  const RING_FRAME = { x: 283, y: 207, width: 100, height: 100, ...art('RingSlot') };
  const MORE: DollLayout = {
    ...LAYOUT,
    view: { x: 0, y: 30, width: 980, height: 734 },
    slots: [
      ...LAYOUT.slots,
      { id: 'Weapon3', inventoryType: 'Weapon', x: 102, y: 82, width: 156, height: 312, weaponSet: 3, unlockable: true },
      { id: 'Ring3', inventoryType: 'Ring', x: 294, y: 218, width: 78, height: 78, unlockable: true, frame: RING_FRAME },
    ],
    weaponSetTabs: [tab(1, 2, 131), tab(2, 2, 179), tab(1, 3, 110), tab(2, 3, 157), tab(3, 3, 204)],
    otherSetSlots: [mini(2, 1, 70), mini(3, 1, 70), mini(3, 2, 233)],
  };
  const data = { ...DATA, items: { ...DATA.items, 'Iron Ring': base('Ring', 1, 1) } };
  const equipment = { Weapon1: item('Bow'), Weapon2: item('Dagger'), Weapon3: item('Spear'), Ring3: item('Iron Ring') };

  it('shows the panel from its view, and the third set and ring only for a character that has them', () => {
    const scene = buildScene({ ...data, layout: MORE }, equipment);

    expect(scene.view).toEqual(MORE.view);
    expect([scene.weaponSet, scene.weaponSets]).toEqual([1, 2]);
    expect(scene.slots.map((slot) => slot.id)).not.toContain('Ring3');
    expect(scene.tabs.map((each) => each.x)).toEqual([131, 179]);
    // The third set asked for on a panel of two: the first shown.
    expect(buildScene({ ...data, layout: MORE }, equipment, 3).weaponSet).toBe(1);
  });

  it("shows three weapon sets: their tabs further apart, the two others' items down the small slots, the third set's slots", () => {
    const scene = buildScene({ ...data, layout: MORE }, equipment, 2, { weaponSets: 3 });

    expect(scene.weaponSets).toBe(3);
    expect(scene.tabs.map((each) => [each.set, each.x, each.active])).toEqual([[1, 110, false], [2, 157, true], [3, 204, false]]);
    // Set 2 shown: sets 1 and 3 in the column, each item in the frame's inside.
    expect(scene.otherSetSlots.map((small) => [small.slot, small.item?.image ?? null, small.item!.x >= 11])).toEqual([
      ['Weapon1', 'Bow.dds', true],
      ['Weapon3', null, true],
    ]);
    expect(buildScene({ ...data, layout: MORE }, equipment, 3, { weaponSets: 3 }).slots.find((slot) => slot.id === 'Weapon3')?.item).toMatchObject({ item: { base: 'Spear' } });
  });

  it('shows the third ring in its own frame for a character that has it', () => {
    const ring = buildScene({ ...data, layout: MORE }, equipment, 1, { thirdRing: true }).slots.find((slot) => slot.id === 'Ring3');

    expect(ring).toMatchObject({ frame: RING_FRAME, item: { item: { base: 'Iron Ring' } } });
  });

  it('lists an item given for a slot the character has not, or one the panel lacks', () => {
    const ring = item('Iron Hat');
    const scene = buildScene({ ...data, layout: MORE }, { Ring3: ring, Weapon3: item('Dagger'), Nope: ring, Helm1: item('Iron Hat'), Weapon2: item('Dagger'), Ring1: undefined });

    expect(scene.unshown).toEqual([
      { slot: 'Ring3', item: ring, reason: 'not-unlocked' },
      { slot: 'Weapon3', item: item('Dagger'), reason: 'not-unlocked' },
      { slot: 'Nope', item: ring, reason: 'no-slot' },
    ]);
    expect(buildScene({ ...data, layout: MORE }, { Ring3: ring, Weapon3: item('Dagger') }, 1, { weaponSets: 3, thirdRing: true }).unshown).toEqual([]);
  });
});

describe('buildScene, a two-handed weapon', () => {
  const offhand = (equipment: Parameters<typeof buildScene>[1], rules: OffHandRule[] = []) => slotOf(buildScene(DATA, equipment, 1, { offHandRules: rules }).slots, 'Offhand1');

  it('leaves the off hand empty, its ghost in it without sockets, and an item given for it blocked', () => {
    const empty = offhand({ Weapon1: item('Greatsword', [null, null]) });

    expect(empty.ghost).toMatchObject({ image: 'Greatsword.dds', x: 714, y: 82, width: 156, height: 312, sockets: [] });
    // The slot is blocked, empty or not: nothing goes in it.
    expect(empty.blocked).toBe(true);
    expect(offhand({ Weapon1: item('Greatsword'), Offhand1: item('Buckler') })).toMatchObject({ item: null, problem: 'blocked', ghost: null, blocked: true });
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
  });

  it('keeps a quiver for a bow, and a one-hand weapon from beside a wand or a sceptre, as Path of Building does', () => {
    expect(offhand({ Weapon1: item('Dagger'), Offhand1: item('Quiver') })).toMatchObject({ item: null, problem: 'blocked', blocked: false });
    // An empty main hand takes no quiver either, but a shield.
    expect(offhand({ Offhand1: item('Quiver') }).problem).toBe('blocked');
    expect(offhand({ Offhand1: item('Buckler') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Wand'), Offhand1: item('Dagger') }).problem).toBe('blocked');
    expect(offhand({ Weapon1: item('Sceptre'), Offhand1: item('Focus') }).problem).toBeNull();
    expect(offhand({ Weapon1: item('Dagger'), Offhand1: item('Dagger') }).problem).toBeNull();
  });

  it("does the same in the small slots of a set not shown", () => {
    const small = (equipment: Parameters<typeof buildScene>[1]) => buildScene(DATA, equipment, 2).otherSetSlots[1]!;

    expect(small({ Weapon1: item('Greatsword') }).ghost).toMatchObject({ image: 'Greatsword.dds', x: 867 + (84 - 70) / 2, width: 70, height: 140, sockets: [] });
    expect(small({ Weapon1: item('Greatsword'), Offhand1: item('Buckler') })).toMatchObject({ item: null, ghost: null, blocked: true });
    expect(buildScene(DATA, { Weapon1: item('Greatsword') }, 2).otherSetSlots[0]!.ghost).toBeNull();
  });
});
