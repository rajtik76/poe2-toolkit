# @poe2-toolkit/paperdoll-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=paperdoll)**: the Paper doll sheet shows what this package produces, with the code that gets it.

The **items a Path of Exile 2 character wears**, by the game's rules: which
slot takes which item, what an off hand may hold beside a two-handed weapon,
which charm slots the belt opens, which slots only some characters have. And what
it all gives, stat by stat with the sources, and the character's attributes and
resistances out of it and the passive tree.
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
import { charmSlots, shownSlots, slotTakes, wornEquipment } from '@poe2-toolkit/paperdoll-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  layout: read('./public/paperdoll/paperdoll.json'),
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

const crossbow = newItem(data, 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1', 'normal');
const belt = { ...newItem(data, 'Metadata/Items/Belts/FourBelt1', 'rare'), implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] };

console.log(slotTakes(data, 'Weapon1', crossbow), slotTakes(data, 'Offhand1', crossbow)); // true false
console.log(charmSlots(data, belt)); // 2

// The crossbow leaves its off hand empty; the belt opens two charm slots of three.
const { slots } = wornEquipment(data, { Weapon1: crossbow, Belt1: belt });

console.log(slots.filter((slot) => slot.worn).map((slot) => [slot.id, slot.worn!.name]));
// [ [ 'Weapon1', 'Makeshift Crossbow' ], [ 'Belt1', 'Rawhide Belt' ] ]
console.log(slots.filter((slot) => slot.blocked).map((slot) => slot.id)); // [ 'Offhand1' ]
console.log(slots.filter((slot) => slot.locked).map((slot) => slot.id)); // [ 'Charm3' ]

// A planner shows the fourth charm slot too, though the character has two: beside the slots the game would show.
const shown = [...shownSlots(data, { Belt1: belt }), 'Charm4'];
const planner = wornEquipment(data, { Belt1: belt }, { slots: shown });

