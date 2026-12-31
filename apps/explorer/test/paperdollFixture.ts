import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { DollArt, DollLayout } from '@poe2-toolkit/paperdoll-scene';
import { byId, ID, item, itemSheetFiles } from './itemFixture';
import { RUNE, rune, runeDescriptionsJson, runesJson } from './runeFixture';

const art = (name: string): DollArt => ({ image: `Art/${name}.dds`, image4k: `Art/4K/${name}.dds` });

/**
 * paperdoll-extractor's paperdoll.json, small: a body armour slot, boots, a belt, the weapon sets (the third a Druid's), three
 * charm slots and a fourth in the large frame, the third ring (a Ritualist's), two arms.
 */
export function paperdollJson(): DollLayout {
  const weapon = (id: string, x: number, set: 1 | 2 | 3) => ({
    id,
    inventoryType: id.replace(/\d$/, ''),
    x,
    y: 82,
    width: 156,
    height: 312,
    weaponSet: set,
    ...(set === 3 && { unlockable: true as const }),
  });
  const tab = (set: 1 | 2 | 3, x: number, sets?: 3) => ({ set, side: 'weapon' as const, x, y: 48, width: 56, height: 48, active: art(`Tab${set}Active`), inactive: art(`Tab${set}`), ...(sets && { sets }) });

  return {
    width: 980,
    height: 764,
    cell: 78,
    background: art('Background'),
    slots: [
      { id: 'BodyArmour1', inventoryType: 'BodyArmour', x: 408, y: 238, width: 156, height: 234 },
      { id: 'Boots1', inventoryType: 'Boots', x: 714, y: 412, width: 156, height: 156 },
      weapon('Weapon1', 102, 1),
      weapon('Offhand1', 714, 1),
      { id: 'Belt1', inventoryType: 'Belt', x: 408, y: 490, width: 156, height: 78 },
      weapon('Weapon2', 102, 2),
      weapon('Offhand2', 714, 2),
      weapon('Weapon3', 102, 3),
      weapon('Offhand3', 714, 3),
      { id: 'Ring3', inventoryType: 'Ring', x: 294, y: 218, width: 78, height: 78, unlockable: true, frame: { x: 283, y: 207, width: 100, height: 100, ...art('RingFrame') } },
      { id: 'Charm1', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 367, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
      { id: 'Charm2', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 445, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
      { id: 'Charm3', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 523, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
      { id: 'Charm4', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 367, y: 660, width: 78, height: 78, locked: art('CharmBlocker'), unlockable: true },
      { id: 'IncursionArmLeft', inventoryType: 'IncursionArm', x: 151, y: 426, width: 68, height: 68, unlockable: true, wornOnly: true, itemArt: art('Hand1'), alone: { x: 151, y: 456, width: 68, height: 68 } },
      { id: 'IncursionArmRight', inventoryType: 'IncursionArm', x: 151, y: 486, width: 68, height: 68, unlockable: true, wornOnly: true, itemArt: art('Hand2'), alone: { x: 151, y: 456, width: 68, height: 68 } },
    ],
    pieces: [{ id: 'Charms', x: 361, y: 613, width: 256, height: 96, ...art('Charms') }],
    charms: { largeFrame: { x: 361, y: 577, width: 256, height: 176, ...art('LargeCharms'), slots: { Charm1: { x: 367, y: 582, width: 78, height: 78 } } } },
    weaponSetTabs: [tab(1, 131), tab(2, 179), tab(1, 110, 3), tab(2, 157, 3), tab(3, 204, 3)],
    otherSetSlots: [
      { side: 'weapon', x: 8, y: 73, width: 84, height: 140, ...art('Mini') },
      { side: 'offhand', x: 867, y: 73, width: 84, height: 140, ...art('Mini') },
      { side: 'weapon', sets: 3, place: 1, x: 2, y: 70, width: 112, height: 188, inside: { x: 11, y: 77, width: 84, height: 161 }, ...art('Mini') },
      { side: 'weapon', sets: 3, place: 2, x: 2, y: 233, width: 112, height: 188, inside: { x: 11, y: 240, width: 84, height: 161 }, ...art('Mini') },
    ],
    tattoos: {
      button: { x: 52, y: 662, width: 62, height: 62, ...art('TattooButton'), frame: { normal: art('ButtonFrame'), hover: art('ButtonFrameHover'), pressed: art('ButtonFramePressed') } },
      panel: { x: -322, y: 745, width: 332, height: 448, ...art('TattooPanel') },
      sockets: ['Helmet', 'Body Armour', 'Body Armour', 'Gloves', 'Boots'].map((itemClass, index) => ({ x: 20 + index * 60, y: 69, width: 62, height: 62, itemClass })),
    },
    sockets: { ring: 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty', width: 62, height: 62, pitch: 78, offset: { x: -2, y: -5 } },
    jewelSockets: {
      ring: 'Art/2DArt/UIImages/InGame/JewelSocketEmpty',
      width: 62,
      height: 62,
      fills: { [ID.ruby]: 'Art/2DArt/UIImages/InGame/JewelSocketFilledRed', [ID.emerald]: 'Art/2DArt/UIImages/InGame/JewelSocketFilledGreen' },
    },
  };
}


/**
 * The paper doll sheet's data: the items sheet's, with the sample's Tabula Rasa and its jewels, boots, crossbow and charm;
 * the augments, with the sample's Iron Rune (socket art of its own) and Lesser Ward Rune (none of its own: a rune's);
 * the panel.
 */
export function paperdollSheetFiles(): Record<string, unknown> {
  const files = itemSheetFiles();
  const items = files['/d/items/items.json'] as ItemData;

  return {
    ...files,
    '/d/items/items.json': byId({
      ...items,
      // The sample's belt, by the game's id.
      [ID.belt]: { ...items['Heavy Belt']!, name: 'Heavy Belt' },
      'Vaal Cuirass': item({
        itemClass: 'Body Armour',
        classLabel: 'Body Armour',
        gearCategory: 'Body Armour',
        icon: 'Art/Cuirass.dds',
        classFlags: ['ARMOUR'],
        inventoryType: 'BodyArmour',
        maxSockets: 2,
        width: 2,
        height: 3,
      }),
      // Tabula Rasa's base, and Tabula Rasa: six jewel sockets of its own, the fixture's two jewels and one of no known fill.
      [ID.garment]: item({ name: 'Garment', itemClass: 'Body Armour', gearCategory: 'Body Armour', classFlags: ['ARMOUR'], inventoryType: 'BodyArmour', maxSockets: 2, width: 2, height: 3 }),
      'Tabula Rasa': item({ rarity: 'unique', category: 'Body Armour', gearCategory: 'Body Armour', icon: 'Art/TabulaRasa.dds', maxSockets: null, inventoryType: null, rarities: null }),
      [ID.ruby]: item({ name: 'Ruby', itemClass: 'Jewel', modDomain: null, modDomainId: null, maxSockets: 0, inventoryType: null, width: 1, height: 1 }),
      [ID.emerald]: item({ name: 'Emerald', itemClass: 'Jewel', modDomain: null, modDomainId: null, maxSockets: 0, inventoryType: null, width: 1, height: 1 }),
      [ID.sapphire]: item({ name: 'Sapphire', itemClass: 'Jewel', modDomain: null, modDomainId: null, maxSockets: 0, inventoryType: null, width: 1, height: 1 }),
      [ID.greaves]: item({ name: 'Rough Greaves', itemClass: 'Boots', gearCategory: 'Boots', classFlags: ['ARMOUR'], inventoryType: 'Boots', maxSockets: 1, width: 2, height: 2, icon: 'Art/Greaves.dds' }),
      // Two-handed: its ghost in the empty off hand.
      [ID.crossbow]: item({ name: 'Makeshift Crossbow', itemClass: 'Crossbow', classFlags: ['WEAPON'], twoHanded: true, maxSockets: 2, width: 2, height: 4, icon: 'Art/Crossbow.dds' }),
      [ID.thawingCharm]: item({ name: 'Thawing Charm', itemClass: 'UtilityFlask', inventoryType: 'Flask', classFlags: [], maxSockets: 0, width: 1, height: 1, icon: 'Art/Charm.dds' }),
      // A charm the fixture files as a life flask: the charm slot does not take it, and says so over the slot.
      [ID.rubyCharm]: item({ name: 'Ruby Charm', itemClass: 'LifeFlask', inventoryType: 'Flask', classFlags: [], maxSockets: 0, width: 1, height: 1, icon: 'Art/RubyCharm.dds' }),
      // The third ring, which this character has not until the sheet says so, and a ring the small panel has no slot for.
      [ID.sapphireRing]: item({ name: 'Sapphire Ring', itemClass: 'Ring', inventoryType: 'Ring', classFlags: ['JEWELLERY'], maxSockets: 0, width: 1, height: 1, icon: 'Art/Sapphire.dds' }),
      [ID.ironRing]: item({ name: 'Iron Ring', itemClass: 'Ring', inventoryType: 'Ring', classFlags: ['JEWELLERY'], maxSockets: 0, width: 1, height: 1, icon: 'Art/Iron.dds' }),
    }),
    // The belt's charm slots as the game's stat names them, the sheet counting them; a prefix the belt rolls, each roll
    // its own value.
    '/d/mods/mods.json': {
      ...(files['/d/mods/mods.json'] as Record<string, unknown>),
      // Tabula Rasa's own: no energy shield, no requirement.
      RemoveStatsFromTabulaRasa: { ...(files['/d/mods/mods.json'] as Record<string, object>)['BeltImplicitCharmSlots3'], generationType: 'Unique', rolls: [{ stat: 'local_unique_tabula_rasa_no_requirement_or_energy_shield', min: 1, max: 1 }] },
      BeltStunThreshold: {
        ...(files['/d/mods/mods.json'] as Record<string, object>)['BeltImplicitIncreasedStunThreshold1'],
        name: 'Steady',
        generationType: 'Prefix',
        group: 'BeltStunThreshold',
        tier: 1,
        rolls: [{ stat: 'stun_threshold_+%', min: 1, max: 1000 }],
        families: ['BeltStunThreshold'],
        spawnWeights: [{ tag: 'belt', weight: 1000 }, { tag: 'default', weight: 0 }],
      },
      BeltImplicitCharmSlots3: { ...(files['/d/mods/mods.json'] as Record<string, { rolls: unknown[] }>)['BeltImplicitCharmSlots3'], rolls: [{ stat: 'local_charm_slots', min: 1, max: 3 }] },
    },
    '/d/runes/meta.json': { patch: '1.0.0.5.2' },
    '/d/runes/runes.json': {
      ...runesJson(),
      [RUNE.iron]: rune({ name: 'Iron Rune', socketArt: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', socketArtShown: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', icon: 'Art/IronRune.dds', effects: ['Armour: 16% increased Armour'], slotClasses: { Armour: [] }, slotFlags: { Armour: 'ARMOUR' } }),
      // The one of the example's runes on the body the fixture has.
      [RUNE.robust]: rune({ name: 'Greater Robust Rune', icon: 'Art/Robust.dds', canSocketInMartialArtistSlots: true, effects: ['All Equipment: +12 to Strength'], effectStats: [{ slot: 'All Equipment', stats: [{ stat: 'additional_strength', value: 12 }] }], slotClasses: { 'All Equipment': [] }, slotFlags: { 'All Equipment': null } }),
      [RUNE.ward]: rune({ name: 'Lesser Ward Rune', socketArtShown: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', icon: 'Art/WardRune.dds', effects: ['Armour: +15 to maximum Runic Ward'], slotClasses: { Armour: [] }, slotFlags: { Armour: 'ARMOUR' } }),
    },
    '/d/runes/stat-descriptions.json': runeDescriptionsJson(),
    '/d/paperdoll/meta.json': { patch: '1.0.0.5.2' },
    '/d/paperdoll/paperdoll.json': paperdollJson(),
  };
}
