# @poe2-toolkit/paperdoll-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=paperdoll)**: the Paper doll sheet shows what this package produces, with the code that gets it.

The **items a Path of Exile 2 character wears**, by the game's rules: which
slot takes which item, what an off hand may hold beside a two-handed weapon,
which charm slots the belt opens, which slots only some characters have.
Framework-agnostic, no DOM, no geometry: where a slot sits on the panel and how
an item is drawn in it is
[`@poe2-toolkit/paperdoll-scene`](../poe2-paperdoll-scene)'s.

**Code only.** This package contains no game data. The slots come from
[`@poe2-toolkit/paperdoll-extractor`](../poe2-paperdoll-extractor), the items
from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor), the mods from
[`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor). An item is
[`@poe2-toolkit/item-core`](../poe2-item-core)'s `ItemInstance`.

## Install

```sh
npm install @poe2-toolkit/paperdoll-core @poe2-toolkit/item-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { newItem } from '@poe2-toolkit/item-core';
import { charmSlots, slotTakes, wornEquipment } from '@poe2-toolkit/paperdoll-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  layout: read('./public/paperdoll/paperdoll.json'),
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

const crossbow = newItem(data, 'Makeshift Crossbow', 'normal');
const belt = { ...newItem(data, 'Rawhide Belt', 'rare'), implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] };

console.log(slotTakes(data, 'Weapon1', crossbow), slotTakes(data, 'Offhand1', crossbow)); // true false
console.log(charmSlots(data, belt)); // 2

// The crossbow leaves its off hand empty; the belt opens two charm slots of three.
const { slots } = wornEquipment(data, { Weapon1: crossbow, Belt1: belt });