console.log(planner.slots.filter((slot) => slot.locked).map((slot) => slot.id)); // [ 'Charm3', 'Charm4' ]
```

## The items worn

`wornEquipment(data, equipment, options = {})` takes the items a character
wears, each under the id of its slot (`Helm1`, `BodyArmour1`, `Weapon1`,
`Offhand1`, `Weapon2` and `Offhand2` for the second weapon set, `Weapon3` and
`Offhand3` for the third, `Ring1`, `Ring2`, `Ring3`, `Amulet1`, `Belt1`,
`Gloves1`, `Boots1`, `LifeFlask`, `ManaFlask`, `Charm1` to `Charm6`, `IncursionArmLeft`,
`IncursionArmRight`, `IncursionLegLeft`, `IncursionLegRight`), and gives
`WornEquipment`: every slot the game would show, those of all the weapon sets, and
what is worn in each.

`options` (`WornOptions`) says what the character has of what only some have:
**`weaponSets: 3`** the third weapon set (Master at Arms' Manifold Master; 2 by default),
**`thirdRing: true`** the third ring (the Ritualist's Unfurled Finger),
**`charmSlots`** the charm slots its passives add ("+1 Charm Slot": Hunter's
Talisman; 0 by default), and **`offHandRules`** the passives that let an off hand
beside a two-handed weapon (below). tree-core's `equipmentOptions(data, allocation)`
gives the first four from the allocated passives and the keystones of socketed jewels.
**`slots`** are the slots to show in place of those the game would (below).
**`tattoos`** says the character has the sockets of the [runes on the body](#runes-on-the-body);
it is `equipmentOptions`' too.

Each of **`slots`** has:

- **`worn`**: the item with its base's data (`base`), the `name` the game shows (its
  unique's, else its base's) and its art (`image`: a unique's own, or
  the variant an option of its definition picks), or `null`.
- **`problem`**: why the item given for the slot is not worn, or `null`:
  `unknown` (no such base or unique, or a unique whose `picks` its definition no
  longer offers), `slot` (the slot does not take it), `blocked` (an off hand its
  main hand does not allow), `locked` (a slot the character has not, as below).
- **`locked`**: a charm slot past those the character has, or another slot it has
  not that `options.slots` shows, empty or not.
- **`ghost`**: on an empty off hand slot, its set's two-handed weapon that leaves
  nothing to it, or `null`.
- **`blocked`**: an off hand slot that takes nothing beside its set's two-handed
  weapon, empty or not. An app keeps it from being edited.
- **`weaponSet`**: the set of a weapon or an off hand slot.

**`unshown`** lists the items given for slots that are not shown, each with its
`slot` and why: `not-unlocked` (a third set's, the third ring's or a fourth charm
slot the character has not), `not-shown` (one it has that `options.slots` leaves
out), `no-slot` (the panel has no such slot).

## Which slots are shown

`shownSlots(data, equipment, options = {})` gives the ids of the slots the game would
show for the character, and those are what `wornEquipment` gives by itself:

- `Charm4` to `Charm6` once a fourth charm slot is opened, all three, those past the
  count locked. When the game changes to its frame of six was not seen;
- a Transcendent limb's slot while a limb is in it: nothing opens it, and another item
  given for it is `unshown`;
- the third weapon set's and the third ring's by `options`.

An app that shows others, a planner's six charm slots and four limb slots, names every
slot it wants in **`options.slots`**, or adds its own to `shownSlots`' ids. That shows a
slot and opens none: a charm slot past the count and a third ring the character has not
are `locked`, an item in them is not worn and adds nothing. A limb's slot is never
locked.

## Two-handed weapons

A two-handed weapon (item-extractor's `twoHanded`: two-hand swords, axes and
maces, bows, crossbows, staves, quarterstaves, talismans) leaves its set's off
hand empty: an item given for it is `blocked`, and the empty slot shows the
weapon's `ghost`. A bow takes a quiver there, so its off hand stays empty
without a ghost. What some passives let in, by their own texts (`offHandRules`):

| Rule | Beside | Off hand |
|---|---|---|
| `giantsBlood` | a two-hand sword, axe or mace | what goes beside a one-hand one (below), another of them too |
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

## Two one-hand weapons

Alone, any one-hand weapon goes in the off hand: a wand and a spear too. Beside
a main hand weapon the game lets in fewer; an item it does not is `blocked`:

- a sceptre goes with any other weapon, in either hand, but another sceptre;
- two others go together only when both can be dual wielded, which a wand, a
  spear and a flail cannot;
- a claw goes with another claw, and with nothing else in the off hand;
- a shield or a focus goes beside any weapon but a claw, a quiver beside a bow
  only.

The rules are the game's keywords' (`Sceptre`, `Wand`, `Spear`, `Flail`, `Claw`),
tried in the game (1.0.1.2.2) with wands, spears, maces and sceptres. Flails and
claws were not tried. Path of Building has other rules: it keeps a spear out of
the off hand, and lets a wand in beside a mace.

## Which slot takes which item

`slotTakes(data, slotId, item)` says whether a slot takes an item: the slot's
`inventoryType` against the item's base's (item-extractor's, from the base's
template), the item class where the slot names some (`LifeFlask`,
`ManaFlask`, `UtilityFlask` for a charm), and in an off hand slot also a
one-hand weapon (its item class's `ONE_HAND` flag: a dagger, a claw, a
one-hand sword, axe or mace, a spear, a flail, a sceptre, a wand).
With Giant's Blood among `rules` (`slotTakes(data, slotId, item, rules)`),
a two-hand sword, axe or mace goes in the off hand too. A unique goes where
its base goes. What the main hand allows beside it is `wornEquipment`'s
(above).

## Charm slots

`charmSlots(data, belt)` counts the charm slots a belt opens: those of its
base's implicits ("Has (1-3) Charm Slots", `local_charm_slots`) and of its
explicits and enchantments ("Has +1 Charm Slot", `local_additional_charm_slots`;
"+1 Charm Slot", `num_charm_slots`), 6 at most: the game's panel has a frame of six,
seen on a screenshot of it, and no larger one, though its `Charm` keyword says "capped
at 3". A roll is the item's own (`implicits`, `explicits` and `enchants` of the
`ItemInstance`, one value per roll); an implicit without a value given counts
at the top of its range. The augments in its sockets count too
(`augmentStats` of item-core). No belt opens none.

`wornEquipment` counts the item in `Belt1` only when it is a belt, adds the "+1
Charm Slot" of the other items worn, of the augments in their sockets (Rune of
Liberation, Idol of Maxarius) and of the passives (`options.charmSlots`), 6
in all at most, and locks the charm slots past the count. One weapon set is
held at a time, so the set that adds the most counts, not the sets together. Whether
the game opens those without a belt, and what it does with a charm when the other set
is taken, was not tried.

## Runes on the body

The Martial Artist's Runic Meridians gives five sockets for runes on the body ("Tattooed
Runes"): a helmet's, two of a body armour, gloves' and boots', in that order
(paperdoll-extractor's `tattoos`).

- `tattooProblem(data, index, name)` says why a rune does not go in one, or `null`:
  `unknown`, `no-socket`, or `slot`: the game keeps it off the body
  (`canSocketInMartialArtistSlots`), or it has no line for the socket's item class, for
  armour or for all equipment.
- `wornTattoos(data, runes)` gives each socket with the rune given for it, the rune's
  slots that apply there and its `problem`.
- `tattooStats(data, runes)` gives the stats of those that go there, each with its value.

```ts
import { readFileSync } from 'node:fs';
import { tattooProblem, tattooStats } from '@poe2-toolkit/paperdoll-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = {
  layout: read('./public/paperdoll/paperdoll.json'),
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

