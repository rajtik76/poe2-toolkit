# @poe2-toolkit/paperdoll-scene

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-scene.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-scene)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=paperdoll)**: the Paper doll sheet shows what this package produces, with the code that gets it.

The **Path of Exile 2 paper doll as a scene** any view can draw: the
equipment panel with a character's items in it, each item's art in its slot,
its rune sockets over the art with the runes in them, the weapon set shown and
the other set in the small slots. Framework-agnostic, no DOM: a canvas, SVG,
React or a server draws the same scene.

It places; which items are worn (what a slot takes, what goes beside a
two-handed weapon, the charm slots the belt opens) is
[`@poe2-toolkit/paperdoll-core`](../poe2-paperdoll-core)'s, and drawing them
[`@poe2-toolkit/paperdoll-react`](../poe2-paperdoll-react)'s.

**Code only.** This package contains no game data. The panel comes from
[`@poe2-toolkit/paperdoll-extractor`](../poe2-paperdoll-extractor), the items
from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor), the augments
from [`@poe2-toolkit/rune-extractor`](../poe2-rune-extractor), the mods from
[`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor). An item is
[`@poe2-toolkit/item-core`](../poe2-item-core)'s `ItemInstance`.

## Install

```sh
npm install @poe2-toolkit/paperdoll-scene @poe2-toolkit/item-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { newItem, newUnique, socket, socketJewel } from '@poe2-toolkit/item-core';
import { buildScene } from '@poe2-toolkit/paperdoll-scene';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  layout: read('./public/paperdoll/paperdoll.json'),
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

// A body armour with two runes and a belt, as item-core makes them.
let armour = newItem(data, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', 'rare');
armour = socket(data, socket(data, armour, 0, 'Metadata/Items/SoulCores/RuneEnhance'), 1, 'Metadata/Items/SoulCores/RuneFireLesser');
const belt = { ...newItem(data, 'Metadata/Items/Belts/FourBelt1', 'rare'), implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] };

const scene = buildScene(data, { BodyArmour1: armour, Belt1: belt });

const body = scene.slots.find((slot) => slot.id === 'BodyArmour1')!.item!;
console.log(body.image, body.x, body.y, body.width, body.height);
// Art/2DItems/Armours/BodyArmours/Basetypes/BodyStr08.dds 408 238 156 234
console.log(body.sockets.map((each) => [each.x, each.y, each.augment, each.art]));
// [ [ 414, 319, 'Metadata/Items/SoulCores/RuneEnhance', 'Art/2DArt/UIImages/InGame/RuneSocketFilled' ],
//   [ 492, 319, 'Metadata/Items/SoulCores/RuneFireLesser', 'Art/2DArt/UIImages/InGame/RuneSocketFilled' ] ]
console.log(scene.slots.filter((slot) => slot.locked).map((slot) => slot.id)); // [ 'Charm3' ]

// Tabula Rasa with a Ruby in its first jewel socket: six jewel sockets in a block of two by three. The game's data has
// no unique's base or sockets: the app defines it for item-core.
const uniques = [{ unique: 'Tabula Rasa', base: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase', jewelSockets: 6, explicits: [{ id: 'RemoveStatsFromTabulaRasa' }] }];
const tabula = socketJewel({ ...data, uniques }, newUnique({ ...data, uniques }, 'Tabula Rasa'), 0, { base: 'Metadata/Items/Jewels/JewelStr', rarity: 'rare', sockets: [] });
const robe = buildScene(data, { BodyArmour1: tabula }).slots.find((slot) => slot.id === 'BodyArmour1')!.item!;

console.log(robe.jewelSockets.map((each) => [each.x, each.y, each.art]));
// [ [ 414, 241, 'Art/2DArt/UIImages/InGame/JewelSocketFilledRed' ], [ 492, 241, null ],
//   [ 414, 319, null ], [ 492, 319, null ], [ 414, 397, null ], [ 492, 397, null ] ]
```

## The scene

`buildScene(data, equipment, weaponSet = 1, options = {})` takes the items a
character wears, each under the id of its slot (`Helm1`, `BodyArmour1`,
`Weapon1`, `Offhand1`, `Weapon2` and `Offhand2` for the second weapon set,
`Weapon3` and `Offhand3` for the third, `Ring1`, `Ring2`, `Ring3`, `Amulet1`,
`Belt1`, `Gloves1`, `Boots1`, `LifeFlask`, `ManaFlask`, `Charm1` to
`Charm6`, `IncursionArmLeft`, `IncursionArmRight`, `IncursionLegLeft`,
`IncursionLegRight`), and gives `PaperdollScene`.

`options` (`SceneOptions`) says what the character has of what only some have:
**`weaponSets: 3`** the third weapon set (Master at Arms' Manifold Master; 2 by default), with its
slots, its tabs and the panel's small slots for two sets not shown, and
**`thirdRing: true`** the third ring (the Ritualist's Unfurled Finger). Without
them their slots are left out, an item given for them listed in `unshown`. A
`weaponSet` the character does not have (3 of two sets) shows the first.
**`charmSlots`** is how many charm slots the passives add ("+1 Charm Slot"; 0 by
default). **`offHandRules`** are the passives the character has that let an off hand
beside a two-handed weapon (`OffHandRule`, see paperdoll-core's
[two-handed weapons](../poe2-paperdoll-core#two-handed-weapons)).
**`tattoos: true`** gives the character the sockets of the runes on the body, and
**`tattooedRunes`** the runes in them, by socket.
**`slots`** are the ids of the slots to show, for a planner that shows all six charm
slots or an empty limb slot; without it, those the game would show (`shownSlots`,
handed on from paperdoll-core: see
[which slots are shown](../poe2-paperdoll-core#which-slots-are-shown)). A third
weapon set's slots are drawn with `weaponSets: 3` alone: asked for without it, they are
not, and their items are `unshown`.

- **`width`, `height`**: the panel, 980 x 764. Every box is `{ x, y, width,
  height }` in these reference pixels; draw the scene at any size by scaling
  every box alike.
- **`view`**: the part of the panel to show, its top frame down: above it the
  art's corners stick out from under the header the game draws over them.
- **`background`** and **`pieces`** (the flask and charm frames; the charms' large
  one, its slots moved into it, once a charm slot past the third is shown): art drawn
  first, `{ image, image4k }` DDS paths.
- **`slots`**: each slot as drawn, the weapon slots of the set shown only. A
  slot's **`item`** has the item's `name` as the game shows it (its unique's, else its
  base's) and its art, `image` (item-extractor's `icon`; a unique's own, or the art variant an option of its
  definition picks: Grand Spectrum's Emerald, from `data.uniques` by
  item-core's `uniqueVariant`) at its base's size in cells, centred in the slot (made
  smaller to fit a slot it is bigger than, its sockets with it), and its
  **`sockets`** over it: two to a row, the third under the second and the
  fourth under the first, but the two of an item one cell wide (a staff) one
  under the other, each socket a box with the empty socket's
  `ring` (a UIImages sprite, drawn first), the `augment` in it by its id, its `name`, or
  `null`, and the `art` drawn over the ring, the augment's `socketArtShown`
  (rune-extractor: what the game shows, its kind's where no table names its
  own), `null` for an empty socket or an augment whose art is not known (the
  four Carved idols): the ring alone. Its **`jewelSockets`** (item-core's
  `jewels`: Tabula Rasa's six) sit on the art as the sockets do, two to a
  row, row by row, in the rows under the sockets (the two one block centred on
  the art), each with the jewel socket's `ring`, the `jewel` in it (an
  item) with its `name` or `null`, and the `art` over the ring, the jewel's fill
  (paperdoll-extractor's `jewelSockets.fills` by its base's id), `null` for an empty
  socket or a jewel whose fill is not known. None without paperdoll-extractor's
  `jewelSockets` (its data before 0.2).
  **`frame`** is the slot's own frame, drawn under the item where the panel's
  art has none (the third ring's), else `null`.
  A Transcendent limb's `image` is its slot's picture (a golden hand or foot),
  with `image4k` beside it;
  **`emptyArt`** is that picture on an empty limb slot, for the view to dim, which
  the game does not show: it is there only when `options.slots` asks. One limb of a
  pair sits between the two places.
  **`locked`** is the art over a charm slot that is not opened, **`closed`** says
  the character has not the slot, one without such art too (a third ring's), and
  **`problem`** says why an item given for the slot is not drawn: `unknown`
  (no such base or unique, or a unique whose `picks` its definition no longer
  offers), `slot` (the slot does not take it), `blocked` (an
  off hand its main hand does not allow), `locked`.
  **`ghost`** is the main hand's two-handed weapon in its empty off hand slot,
  as the game draws it there (dimmed: the view's to draw), without sockets;
  `null` elsewhere. **`blocked`** says the off hand slot takes nothing beside
  its set's two-handed weapon, empty or not (beside a bow it takes a quiver:
  not blocked): an app keeps it from being edited.
- **`tabs`**: the weapon set tabs, `active` for the set shown, with the `art`
  for it.
- **`otherSetSlots`**: the small slots beside the weapon slots, each with the
  item of a set not shown (`slot`: `Weapon2`, `Offhand1`) scaled into the
  inside of its frame, its sockets with it, an off hand's `ghost` as in a big
  slot. Of three sets, two in a column, the sets not shown in their order.
- **`tattoos`**: the runes on the body, `null` without the sockets: the `button` on the
  doll, the `panel` it opens and its `sockets`, each from the panel's top left with its
  `rune`, the rune's `art` in it, its `slots` that apply (for its tooltip) and the
  `problem` of one that does not go there. The panel's own box is the game's, left of
  the doll: draw it where there is room.
- **`weaponSet`**, **`weaponSets`**: the set shown, and how many there are.
- **`unshown`**: the items given for slots the scene does not draw, each with
  its `slot` and why: `not-unlocked` (a third set's, the third ring's or a fourth
  charm slot the character has not), `not-shown` (left out of `options.slots`), `no-slot` (the panel has no such slot). An app can
  say a planned item is hidden, or keep the slot shown while it holds one.

## Where the sockets sit

The sockets' places are the game's, measured: the empty socket's sprite at its
size (62 px), a cell (78 px) from one socket's centre to the next, across and
down, the sockets' centre 2 px left of the art's and 5 px above it
(paperdoll-extractor's `sockets`).

## What it reads of the data

`PaperdollSceneData` is `{ layout, items, augments, mods }`: paperdoll-extractor's
`PaperdollData` (`jewelSockets`, `charms` and `tattoos` read where they are there), rune-extractor's
augments (`socketArtShown`, and the effects paperdoll-core reads), and what
[paperdoll-core reads](../poe2-paperdoll-core#what-it-reads-of-the-data) of
item-extractor's items, mod-extractor's mods and an app's `uniques`. The shapes
are spelled out (`DollLayout`, `DollAugment`), so it depends on no extractor; a
test keeps the extractors' types fitting them. To send a page only the records
some equipment needs, tooltip-core's `instanceData(data, items, tattooedRunes)` picks them:
what the scene reads is among what the items' tooltips read, the layout aside.

What a scene speaks in of paperdoll-core is handed on, so a view takes this
package alone: the types `Equipment`, `OffHandRule`, `SlotProblem` and
`UnshownItem`.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
