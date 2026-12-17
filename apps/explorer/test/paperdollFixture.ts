import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { DollArt, DollLayout } from '@poe2-toolkit/paperdoll-core';
import { item, itemSheetFiles } from './itemFixture';
import { rune, runesJson } from './runeFixture';

const art = (name: string): DollArt => ({ image: `Art/${name}.dds`, image4k: `Art/4K/${name}.dds` });

/** paperdoll-extractor's paperdoll.json, small: a body armour slot, a belt, the two weapon sets, three charm slots. */
export function paperdollJson(): DollLayout {
  const weapon = (id: string, x: number, set: 1 | 2) => ({ id, inventoryType: id.replace(/\d$/, ''), x, y: 82, width: 156, height: 312, weaponSet: set });

  return {
    width: 980,
    height: 764,
    cell: 78,
    background: art('Background'),
    slots: [
      { id: 'BodyArmour1', inventoryType: 'BodyArmour', x: 408, y: 238, width: 156, height: 234 },
      weapon('Weapon1', 102, 1),
      weapon('Offhand1', 714, 1),
      { id: 'Belt1', inventoryType: 'Belt', x: 408, y: 490, width: 156, height: 78 },
      weapon('Weapon2', 102, 2),
      weapon('Offhand2', 714, 2),
      { id: 'Charm1', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 367, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
      { id: 'Charm2', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 445, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
      { id: 'Charm3', inventoryType: 'Flask', itemClasses: ['UtilityFlask'], x: 523, y: 618, width: 78, height: 78, locked: art('CharmBlocker') },
    ],
    pieces: [{ id: 'Charms', x: 361, y: 613, width: 256, height: 96, ...art('Charms') }],
    weaponSetTabs: [
      { set: 1, side: 'weapon', x: 131, y: 48, width: 56, height: 48, active: art('Tab1Active'), inactive: art('Tab1') },
      { set: 2, side: 'weapon', x: 179, y: 48, width: 56, height: 48, active: art('Tab2Active'), inactive: art('Tab2') },
    ],
    otherSetSlots: [
      { side: 'weapon', x: 8, y: 73, width: 84, height: 140, ...art('Mini') },
      { side: 'offhand', x: 867, y: 73, width: 84, height: 140, ...art('Mini') },
    ],
    sockets: { ring: 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty', width: 62, height: 62, pitch: 78, offset: { x: -2, y: -5 } },
  };
}

/** rune-extractor's stat-descriptions.json: what the augments' stats are written with. */
export function runeDescriptionsJson(): StatDescriptions {
  return { blocks: [], stats: {} };
}

/**
 * The paper doll sheet's data: the items sheet's, with the sample's body armour, crossbow and charm; the augments, with
 * the sample's Iron Rune (socket art of its own) and Lesser Ward Rune (none of its own: a rune's); the panel.
 */
export function paperdollSheetFiles(): Record<string, unknown> {
  const files = itemSheetFiles();
  const items = files['/d/items/items.json'] as Record<string, unknown>;

  return {
    ...files,
    '/d/items/items.json': {
      ...items,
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
      'Makeshift Crossbow': item({ itemClass: 'Crossbow', classFlags: ['WEAPON'], maxSockets: 2, width: 2, height: 4, icon: 'Art/Crossbow.dds' }),
      'Thawing Charm': item({ itemClass: 'UtilityFlask', inventoryType: 'Flask', classFlags: [], maxSockets: 0, width: 1, height: 1, icon: 'Art/Charm.dds' }),
    },
    // The belt's charm slots as the game's stat names them, the sheet counting them.
    '/d/mods/mods.json': {
      ...(files['/d/mods/mods.json'] as Record<string, unknown>),
      BeltImplicitCharmSlots3: { ...(files['/d/mods/mods.json'] as Record<string, { rolls: unknown[] }>)['BeltImplicitCharmSlots3'], rolls: [{ stat: 'local_charm_slots', min: 1, max: 3 }] },
    },
    '/d/runes/meta.json': { patch: '1.0.0.5.2' },
    '/d/runes/runes.json': {
      ...runesJson(),
      'Iron Rune': rune({ socketArt: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', socketArtShown: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', icon: 'Art/IronRune.dds', effects: ['Armour: 16% increased Armour'], slotClasses: { Armour: [] }, slotFlags: { Armour: 'ARMOUR' } }),
      'Lesser Ward Rune': rune({ socketArtShown: 'Art/2DArt/UIImages/InGame/RuneSocketFilled', icon: 'Art/WardRune.dds', effects: ['Armour: +15 to maximum Runic Ward'], slotClasses: { Armour: [] }, slotFlags: { Armour: 'ARMOUR' } }),
    },
    '/d/runes/stat-descriptions.json': runeDescriptionsJson(),
    '/d/paperdoll/meta.json': { patch: '1.0.0.5.2' },
    '/d/paperdoll/paperdoll.json': paperdollJson(),
  };
}