console.log(tattooProblem(data, 0, 'Metadata/Items/SoulCores/RuneSpecial9'), tattooProblem(data, 4, 'Metadata/Items/SoulCores/RuneSpecial9')); // slot null
console.log(tattooStats(data, ['Metadata/Items/SoulCores/RuneStrengthGreater'])); // [ { stat: 'additional_strength', value: 12 } ]
```

A character without the passive may still have runes there, as in the game's data: they
do nothing, so ask for the stats only with the sockets. A rune's limit is not checked:
whether the game counts it over the five was not seen.

## What the equipment gives: its stats

`equipmentStats(data, equipment, options?)` lists what everything worn gives with one
weapon set held, one entry per value, each with its `source`: `{ kind: 'item', slot, source }`
with item-core's source in the item (a mod, a socketed augment, a jewel), or
`{ kind: 'tattoo', socket, name }`, a rune on the body. item-core's `statTotals` sums them.

- Only what is worn counts: an item its slot does not take, a blocked off hand and a locked charm give nothing. The
  Transcendent limbs are items as any other.
- The options are `wornEquipment`'s, with `weaponSet` (the set held, 1 without it) and `tattooedRunes`, the runes on the
  body by socket, which count only with `tattoos: true`.
- A `local_...` stat is of its item, not of the character. It is in the list with its slot: read past it where you add
  items together.
- A stat that acts on other items (`equipped_rings_effect_of_bonuses_+%`) is one more value, applied to nothing.

## Strength, Dexterity and Intelligence

`characterAttributes(base, stats)` works the three attributes out of the class's own and the
stats of the tree and the equipment together. It knows which stats give an attribute
(`base_strength`, `additional_strength_and_dexterity`, `additional_all_attributes`) and which
raise it (`strength_+%`, `all_attributes_+%`):

```ts
import { characterAttributes } from '@poe2-toolkit/paperdoll-core';

const { attributes, breakdown, notApplied } = characterAttributes({ str: 7, dex: 7, int: 15 }, [
  { stat: 'base_strength', value: 5, from: 'an attribute node' }, // tree-core's treeStats
  { stat: 'additional_all_attributes', value: 10, from: 'an amulet' }, // equipmentStats
  { stat: 'strength_+%', value: 10, from: 'a passive' },
]);

console.log(attributes); // { str: 24, dex: 17, int: 25 }: as gem-core's supportCapacity takes them
console.log(breakdown.str.flat.map(({ from }) => from)); // ['an attribute node', 'an amulet']
console.log(notApplied); // []
```

The base is tree-core's `ClassDef` (`baseStr`, `baseDex`, `baseInt`). An entry may carry
anything beside its `stat` and `value`: `breakdown` gives it back as it came, so the sources
of `treeStats` and `equipmentStats` stay with their values.

- **Proved in the game:** the sum, and one percent on it. A level 57 Blood Mage's 32, 70 and 162 of its character panel are a
  test, and so is its Intelligence with 6% increased: 171.72, shown as 172. The percent raises the class's own too, and the
  result is not rounded down.
- **Not seen in the game:** several percents on one attribute, which are added up here, and a fraction under a half, which is
  rounded down here: to the nearest whole number, as Path of Building does it.
- **`notApplied`** lists the stats met that change an attribute and are not counted, as how the game counts them was not
  seen: "20% less Attributes", "Body Armour grants 20% increased Strength", "5% increased Attributes per Socket filled".
  So are what changes all that an item, a jewel or a passive gives, whether or not that has an attribute: the bonuses of
  the rings raised, a ring that reflects or disables the other one (Kalandra's Touch), the effect of small passives, Strength from passives in a jewel's radius made Dexterity, passives
  conquered by a historic jewel. And so is an attribute a jewel gives to the passives in its radius (item-core's
  `radiusPassives`). With any there, the attributes are not certain.

## Fire, Cold, Lightning and Chaos Resistance

`characterResistances(stats, options?)` works the four resistances out of the same stats: those of the tree and the
equipment together. It knows which stats add to a resistance (`base_fire_damage_resistance_%`,
`base_resist_all_elements_%`, `cold_and_chaos_damage_resistance_%`) and to its maximum:

```ts
import { characterResistances } from '@poe2-toolkit/paperdoll-core';