console.log(slots.filter((slot) => slot.worn).map((slot) => [slot.id, slot.worn!.item.base]));
// [ [ 'Weapon1', 'Makeshift Crossbow' ], [ 'Belt1', 'Rawhide Belt' ] ]
console.log(slots.filter((slot) => slot.blocked).map((slot) => slot.id)); // [ 'Offhand1' ]
console.log(slots.filter((slot) => slot.locked).map((slot) => slot.id)); // [ 'Charm3' ]
```

## The items worn

`wornEquipment(data, equipment, options = {})` takes the items a character
wears, each under the id of its slot (`Helm1`, `BodyArmour1`, `Weapon1`,
`Offhand1`, `Weapon2` and `Offhand2` for the second weapon set, `Weapon3` and
`Offhand3` for the third, `Ring1`, `Ring2`, `Ring3`, `Amulet1`, `Belt1`,
`Gloves1`, `Boots1`, `LifeFlask`, `ManaFlask`, `Charm1` to `Charm3`), and gives
`WornEquipment`: every slot the character has, those of all its weapon sets, and
what is worn in each.

`options` (`WornOptions`) says what the character has of what only some have:
**`weaponSets: 3`** the third weapon set (a Druid's; 2 by default),
**`thirdRing: true`** the third ring (the Ritualist's Unfurled Finger), and
**`offHandRules`** the passives that let an off hand beside a two-handed weapon
(below). tree-core's `equipmentOptions(data, allocation)` gives all three from
the allocated passives.

Each of **`slots`** has:

- **`worn`**: the item with its base's data (`base`, or the row of the base's name
  the item names by its `baseVariant`) and its art (`image`: a unique's own, or
  the variant an option of its definition picks), or `null`.
- **`problem`**: why the item given for the slot is not worn, or `null`:
  `unknown` (no such base or unique, or a unique whose `picks` its definition no
  longer offers), `slot` (the slot does not take it), `blocked` (an off hand its
  main hand does not allow), `locked` (a charm slot the belt does not open).
- **`locked`**: a charm slot the belt does not open, empty or not.
- **`ghost`**: on an empty off hand slot, its set's two-handed weapon that leaves
  nothing to it, or `null`.
- **`blocked`**: an off hand slot that takes nothing beside its set's two-handed
  weapon, empty or not. An app keeps it from being edited.
- **`weaponSet`**: the set of a weapon or an off hand slot.

**`unshown`** lists the items given for slots the character does not have, each
with its `slot` and why: `not-unlocked` (a third set's or the third ring's slot),
`no-slot` (the panel has no such slot).

## Two-handed weapons

A two-handed weapon (item-extractor's `twoHanded`: two-hand swords, axes and
maces, bows, crossbows, staves, quarterstaves, talismans) leaves its set's off
hand empty: an item given for it is `blocked`, and the empty slot shows the
weapon's `ghost`. A bow takes a quiver there, so its off hand stays empty
without a ghost. What some passives let in, as Path of Building's `CalcSetup`
has it (`offHandRules`):

| Rule | Beside | Off hand |
|---|---|---|
| `giantsBlood` | a two-hand sword, axe or mace | anything but a quiver, another of them too |
| `lordOfTheWilds` | a talisman | a sceptre that is no unique |
| `instrumentsOfPower` | a staff | a focus |
| `arcaneArchery` | a bow | a wand |

A worn item may give a rule too, as The Bringer of Rain gives `giantsBlood`: "You can
wield Two-Handed Axes, Maces and Swords in one hand". `wornEquipment` reads it off
the mods of the equipment; `equipmentOffHandRules(data, equipment)` gives those rules
alone, for `slotTakes`, which sees one item. The item must have its mods by id
(`explicits`): a text line says nothing here.

With a rule that leaves the off hand to something, no ghost, and the slot is
not `blocked`.

Beside a one-hand weapon or an empty main hand, the off hand takes no quiver
(a bow's only), and no one-hand weapon beside a wand or a sceptre: an item
given for it is `blocked` too, as Path of Building's `IsItemValidForSlot`
has it. A sceptre goes beside any of them but another sceptre: "Sceptres can be
equipped in your main hand or off hand, but you cannot Dual Wield two Sceptres"
(the game's `Sceptre` keyword; Path of Building allows two).

## Which slot takes which item

`slotTakes(data, slotId, item)` says whether a slot takes an item: the slot's
`inventoryType` against the item's base's (item-extractor's, from the base's
template), the item class where the slot names some (`LifeFlask`,
`ManaFlask`, `UtilityFlask` for a charm), and in an off hand slot also a
one-hand weapon (its item class's `ONE_HAND` flag: a dagger, a claw, a
one-hand sword, axe or mace, a flail, a sceptre, a wand), but a spear, which
Path of Building keeps out of the off hand and the game's data does not say.
With Giant's Blood among `rules` (`slotTakes(data, slotId, item, rules)`),
a two-hand sword, axe or mace goes in the off hand too. A unique goes where
its base goes. What the main hand allows beside it is `wornEquipment`'s
(two-handed weapons, above).

## Charm slots

`charmSlots(data, belt)` counts the charm slots a belt opens: the
`local_charm_slots` of its base's implicits ("Has (1-3) Charm Slots") and of
its explicits and enchantments. A roll is the item's own (`implicits`, `explicits` and `enchants` of the
`ItemInstance`, one value per roll); an implicit without a value given counts
at the top of its range. No belt opens none. `wornEquipment` counts the item in
`Belt1` only when it is a belt, and locks the charm slots past the count.

## What it reads of the data

`PaperdollCoreData` is `{ layout, items, mods }`: the `slots` of
paperdoll-extractor's `PaperdollData`, item-extractor's items (`itemClass`,
`inventoryType`, `classFlags`, `twoHanded`, `icon`, `implicits`, and `width` and
`height` handed on) and mod-extractor's mods (`rolls`), each by its name or key,
and the uniques' definitions an app supplies (`uniques`, optional: the art an
option picks). The shapes are spelled out in the package (`DollSlot`,
`DollItem`, `DollMod`), so it depends on no extractor; a test keeps the
extractors' types fitting them.

## Upgrading from 0.2

0.3 moved the scene to [`@poe2-toolkit/paperdoll-scene`](../poe2-paperdoll-scene).
Import `buildScene` and the types `PaperdollScene`, `Scene*`, `DollLayout*`,
`DollBox`, `DollArt` and `DollAugment` from there, with the same arguments and
results. The data `buildScene` takes is now `PaperdollSceneData`;
`PaperdollCoreData` is the part of it the rules read.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
