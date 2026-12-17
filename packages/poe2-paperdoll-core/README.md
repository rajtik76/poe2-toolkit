# @poe2-toolkit/paperdoll-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

The **Path of Exile 2 paper doll as a scene** any view can draw: the
equipment panel with a character's items in it, each item's art in its slot,
its rune sockets over the art with the runes in them, the weapon set shown and
the other set in the small slots, the charm slots the belt opens.
Framework-agnostic, no DOM: a canvas, SVG, React or a server draws the same
scene.

**Code only.** This package contains no game data. The panel comes from
[`@poe2-toolkit/paperdoll-extractor`](../poe2-paperdoll-extractor), the items
from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor), the augments
from [`@poe2-toolkit/rune-extractor`](../poe2-rune-extractor), the mods from
[`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor). An item is
[`@poe2-toolkit/item-core`](../poe2-item-core)'s `ItemInstance`.

## Install

```sh
npm install @poe2-toolkit/paperdoll-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { newItem, socket } from '@poe2-toolkit/item-core';
import { buildScene } from '@poe2-toolkit/paperdoll-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  layout: read('./public/paperdoll/paperdoll.json'),
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

// A body armour with two runes and a belt, as item-core makes them.
let armour = newItem(data, 'Vaal Cuirass', 'rare');
armour = socket(data, socket(data, armour, 0, 'Iron Rune'), 1, 'Lesser Desert Rune');
const belt = { ...newItem(data, 'Rawhide Belt', 'rare'), implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] };

const scene = buildScene(data, { BodyArmour1: armour, Belt1: belt });

const body = scene.slots.find((slot) => slot.id === 'BodyArmour1')!.item!;
console.log(body.image, body.x, body.y, body.width, body.height);
// Art/2DItems/Armours/BodyArmours/Basetypes/BodyStr08.dds 408 238 156 234
console.log(body.sockets.map((each) => [each.x, each.y, each.augment, each.art]));
// [ [ 414, 319, 'Iron Rune', 'Art/2DArt/UIImages/InGame/RuneSocketFilled' ],
//   [ 492, 319, 'Lesser Desert Rune', 'Art/2DArt/UIImages/InGame/RuneSocketFilled' ] ]
console.log(scene.slots.filter((slot) => slot.locked).map((slot) => slot.id)); // [ 'Charm3' ]
```

## The scene

`buildScene(data, equipment, weaponSet = 1, options = {})` takes the items a
character wears, each under the id of its slot (`Helm1`, `BodyArmour1`,
`Weapon1`, `Offhand1`, `Weapon2` and `Offhand2` for the second weapon set,
`Weapon3` and `Offhand3` for the third, `Ring1`, `Ring2`, `Ring3`, `Amulet1`,
`Belt1`, `Gloves1`, `Boots1`, `LifeFlask`, `ManaFlask`, `Charm1` to
`Charm3`), and gives `PaperdollScene`.

`options` (`SceneOptions`) says what the character has of what only some have:
**`weaponSets: 3`** the third weapon set (a Druid's; 2 by default), with its
slots, its tabs and the panel's small slots for two sets not shown, and
**`thirdRing: true`** the third ring (the Ritualist's Unfurled Finger). Without
them their slots are left out, an item given for them too. A `weaponSet` the
character does not have (3 of two sets) shows the first.

- **`width`, `height`**: the panel, 980 x 764. Every box is `{ x, y, width,
  height }` in these reference pixels; draw the scene at any size by scaling
  every box alike.
- **`view`**: the part of the panel to show, its top frame down: above it the
  art's corners stick out from under the header the game draws over them.
- **`background`** and **`pieces`** (the flask and charm frames): art drawn
  first, `{ image, image4k }` DDS paths.
- **`slots`**: each slot as drawn, the weapon slots of the set shown only. A
  slot's **`item`** is the item's art, `image` (item-extractor's `icon`, a
  unique's own) at its base's size in cells, centred in the slot (made
  smaller to fit a slot it is bigger than, its sockets with it), and its
  **`sockets`** over it: one row, each socket a box with the empty socket's
  `ring` (a UIImages sprite, drawn first), the `augment` in it by name or
  `null`, and the `art` drawn over the ring, the augment's `socketArtShown`
  (rune-extractor: what the game shows, its kind's where no table names its
  own), `null` for an empty socket or an augment whose art is not known (the
  four Carved idols): the ring alone.
  **`frame`** is the slot's own frame, drawn under the item where the panel's
  art has none (the third ring's), else `null`.
  **`locked`** is the art over a charm slot the belt does not open, and
  **`problem`** says why an item given for the slot is not drawn: `unknown`
  (no such base or unique), `slot` (the slot does not take it), `locked`.
- **`tabs`**: the weapon set tabs, `active` for the set shown, with the `art`
  for it.
- **`otherSetSlots`**: the small slots beside the weapon slots, each with the
  item of a set not shown (`slot`: `Weapon2`, `Offhand1`) scaled into the
  inside of its frame, its sockets with it. Of three sets, two in a column, the
  sets not shown in their order.
- **`weaponSet`**, **`weaponSets`**: the set shown, and how many there are.

The sockets' places are the game's, measured: the empty socket's sprite at its
size (62 px), a cell (78 px) from one socket's centre to the next, the row's
centre 2 px left of the art's and 5 px above it (paperdoll-extractor's
`sockets`).

## Which slot takes which item

`slotTakes(data, slotId, item)` says whether a slot takes an item: the slot's
`inventoryType` against the item's base's (item-extractor's, from the base's
template), the item class where the slot names some (`LifeFlask`,
`ManaFlask`, `UtilityFlask` for a charm), and in an off hand slot also a
one-hand weapon (its item class's `ONE_HAND` flag: a dagger, a claw, a
one-hand sword, axe or mace, a flail, a sceptre, a wand), but a spear, which
Path of Building keeps out of the off hand and the game's data does not say.
A unique goes where its base goes. What the main hand allows beside it is not
checked: a quiver with a bow, a wand beside a bow by a passive, a shield
beside a two-hand weapon.

## Charm slots

`charmSlots(data, belt)` counts the charm slots a belt opens: the
`local_charm_slots` of its base's implicits ("Has (1-3) Charm Slots") and of
its explicits. A roll is the item's own (`implicits` and `explicits` of the
`ItemInstance`, one value per roll); an implicit without a value given counts
at the top of its range. No belt opens none. The scene counts the item in
`Belt1` only when it is a belt, and locks the charm slots past the count.

## What it reads of the data

`PaperdollCoreData` is `{ layout, items, augments, mods }`: paperdoll-extractor's
`PaperdollData`, item-extractor's items (`itemClass`, `inventoryType`,
`classFlags`, `width`, `height`, `icon`, `implicits`), rune-extractor's
augments (`socketArtShown`) and mod-extractor's mods (`rolls`), each by its name or
key. The shapes are spelled out in the package (`DollLayout`, `DollItem`,
`DollAugment`, `DollMod`), so it depends on no extractor; a test keeps the
extractors' types fitting them.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