const { resistances, notApplied } = characterResistances(
  [
    { stat: 'base_fire_damage_resistance_%', value: 125, from: 'the items' }, // equipmentStats
    { stat: 'base_fire_damage_resistance_%', value: 10, from: 'a quest' }, // tree-core's treeStats
    { stat: 'base_maximum_fire_damage_resistance_%', value: 1, from: 'a passive' },
  ],
  { areaPenalty: 40 },
);

console.log(resistances.fire.value, resistances.fire.uncapped, resistances.fire.maximum); // 76 95 76
console.log(resistances.fire.added.map(({ from }) => from)); // ['the items', 'a quest']
console.log(resistances.cold.value, resistances.chaos.value); // -40 0
console.log(notApplied); // []
```

- **`uncapped`** is the panel's number in brackets, **`value`** the one before it: `uncapped`, no higher than `maximum`.
  The maximum is 75 with what adds to it, 90 at most, as the game's own text says.
- **`areaPenalty`** is of the area the character is in, not of the character, so you say it: a positive number, as the game
  writes it. A resistance "unaffected by Area Penalties" and Chaos do not get it: `areaPenalty` in the result is what each got.

| Area | Penalty | Known from |
|---|---|---|
| a hideout | 0 | the game's panel |
| Act 1 | 0 | Path of Building |
| Act 2 | 10 | the game's panel |
| Act 3 | 20 | Path of Building |
| Act 4 | 30 | Path of Building |
| areas of level 54 to 59 (Act 5) | 40 | the game's panel and its text |
| areas of level 60 to 64 | 50 | the game's text |
| areas of level 65 and up | 60 | the game's text |

The numbers are in no table of the game's data: the text is `ClientStrings` `ActIntroInterludeResistancePenalty`.

- **Proved in the game:** the sums and the penalty. A level 57 Blood Mage's four resistances in its hideout, in Act 2 and in Act 5 are
  a test.
- **Not seen in the game:** a raised maximum, and a resistance unaffected by area penalties. They go by the game's texts.
- **`notApplied`** is as for the attributes: the stats met that change a resistance and are not counted. They have a rule of
  their own ("Chaos Resistance is doubled", "Your Maximum Resistances are 75%"), hang on a condition ("while on Low Life", "while
  you have a Totem", "per Power Charge"), have a value that only names what they grant (the affinities of Pale Sovereign's
  Demand, the legacies of Mageblood), or change what other parts give. With any there, the resistances are not certain.
- **What is active at the moment is not in it:** the buffs of skills (Purity of Fire), a curse on the character, a charm in
  effect. They are in no stat of the tree or the equipment, so `notApplied` does not name them either.

## What it reads of the data

`PaperdollCoreData` is `{ layout, items, mods, augments }`: the `slots` of
paperdoll-extractor's `PaperdollData`, item-extractor's items (`name`, `itemClass`,
`inventoryType`, `classFlags`, `twoHanded`, `icon`, `implicits`, `socketsAs`, a unique's
`variants`, and `width` and
`height` handed on) and mod-extractor's mods (`rolls`), each by its id,
rune-extractor's augments (`augments`, optional: without them the charm slots
they add are not counted; `slotClasses`, `slotFlags`, `type`, `effectStat`,
`effectStats`, `canSocketInMartialArtistSlots`)
and the uniques' definitions an app supplies (`uniques`, optional: the art an
option picks). The shapes are spelled out in the package (`DollSlot`,
`DollItem`, `DollMod`), so it depends on no extractor; a test keeps the
extractors' types fitting them. `equipmentStats` takes `EquipmentStatsData`, the same with what item-core's
`itemStats` reads of an item (its README says what), and with item-extractor's `qualityTypes` for an item with a Catalyst's quality.

## Upgrading from 0.2

0.3 moved the scene to [`@poe2-toolkit/paperdoll-scene`](../poe2-paperdoll-scene).
Import `buildScene` and the types `PaperdollScene`, `Scene*`, `DollLayout*`,
`DollBox`, `DollArt` and `DollAugment` from there, with the same arguments and
results. The data `buildScene` takes is now `PaperdollSceneData`;
`PaperdollCoreData` is the part of it the rules read.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
