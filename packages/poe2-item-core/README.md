# @poe2-toolkit/item-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/item-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/item-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=items)**: the Items sheet shows what this package produces, with the code that gets it.

A **Path of Exile 2 item as a player has it**: its base, rarity, quality, mods,
sockets with the augments in them (runes, soul cores, idols) and jewel sockets
with the jewels in them (Tabula Rasa's six). And which augment or jewel goes in
which item, by the game's data, not by a hand list. And what the item gives, stat
by stat, each value with its source.
Framework-agnostic, no DOM. Its one dependency is
[`@poe2-toolkit/mod-core`](../poe2-mod-core), the game's rules of mods (pure code,
no file read), which `assembleItem` checks mods by.

**Code only.** This package contains no game data. The bases come from
[`@poe2-toolkit/item-extractor`](../poe2-item-extractor), the augments from
[`@poe2-toolkit/rune-extractor`](../poe2-rune-extractor).

## Install

```sh
npm install @poe2-toolkit/item-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { newItem, socket, socketedAugments, socketProblem } from '@poe2-toolkit/item-core';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// item-extractor's, rune-extractor's and mod-extractor's data, as their CLIs write it.
const data: ItemInstanceData = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

// A rare body armour: as many empty sockets as its base rolls (2).
let armour = newItem(data, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', 'rare'); // Vaal Cuirass

armour = socket(data, armour, 0, 'Metadata/Items/SoulCores/RuneEnhance');
console.log(socketProblem(data, armour, 1, 'Metadata/Items/SoulCores/RuneEnhance')); // null: a second one goes in
console.log(socketProblem(data, armour, 1, 'Metadata/Items/SoulCores/RuneConvertFire')); // 'slot': it goes in a wand, a staff or a sceptre

armour = socket(data, armour, 1, 'Metadata/Items/SoulCores/RuneFire');
console.log(armour); // { base: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', rarity: 'rare', sockets: ['Metadata/Items/SoulCores/RuneEnhance', 'Metadata/Items/SoulCores/RuneFire'] }

// What its tooltip reads of the sockets: the augments, and their slots that apply to it.
const { augments, augmentSlots } = socketedAugments(data, armour);
console.log(augmentSlots); // ['Armour']

// tooltip-core then shows the augments' lines for the item's slots, summed, as the game does.
// mod-extractor's stat descriptions and tooltip-extractor's data, as their CLIs write them.
const tooltip = buildTooltip(
  {
    kind: 'item',
    base: armour.base,
    items: data.items,
    mods: data.mods,
    descriptions: read('./public/mods/stat-descriptions.json'),
    rarity: armour.rarity,
    augments,
    augmentData: data.augments,
    augmentSlots,
  },
  read('./public/tooltips/tooltips.json'),
);
console.log(tooltip.sections.flat().map((line) => line.map((span) => span.text).join('')));
```

## The item

```ts
interface ItemInstance {
  base: string;                 // the base's id, a key of item-extractor's data (Metadata/Items/Belts/FourBelt9)
  unique?: string;              // a unique's id, for a unique on that base (The Immortan, shown as The Road Warrior)
  rarity: 'normal' | 'magic' | 'rare' | 'unique';
  itemLevel?: number;           // no mod of a higher level is on it
  quality?: number;
  qualityType?: string;         // the kind a Catalyst gave, a key of item-extractor's qualityTypes (JewelleryQualityMana)
  corrupted?: boolean;
  twiceCorrupted?: boolean;     // corrupted a second time, beside corrupted
  sanctified?: boolean;
  mirrored?: boolean;
  hinekorasLock?: boolean;      // under Hinekora's Lock
  foil?: boolean;               // a unique's foil version
  exceptional?: boolean;        // an Exceptional base's socket: one more than the base's limit
  implicits?: { id: string; values: number[] }[]; // the base's implicits as rolled, by mod-extractor's key
  explicits?: { id: string; values: number[] }[]; // mod-extractor's keys and one value per roll, with its marks (fractured, crafted, desecrated)
  enchants?: { id: string; values: number[] }[];  // a corruption's mods, and an amulet's instilled notables
  sockets: (string | null)[];   // each empty or an augment's id, a key of rune-extractor's data
  jewels?: (ItemInstance | null)[]; // jewel sockets, each empty or holding a jewel, itself an item
  picks?: Record<string, string>; // a unique's options, as picked for it (each choice of its definition to an option)
  socketsDestroyedBy?: string;  // the augment that destroyed its sockets to make jewel sockets (Cadigan's Epiphany)
}
```

A plain object: keep it, send it, store it as JSON. The functions never change
the item they are given; they return a new one.

**Hinekora's Lock goes with the first change.** The game's text says "The Lock is
removed when this item is modified", so `socket`, `unsocket`, `socketJewel` and
`unsocketJewel` give the item without `hinekorasLock`. The functions that put an
item together or read one back (`assembleItem`, `withQuality`, `withAugments`,
`withSockets`, `withJewels`, `withJewelSockets`) keep it. An app that changes an
item in another way, a new mod or a quality a currency added, takes the Lock off
itself.

A unique is given by its base: item-extractor has no base for a unique (the
game's data does not link them), so the caller says which base it is on.

**An id names one base, a name may be several.** The game gives one name to several
bases (item-extractor's `baseVariants` lists their ids): Two-Stone Ring is three, each
of its own pair of resistances, Shrine Sceptre three that grant Purity of Fire, of Ice
or of Lightning, and one only a unique is on (`uniqueOnly`), which `assembleItem` puts no
other item on. Every function here takes the id. Finding the id of a name is the app's.
`itemBase(data, item)` gives the base of an item, `undefined` for one the data does not have.

```ts
import { readFileSync } from 'node:fs';
import { assembleItem, itemBase } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json') };

// The Two-Stone Ring of fire and lightning resistances, its implicit as rolled.
const ring = assembleItem(data, { base: 'Metadata/Items/Rings/FourRing13b', implicits: [{ id: 'RingImplicitFireLightningResistance', values: [14] }] });

console.log(itemBase(data, ring)!.name, itemBase(data, ring)!.implicits); // Two-Stone Ring [ 'RingImplicitFireLightningResistance' ]
```

**Sockets are the item's own.** `sockets` holds as many as the item has, set
with `withSockets`. A dropped item has its base's `maxSockets` at most
(item-extractor, from the base's template: 2 on body armour and two-hand
weapons, 1 on other armour and weapons, 0 on jewellery, 1 on jewellery with a
hidden socket), and `newItem` gives that many. How many it may have is
`socketLimit(data, item)`:

- the base's `maxSockets`, a unique's its definition's `sockets` where it gives
  them, or a "Has 3 Sockets" mod's count in its place, or
  none with "Has no Sockets", and none on a unique with jewel sockets of its
  own (Tabula Rasa);
- plus each "+1 to maximum Sockets" mod;
- on a base that takes sockets past its limit (its `socketCap` above its
  `maxSockets`: weapons and armour), one more for an `exceptional` item and one
  more for a `corrupted` one;
- never more than the cells the base takes (`width` x `height`).

**Quality has a limit too.** `qualityLimit(data, item)` is a "Maximum Quality is
40%" mod's or augment's (Legacy of Serle's Grit in a one-hand mace), else the base's plus each "+20% to Maximum Quality": the base's is
its `qualityCap` (weapons, armour, rings and amulets: a Vaal Infuser's 30%, which
may leave the item uncorrupted), except on a flask or a charm (class flag
`FLASK`), where only corruption reaches it (23%): there it is its `maxQuality`
until the item is corrupted. A mod's value is the item's roll, or the top of its range for a
base implicit the item lists no value for. The mods are mod-extractor's, given
as `data.mods`; without them only the base counts. The three limits also read what
the augments in the item's sockets add, from `data.augments`.
`qualityLimitOf(base, stats, corrupted)` is the same rule for an item held some other
way: its base, and the stats of its mods and augments with their values.

**A Catalyst's quality has a kind.** On a ring, an amulet or a jewel, `quality`
raises the mods of one kind, `qualityType`: a key of item-extractor's
`qualityTypes`. The item keeps its mods' values as rolled, without the bonus, as
Path of Building's exports have them; [`itemStats`](#what-an-item-gives-its-stats)
gives them raised, and tooltip-core shows them so.

**Enchantments are apart from the other mods** (`enchants`), as the game shows
them. There are two kinds (mod-core's `enchantmentKind`): the mods a
corruption puts on an item (`CorruptionIncreasedSpirit1`, the stronger
`CorruptionUpgrade...` and Headhunter's own `HeadhunterCorruption...`), and the notables an amulet is instilled with. A notable is
the mod `GrantedPassive` (`GrantedPassive2` to `4` for a second to a fourth) with
the notable's skill id for its value: `{ id: 'GrantedPassive', values: [57190] }`
is Doomsayer.

How many of each an item holds is `enchantLimits(data, item)`, `{ instilled,
corruptions }`. Two notables where the item can be instilled (`canBeInstilled`), or one and as
many as its mods add (`local_item_can_have_x_additional_enchantments`, "Can have 3
additional Instilled Modifiers": Strugglescream's four). The two are of amulets on
trade (Distorted and Twisted ones, normal and not corrupted, 1.0.1.2.2), where none but
a unique has three: nothing in the data says what lets them, so any item is let have two. Two of a corruption on a corrupted item: a
Vaal Orb's and an Architect's Orb's, or both of an "On Corruption, Item gains two
Enchantments". Eight on Glimpse of Chaos, which can be modified while corrupted. No
table holds the two or the eight: no item of 81 players' builds (1.0.1.2.2) has more
than two, and the eight are Glimpse of Chaos's own mods, each once, as one on trade has them. Whether an
Architect's Orb gives an item with two a third, we have not seen.

**Three marks of a mod are the item's to say** (`fractured`, `crafted`,
`desecrated` of an `ExplicitMod`): no data tells them from the mod itself. A fractured
mod is locked on the item, and the item's level requirement counts two fifths of its
level, not four.
A crafted one was guaranteed by a currency. A desecrated one was revealed by a
desecration: it may be of the desecrated pool or any mod of the base's, so an app keeps
the mark for the second kind.

**`exceptional` is the socket alone.** The game calls an item Exceptional for
"Quality over maximum or an additional Augment Socket" (`KeywordPopups`
`ExceptionalItem`). Quality over the maximum needs no flag: `qualityLimit` allows
it on any weapon or armour.

**Where the numbers come from.** Some are only in the game's texts, in no column:
78% to 122% of a sanctified item (`KeywordPopups` `Sanctified`), 30% quality
(20% and the Vaal Infusers' "up to 10%", `CurrencyItems`). Some are in no table
or text of the data at all: a corrupted flask's 23% quality, the one socket more
of a corrupted item (the only text near it, the Tainted Jeweller's Orb's, says
"adds or removes"), and that no unique jewel goes in an item's jewel socket.

**One crafted mod, and one more with Astrid's Creativity.** `craftedLimit(data, item)` is
the one of the game's text ("An item can only have one Crafted Modifier", `KeywordPopups`
`Crafted`), plus each `local_can_have_additional_crafted_mods` ("Can have 1 additional
Crafted Modifier") of the item's mods and of the augments in its sockets. That rune alone
has the stat (1.0.1.2.2), and no augment replaces it: it is socket-bound.

**So do prefixes and suffixes.** `affixLimits(data, item, rarity)` is
mod-core's `AFFIX_LIMITS` for the rarity (1 + 1 magic, 3 + 3 rare), plus
each "+N Prefix Modifier allowed" and "+N Suffix Modifier allowed" of the item's
mods (`local_maximum_prefixes_allowed_+`, `local_maximum_suffixes_allowed_+`),
its base's implicits among them: a rare Dusk Amulet (+1 prefix, -1 suffix) takes
4 prefixes and 2 suffixes, a magic one 2 and none. An augment in a socket counts
too: Serle's Triumph ("+1 Suffix Modifier allowed") takes a rare bow to 3 and 4. Never below 0; none on a
normal item. A rare jewel takes 2 and 2, one more with a Liquid Emotion's "+1
Prefix Modifier allowed" or "+1 Suffix Modifier allowed". Corruption
may add one mod more of either kind: 3 + 2 or 2 + 3, and with that Liquid Emotion's
mod 4 + 2 or 3 + 3. The limits then have a `total`, one more than the uncorrupted
jewel's two together.
No table or item template says the jewels' limits: they are the game's, by the
jewels players have (1.0.1.2.2). Of 98 uncorrupted rare jewels in players' builds
none has more than 2 of a kind; on the game's market no corrupted one has 4 of a
kind, or 3 of each, without the Liquid Emotion's mod. A jewel from before 1.0 can
have more. Give it to mod-core's `addableMods` and `rollMods` as
`limits`.

**Mods are data.** The rules of which mod rolls on an item are
mod-core's (`addableMods`, `spawnWeight`, `gameTier`). item-core keeps the
item's mods and does not repeat those rules.

## Which augment goes where

An augment's effects each name a slot: `Martial Weapon`, `Wand or Staff`,
`Armour`, `Helmets`, `All Equipment`. `augmentSlots(base, augment)` gives the
slots that apply to a base:

- a slot whose item classes take the base's class (rune-extractor's
  `slotClasses`: `Wand or Staff` takes `Wand` and `Staff`);
- a slot whose item class flag the base's class has (`slotFlags` against
  item-extractor's `classFlags`: `Martial Weapon` needs `WEAPON`, which a bow,
  a sword or a crossbow has and a wand does not; `Armour` needs `ARMOUR`, which
  helmets, body armours, gloves, boots, shields and foci have);
- a slot that names neither, `All Equipment`, on any base.

Jewellery that gains bonuses from socketed items as though it was other gear
(item-extractor's `socketsAs`: a Grasping Ring as `Gloves`) takes augments as
that gear: its class, and the `ARMOUR` flag.

**An item's mods may add to its base's slots.** `itemAugmentSlots(data, item,
augment)` gives the slots that apply to one item, and is what every function here
goes by:

- "This item gains bonuses from Socketed Items as though it was a Shield"
  (Darkness Enthroned's `local_item_benefit_socketable_as_if_shield`): the slots of
  that gear, in place of its own. The data does not say which kind of shield, so a slot
  of some kinds alone ("Parrying Shields") does not apply;
- "...from Socketed Soul Cores as though it was also a Helmet" (Atziri's Splendour's
  `local_soul_core_gain_benefits_from_helmet_as_well`): for an augment of that kind,
  the slots of that gear beside its own.

It reads `data.mods`; without them it gives the base's slots.

```ts
import { readFileSync } from 'node:fs';
import { itemAugmentSlots } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json') };

const belt: ItemInstance = {
  base: 'Metadata/Items/Belts/FourBelt11', // Fine Belt
  unique: 'Darkness Enthroned',
  rarity: 'unique',
  sockets: [null, null],
  explicits: [{ id: 'LocalItemBenefitSocketableAsIfShieldUnique__1', values: [1] }],
};

console.log(itemAugmentSlots(data, belt, data.augments['Metadata/Items/SoulCores/RuneOfTheAncients13'])); // [ 'Shields' ]
```

`augmentStats(data, item)` gives each stat the augments in the item's sockets give
it, with its value, for those slots alone, in socket order; a stat two of them give
comes twice. None without `data.augments`. The values are the augments' own: the limits
(`qualityLimit`, `affixLimits`, `craftedLimit`) read them, and no item seen in the game says
whether a limit is raised.

What the item shows of its augments is raised by its mods, and tooltip-core does it with two
functions of this package. `augmentEffect(stats, augment)` is by how many percent: "increased
effect of Socketed Augment Items", and that of the augment's kind (rune-extractor's
`effectStat`). `raisedStats(stats, effect)` raises each value of one augment, its fraction
dropped, before anything is summed; a value the game never scales (`scalable: false`) stays. Six Soul Cores of Azcapa of 10% with 16% more are 66% in the game; Path of
Building, which raises their sum, has 69%.

```ts
import { readFileSync } from 'node:fs';
import { augmentStats, newItem } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json') };

const crossbow = { ...newItem(data, 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1', 'rare'), sockets: ['Metadata/Items/SoulCores/RuneOfTheAncients16'] }; // a Makeshift Crossbow, Rune of Liberation

console.log(augmentStats(data, crossbow)); // [ { stat: 'num_charm_slots', value: 1 } ]
```

`socketProblem(data, item, index, name)` says why an augment does not go in a
socket, or `null` when it does:

| Problem | Why |
|---|---|
| `unknown` | the data has no such base or augment |
| `no-socket` | the item has no socket at that index |
| `socket-bound` | the socket holds a socket-bound augment (`socketBound`), which cannot be replaced |
| `slot` | none of the augment's slots applies to the item (`itemAugmentSlots`) |
| `unique` | the item is a unique and the augment goes in none (`canSocketInUniqueItems`: the Aldur runes) |
| `jewellery` | the base is jewellery and the augment goes in none (`canSocketInJewellery`) |
| `corrupted` | the item is corrupted or sanctified and the augment goes in none of those |
| `limit` | the item's other sockets hold as many of the augment's limit as it may: one of a soul core limited to 1, one Ancient Augment whichever, one of Aldur's Legacy whichever (rune-extractor's `limit.shared`) |
| `only` | the item's mods let in another kind of augment: "Only Soul Cores can be Socketed in this item" (Atziri's Splendour), "...Runes" (`augmentsTaken`) |

Which kinds of augment an item takes is `augmentsTaken(data, item)`, from its
mods: `local_can_only_socket_soul_cores` and `local_can_only_socket_runes`, the
kind as rune-extractor's `type` (`Soul Core`, `Rune`); `null` where its mods say
nothing. It reads `data.mods` and throws for an item with mods without them.

`heldProblem(data, item, index, name)` asks the same of an item a player has: an
augment that goes in no corrupted or sanctified item may have gone in before, and is
no problem there. A unique's sockets come from its definition (`data.uniques`);
without one, from the item.

`socket(data, item, index, name)` puts the augment in, in place of what was
there, and throws, saying why, where it does not go. `unsocket(item, index)`
empties a socket: the game takes no augment out, it only puts another in its
place, but a planner empties one freely. `withSockets(item, count)` sets how
many the item has (the first kept with what they hold), `newItem(data, base,
rarity?)` makes one with its base's sockets, all empty.

### The tags an item carries

A mod's spawn weights read the item's tags (mod-core's `canRoll`). Those
are its base's and the ones its socketed augments give it: a warping rune's
effect ("Body Armour: Can roll Soul modifiers", rune-extractor's `itemTags`)
gives a body armour `soul`, and the Soul mods roll on it. `itemTags(data, item)`
gives them, each once, those of an augment's slots that apply to the base only;
`augmentTags(augments, base, names)` gives the augments' alone. A base the data
lacks has none.

```ts
import { readFileSync } from 'node:fs';
import { itemTags, newItem, socket } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json') };

const armour = socket(data, newItem(data, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', 'rare'), 0, 'Metadata/Items/SoulCores/RuneWarpingSoulInfluence'); // Medved's Tending

console.log(itemTags(data, armour)); // [ 'armour', 'body_armour', 'default', 'str_armour', 'vaal_basetype', 'soul' ]
```

`withAugments(data, item, names)` puts the augments of a list in the item's
sockets, by socket, each where `socketProblem` lets it in and the rest left
empty; one that went in before the item was corrupted or sanctified stays: for an item read back from a link or a store, which may name an
augment that does not go there. `withQuality(data, item, quality, qualityType)` keeps the
quality to `qualityLimit`; without a `qualityType` the item keeps its own, and an
item left with no quality has none.

## An item from its parts

`assembleItem(data, parts)` puts an item together from the parts an app stores
(`ItemParts`: a base or a unique with its picks, the rarity, item level,
quality, flags, mods, an augment per socket, a jewel per jewel socket), each
part checked by the game's rules. It gives an item the game can have, the same
for the paper doll and the tooltip, or throws `ItemPartsError` with every
problem of the parts (`problems`, each an `ItemProblem`): it never gives an
item the game cannot have, and never leaves a part out. A mod whose spawn
weights keep it off the base goes on where a source in `data.modSources` puts
it there (mod-core's `ModSource`: an app's own, a mod seen on trade; an essence's, `essenceSources`; the Genesis Tree's,
`genesisTreeSources`; a Liquid Emotion's, `liquidEmotionSources`; those of a
Martial Artist's Fists of Stone, `stonefistSources`).

```ts
import { readFileSync } from 'node:fs';
import { assembleItem, ItemPartsError } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json') };

// A magic body armour with a prefix and a rune.
const armour = assembleItem(data, { base: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', rarity: 'magic', itemLevel: 80, explicits: [{ id: 'IncreasedLife1', values: [15] }], sockets: ['Metadata/Items/SoulCores/RuneEnhance', null] });

console.log(armour.explicits, armour.sockets); // [ { id: 'IncreasedLife1', values: [ 15 ] } ] [ 'Metadata/Items/SoulCores/RuneEnhance', null ]

// Given a second prefix and a rune its slot does not take: no item the game can have.
try {
  assembleItem(data, {
    base: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8',
    rarity: 'magic',
    explicits: [
      { id: 'IncreasedLife1', values: [15] },
      { id: 'LocalIncreasedPhysicalDamageReductionRatingPercent1', values: [20] },
    ],
    sockets: ['Metadata/Items/SoulCores/RuneEnhance', 'Metadata/Items/SoulCores/RuneConvertFire'],
  });
} catch (error) {
  console.log((error as ItemPartsError).problems);
  // [ { part: 'explicit', index: 1, id: 'LocalIncreasedPhysicalDamageReductionRatingPercent1', problem: 'limit' },
  //   { part: 'socket', index: 1, id: 'Metadata/Items/SoulCores/RuneConvertFire', problem: 'slot' } ]
}
```

Every part is read before it throws, so `problems` names them all, in order:

- **A unique** (`unique`) comes from its definition (`data.uniques`) at its
  `picks` (part `pick`, `unknown`, for an option it does not offer); a definition that does not
  fit the data is a `definition` problem. Its mods are its definition's, at the
  values given (the top of the line's range where none is), each one of its
  lines (`not-in-definition`) within its range; on a `corrupted` one an explicit's value may be 78% to
  122% of it (below); a `base` other than its
  definition's is `unique-base`, a rarity other than `unique` `not-on-base`.
- **A Vaal unique modifier** (mod-core's `isVaalUnique`) is one a Vaal Cultivation Orb puts on a unique:
  "Replaces up to 2 modifiers on a Corrupted Vaal Unique". It goes on a unique of the `Vaal` (the `id` of
  item-extractor's `origin`; `not-in-definition` on another), `corrupted` (`not-corrupted`), two at most
  (`limit`), none twice (`duplicate`), each within its roll, and takes the place of one of the unique's own the parts
  leave out. The modifiers of Fists of Stone (`transformedFrom`) go on gloves worn as them alone, and there the ones they
  come from do not (`not-in-definition`). With one among the explicits, give every modifier the unique still has: those
  left out are the replaced ones. Where more are left out than there are Vaal ones that go on, nothing says which were
  replaced, and each is `missing`. Fewer may be: some uniques have a hidden modifier to
  replace. The data does not say which Vaal modifier goes on which unique, so that is not checked. A definition's
  `text` line cannot be replaced: no mod stands for it.
- **A base only a unique is on** (item-extractor's `uniqueOnly`) is `not-on-base` for
  any other item.
- **A base** takes the rarity given, else the one its explicits fit (none
  normal, within a magic item's `affixLimits` magic, else rare); one the base does
  not have (a rare flask) is `not-on-base`. Its implicits are the base's own
  (`not-implicit`) within their rolls. Its explicits go on in order, each after
  those before it, by mod-core's rules: a prefix or a suffix
  (`not-affix`), not there already (`duplicate`), in the base's mods domain and
  spawn weights against the item's tags, the base's and those the augments
  in the item made add (`itemTags`: not a rune its socket does not let in, nor
  one Cadigan's Epiphany destroys), or desecrated on a rare item where those
  spawn weights let it on, or Bloodforged (mod-core's `goesOn`; with `data.bones`, its
  `bones`, where one of them puts it: the `GenesisTree*` mods on jewellery only so)
  (`not-on-base`), one
  desecrated mod at most unless the item is corrupted (`limit`: a bone
  desecrates an item without one; Omen of Putrefaction's up to six corrupt it), of a `spawnLevel` within `itemLevel` (`item-level`: an abyss mod's is 1, though its level is 65; a mod
  one of `data.modSources` puts there, an essence's, goes on at any level),
  sharing no family (`family`), with a slot of its kind left at the rarity
  (`limit`: `affixLimits`, 1 + 1 magic and 3 + 3 rare, 2 + 2 a rare jewel, with what the
  item's mods allow, none normal), as many values as rolls, each a number
  (`values`), each within its roll (`range`).
- **A sanctified item** (`sanctified`) has each mod's values as far as 78% to
  122% of its roll (rounded out, a negative roll's either way): the game's own
  rule, its `Sanctified` keyword: "multiply the values of an items modifiers by
  a random value ranging from 78% to 122% for each modifier". `sanctifiedRange([min, max])`
  gives how far that takes a roll. A value that stands for a name or a passive (mod-extractor's `named`, `passive`:
  Mageblood's legacy) is no amount and keeps its roll: `multipliedRange(roll, range)` is the range by that rule.
- **A corrupted unique** may have its explicit mods multiplied the same way, a fixed value too: a Meginord's
  Girdle with "83% increased Flask Charges gained" in place of 100% and "Gain 35 Rage" of a roll of 5 to 30. No text
  of the game says so; it is what players' items have (1.0.1.2.3). On such an item every fixed value
  differs, each by its own number, its implicits are within their rolls, and none seen had an enchantment of a
  corruption, so it looks like one outcome of a corruption beside that one. Only the values are checked,
  by `uniqueModProblems` the same.
- **Marks**: one `crafted` mod, a second with Astrid's Creativity in a socket (`limit`: `craftedLimit`); a `fractured` one not on
  a base whose `canBeFractured` is false nor on a desecrated mod (`not-fracturable`); none both `crafted` and
  desecrated (`not-craftable`: no text of the game says so, but each is put on as a mod of its own, and a search of
  the market for one, on Fire Resistance, found none, 1.0.1.2.3); fractured ones, any
  number of them (a Holy Longsword on the market has five); a Bloodforged mod ("of Blood") is always
  `fractured` (`not-fractured`) and one on an item (`limit`), as the game's Bloodmark says; a mod marked `desecrated` as one of the
  desecrated pool, one on an item that is not corrupted (`limit`), on a rare item
  (`not-rare`, and one makes the item rare where no rarity is given) of a class a bone of
  `data.bones` desecrates (`not-on-base`). A unique's mods by the same rules, by their marks alone, and one of the
  desecrated pool may have the mark, any number of them: Heart of the Well's own are of it, and
  those a desecration puts on Undying Hate. An implicit and an enchantment have no mark (`not-explicit`). A fractured mod may be of a level above the item's: a wand of item level
  8 has one of level 16 in the game (1.0.1.2.2). A Bloodforged one may not (`item-level`).
- **Enchantments** (`enchants`) are a corruption's or an instilled notable
  (`not-enchant`), each once (`duplicate`) and as many as the item holds of its kind (`limit`:
  `enchantLimits`). A corruption's needs a `corrupted` item
  (`not-corrupted`), goes on by its spawn weights (mod-core's `canCorrupt`, `not-on-base`; one that weighs
  nothing anywhere, as half the upgraded ones, on what its tags name, and with none
  on any item of its domain; Headhunter's own only on an item that steals modifiers, Glimpse of Chaos's on one that can be modified while corrupted)
  and has its values within its rolls. A notable goes on
  an item that can be instilled (`canBeInstilled`: an amulet, one a mod lets be, a
  helmet with a Raven-Touched Shard; `not-on-base`), its one value a skill id
  (`values`): which passive it is, is not checked.
- **`mirrored`** and **`hinekorasLock`** go on any item, **`foil`** on a unique (`not-unique`).
- **Item level** 1 to 100 (`itemLevel`, `range`); **quality** within
  `qualityLimit` (`limit`), its kind (`qualityType`) one `data.qualityTypes` has
  (`unknown`) for the item's class (`not-on-base`), with a quality (`limit`);
  `corrupted` where the base can be (`not-on-base`:
  its `canBeCorrupted`, not an omen or a soul core; not checked without the
  field); `twiceCorrupted` on a corrupted item (`not-corrupted`) where its base can be
  corrupted again (`not-on-base`: its `canBeTwiceCorrupted`, not a flask, a waystone or
  a tablet; not checked without the field), whatever number of enchantments it has; `sanctified` on a rare item (`not-rare`: the Omen of Sanctification's
  "Divine Orb used on a Rare item", so give `rarity: 'rare'` where the mods alone
  would make it magic); `exceptional` where the base can be one (`not-on-base`); `socketsDestroyedBy` an augment of
  the data (`unknown`) that makes jewel sockets on the base (`not-on-base`).
- **Sockets**: as many as `sockets` gives (none given: as many as its base
  rolls, or its definition gives, all empty), within `socketLimit` (`limit`), each augment where
  `socketProblem` lets it in (its problem). One that goes in no corrupted or
  sanctified item (Raven-Touched Shard, a warping rune) may have gone in before, and
  stays, with the mods and the notable it lets on; the socket corruption adds is
  empty, so no more of them than the item had sockets without it (`corrupted`).
- **Jewels**: one per jewel socket the item has (`no-socket` past them), each
  put together by `assembleItem` itself (`jewel`, with its own `problems`) and
  checked by `jewelProblem`.

An unknown base, unique or mod is `unknown`. Values are raw, as `ItemMod` holds
them. The data is `{ items, augments, mods, uniques?, modSources?, bones?, qualityTypes? }` (`AssembleData`); a mod
needs mod-extractor's `domain`, `generationType`, `families`, `level`,
`spawnWeights` and `rolls` (`spawnLevel` where it has one), a base its `modDomain`, `tags` and `rarities`
(item-extractor's). With mod-extractor's `domainId` and item-extractor's
`modDomainId` beside them, an explicit's domain is matched by the number: a
waystone's domain (6) has no name, so only the number puts its mods on it.

**Give no `itemLevel` for a player's item.** The rule is what the item level rolls,
and items in the game carry mods above it: Forgemarks upgrade a mod's tier on an item
of level 35 or less, and 7 of 748 items of players (1.0) had mods a tier or two above
their level for no reason we found. Give it for an item an app builds, where the player
picks among what the level offers.

`withAugments` and `withJewels` keep an item valid without a word on what they
leave out; `assembleItem` takes nothing out and says what does not fit.

### A Martial Artist's gloves: Fists of Stone

Way of the Stonefist transforms the gloves a Martial Artist wears: their base to
Fists of Stone (Runeforged ones, by the name, to Runeforged Fists of Stone), each
explicit mod to a related one (mod-extractor's `transformedFrom`). An export of a
character's equipment holds them so, and `assembleItem` takes them so:

- a rare or magic pair by its base, with `stonefistSources(mods)` in `data.modSources`.
  Its mods count as what they were on the gloves: their families, prefixes,
  suffixes and desecrated ones;
- a unique with the id of Fists of Stone as its `base` beside `unique`. Its definition is read as
  transformed, `itemDefinition(data, item)`: each mod's transformed one in its place at
  that one's own ranges, the base's implicits, its sockets and choices. A mod left out
  of the parts is made at the top of its range, as any unique's.

`isTransformed(data, base)` tells such a base, by its implicits. Checked against four
players' pairs and two tooltips of the game (1.0.1.2.2). Not known, so not checked: what
becomes of a mod without a transformed one (`CriticalStrikeChance1`), which is let stay
as it is, as any ordinary mod is on a rare pair; how the values carry over. An export of a corrupted pair does not say that it
is corrupted: give `corrupted: true` for one with a corruption's enchantment or with more
than one desecrated mod, which only a corrupted item has.

### An item from before a change

The game changes the rolls of its mods and leaves the items players have as they
are: a Voltaic Staff with "+158(209-248) to maximum Mana" is a real one.
`assembleItem` refuses it (`range`), as no item can be made so today. For an item a
player has, give `onLegacyValue`: each value outside its roll is kept and told,
and every other rule holds.

```ts
import { readFileSync } from 'node:fs';
import { assembleItem } from '@poe2-toolkit/item-core';
import type { ItemProblem } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json') };

const old: ItemProblem[] = [];
const staff = assembleItem(
  data,
  { base: 'Metadata/Items/Weapons/TwoHandWeapons/Staves/FourStaff3', rarity: 'rare', explicits: [{ id: 'IncreasedManaTwoHandWeapon9', values: [158] }] },
  { onLegacyValue: (problem) => old.push(problem) },
);

console.log(staff.explicits, old);
// [ { id: 'IncreasedManaTwoHandWeapon9', values: [ 158 ] } ] [ { part: 'explicit', index: 0, id: 'IncreasedManaTwoHandWeapon9', problem: 'range' } ]
```

A jewel's own problems come as its parts name them, without its socket.

## Jewel sockets

Some items have jewel sockets beside their augment sockets: Tabula Rasa six,
Safrin's Resolve, Eshtera's Path and Zaida's Longevity one each, gloves one once Cadigan's Epiphany is in them. A jewel
socket holds a jewel, which is itself an item: its base a jewel's (a Ruby's
`Metadata/Items/Jewels/JewelStr`), its rarity, its mods.

```ts
import { readFileSync } from 'node:fs';
import { jewelProblem, newItem, newUnique, socket, socketJewel, socketLimit } from '@poe2-toolkit/item-core';
import type { UniqueDefinition } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The two uniques as the app defines them (see "Uniques" below).
const uniques: UniqueDefinition[] = [
  { unique: 'Tabula Rasa', base: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase', jewelSockets: 6, explicits: [{ id: 'RemoveStatsFromTabulaRasa' }] },
  {
    unique: "Sekhema's Resolve Fire", // shown as Safrin's Resolve
    base: 'Metadata/Items/Rings/FourRingBase',
    jewelSockets: 1,
    explicits: [{ id: 'UniqueOnlySocketRubyJewel1' }, { id: 'UniqueItemFoundRarityIncrease15' }, { id: 'UniqueAllAttributes9' }, { id: 'UniqueColdAndLightningResPerFireResItem1' }],
  },
];
const data = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
  uniques,
};

// Tabula Rasa: its own six jewel sockets, all empty, and no augment socket beside them.
let tabula = newUnique(data, 'Tabula Rasa');
console.log(tabula.jewels?.length); // 6

const ruby = { base: 'Metadata/Items/Jewels/JewelStr', rarity: 'rare' as const, sockets: [] };
tabula = socketJewel(data, tabula, 0, ruby);

// A ring that takes Rubies alone: its mod says so.
const ring = newUnique(data, "Sekhema's Resolve Fire");
console.log(jewelProblem(data, ring, 0, { ...ruby, base: 'Metadata/Items/Jewels/JewelDex' })); // 'only'

// Cadigan's Epiphany destroys the augment sockets of gloves to make a jewel socket.
const gloves = socket(data, newItem(data, 'Metadata/Items/Armours/Gloves/FourGlovesStr1', 'rare'), 0, 'Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket');
console.log(gloves.sockets, gloves.jewels, socketLimit(data, gloves)); // [] [null] 0
```

How many jewel sockets an item may have is `jewelSocketLimit(data, item)`:

- its base's own, `jewelSockets` (item-extractor's): 1 on a Bejewelled base
  (Twilight Longsword), beside its one augment socket; `newItem` makes it,
  empty;
- plus its unique's own (on top of its base's: a definition counts its own
  only), its definition's `jewelSockets` (`data.uniques`, below):
  6 on Tabula Rasa, 1 on Safrin's Resolve (its mod names the jewel it takes, no
  count of sockets);
- plus those the augment in `socketsDestroyedBy` makes on the base, by its
  effect's `dummy_display_stat_rune_create_jewel_socket` stat in a slot that
  applies to it: 1 for Cadigan's Epiphany on gloves (`jewelSocketsMade(base,
  augment)`).

Corruption leaves them as they are. A unique's own jewel sockets take the place
of its augment sockets: Tabula Rasa shows six jewel sockets and no other (the
trade site's copies, corrupted ones too; Path of Building's `Sockets: J J J J J
J`), so `socketLimit` is `0` for such a unique unless its definition gives
`sockets`. `newUnique` makes a unique with its jewel sockets, all empty, and
`withJewelSockets(item, count)` sets how many an item has, the first kept with
what they hold, as `withSockets` does for augment sockets.

**Cadigan's Epiphany.** `socket` with an augment that makes jewel sockets
(rune-extractor's `effectStats`) does what the game does: the item's augment
sockets go (`sockets: []`), every one, a socket-bound augment in another socket
too ("Destroys all Augment Sockets on the item"), the jewel sockets it makes
come, and the augment is kept as `socketsDestroyedBy`. `socketLimit` is `0` from
then on.

`jewelProblem(data, item, index, jewel)` says why a jewel does not go in a jewel
socket, or `null` when it does:

| Problem | Why |
|---|---|
| `unknown` | the data has no such base, the item's or the jewel's |
| `no-socket` | the item has no jewel socket at that index |
| `not-jewel` | the jewel's base is not of the class `Jewel` |
| `unique` | the jewel is a unique: a jewel socket on an item takes none |
| `only` | the item's mods name other jewels (`jewelsTaken`) |

Which jewels an item takes is `jewelsTaken(data, item)`, from its mods:
"You can only Socket Ruby Jewels in this item" is `local_can_only_socket_ruby_gems`
(Safrin's Resolve's), "You can only Socket 1 Ruby Jewel in this item"
`local_can_socket_x_ruby_jewels_exclude_disallowed_types` (Loreweave's, the body
armour's),
each stat naming the jewel's base by its name (`ruby`: Ruby, so a Time-Lost Ruby is not
one), given by its id; "Corrupted Gems" names no jewel, and says nothing of them); `null` where
the item's mods say nothing. It reads `data.mods`, and throws for an item with mods
when they are not given, and for a stat naming a jewel no base of the data is. Any other jewel goes in, Time-Lost ones too: the game's
data says no more, and Path of Building lets in every jewel that is not unique.

`socketJewel(data, item, index, jewel)` puts it in, in place of what was there,
and throws, saying why, where it does not go. `unsocketJewel(item, index)`
empties a socket, and `withJewels(data, item, jewels)` puts the jewels of a list
in by socket, each where `jewelProblem` lets it in, for an item read back from a
link or a store.

What a socketed jewel does to the character is not item-core's: its mods are
the jewel's, as on the passive tree.

## What an item gives: its stats

`itemStats(data, item)` lists what the item gives, one entry per value, each with
its `source`. `statTotals` sums them by stat id, so a total and its breakdown
never differ:

```ts
import { readFileSync } from 'node:fs';
import { itemStats, newItem, socket, statTotals } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemStatsData } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data: ItemStatsData = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
  qualityTypes: read('./public/items/quality-types.json'), // for an item with a Catalyst's quality
};

const armour: ItemInstance = {
  ...socket(data, newItem(data, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', 'rare'), 0, 'Metadata/Items/SoulCores/RuneEnhance'),
  explicits: [{ id: 'Strength1', values: [7] }],
};
const stats = itemStats(data, armour);

console.log(stats[0]); // { stat: 'additional_strength', value: 7, source: { kind: 'explicit', id: 'Strength1', index: 0 } }
console.log(statTotals(stats)['additional_strength']); // 7
```

| `source.kind` | What gives the value |
|---|---|
| `implicit`, `explicit`, `enchant` | a mod by its `id`, at `index` in the item's list of them (`null` for an implicit of its base, or of its unique's definition, the item does not list) |
| `augment` | the augment by its `name`, in the socket `socket` |
| `jewel` | the jewel in the jewel socket `socket`, with the `source` in the jewel |

- **Values are raw**, as the data has them, after what raises them: the item's kind of
  quality and the mods that raise others, added up (`modRaises`, `modIncrease`),
  each value rounded towards zero (`raisedValue`); an augment's by the item's "increased effect of
  Socketed Augment Items" (`augmentEffect`).
- **A total is a sum, not the character's final value.** `strength_+%` is one more stat
  beside `additional_strength`; nothing is multiplied by it.
- **A `local_...` stat is of the item itself** (its armour, its sockets), not of the
  character. It is in the list: leave it out when you add items together.
- **Left out:** an implicit with a range the item gives no value for; a value that is a
  passive's skill id (an instilled notable, From Nothing's keystone); an augment's bonded
  effects, which only some characters get.
- **What a jewel gives to the passives in its radius** has `radiusPassives`, `small` or `notable`
  (mod-extractor's): each of them gets it on its own, the character does not. `statTotals` leaves
  it out; leave it out too when you sum the entries yourself.
- **An implicit with one possible value** is there though the item does not list it: its base's, or, for
  a unique with a definition, the definition's at the item's `picks`.
- **It throws** for a base, a mod, an augment, a kind of quality or a unique's pick the data lacks,
  in place of a sum without it.

## Uniques

The game's data has no unique's base, mods or sockets: they are the server's.
An app gets them elsewhere (Path of Building's `src/Export/Uniques/*.lua` lists
each unique's mods by mod-extractor's id) and gives them as definitions,
`data.uniques`, each by the unique's `id` of item-extractor's `uniqueList`. item-core ships none.

```ts
import { readFileSync } from 'node:fs';
import { checkUniqueDefinitions, newUnique, uniqueModProblems } from '@poe2-toolkit/item-core';
import type { UniqueDefinition } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// Atziri's Splendour: six sockets, two choices (the slot its soul cores count as, its defence), a range of its own.
const splendour: UniqueDefinition = {
  unique: "Atziri's Splendour",
  base: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexInt2', // Sacrificial Regalia
  sockets: 6,
  explicits: [
    { id: 'UniqueOnlySocketSoulCores1' },
    { id: 'UniqueAtziriSplendourArmour1', when: { defence: ['armour'] } },
    { id: 'UniqueAtziriSplendourEnergyShield1', when: { defence: ['energyShield'] } },
    { id: 'UniqueAllResistances27', rolls: [[15, 20]] },
    { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromHelmet1', when: { slot: ['helmet'] } },
    { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromGloves1', when: { slot: ['gloves'] } },
  ],
  choices: [
    { id: 'slot', label: 'Soul cores count as', options: [{ id: 'helmet', label: 'Helmet' }, { id: 'gloves', label: 'Gloves' }] },
    { id: 'defence', label: 'Defence', options: [{ id: 'armour', label: 'Armour' }, { id: 'energyShield', label: 'Energy Shield' }] },
  ],
};
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json'), mods: read('./public/mods/mods.json'), uniques: [splendour] };

console.log(checkUniqueDefinitions(data)); // []: every definition fits the data

const item = newUnique(data, "Atziri's Splendour", { defence: 'energyShield' });
console.log(item.base, item.sockets.length, item.picks); // Metadata/Items/Armours/BodyArmours/FourBodyStrDexInt2 6 { slot: 'helmet', defence: 'energyShield' }
console.log(item.explicits?.map((mod) => `${mod.id} ${mod.values.join('/')}`));
// [ 'UniqueOnlySocketSoulCores1 1', 'UniqueAtziriSplendourEnergyShield1 300', 'UniqueAllResistances27 20',
//   'UniqueLocalSoulCoreAlsoGainBenefitsFromHelmet1 1' ]

const rolled = { ...item, explicits: item.explicits!.map((mod) => (mod.id === 'UniqueAllResistances27' ? { ...mod, values: [12] } : mod)) };
console.log(uniqueModProblems(data, rolled)); // [ { mod: 'UniqueAllResistances27', problem: 'out-of-range', roll: 0 } ]
```

A definition (`UniqueDefinition`) has the unique's id, its `base`'s id
(item-extractor's), its `sockets` and `jewelSockets` where it has them, and its
`implicits` (none without them, not its base's: a unique's implicits are its
own) and `explicits`, each a line (`UniqueModLine`): a mod by its `id`,
with `rolls` where its ranges are not the mod's own (Path of Building's
`[40,80]`), a `text` no mod of the data has, which a tooltip shows and
nothing sums, or a `skill` the unique grants that no mod of the data gives, by
its gem's key in gem-extractor's data (`{ skill: 'Metadata/Items/Gem/SkillGemManaDrain' }`:
Grasp of Undeath's Mana Drain, which no table links to it), shown as a
"Grants Skill" line: in place of its base's skills where the definition has
implicits of its own, beside them where it keeps its base's. A line with `when` comes only with those options picked. Its
`choices` (`UniqueChoice`) each offer options (`UniqueOption`); an option may
put the unique on another `base` (Grand Spectrum on a Ruby, an Emerald or a
Sapphire) and pick its art (`variant`, an index into item-extractor's
`variants`). The Shrine Sceptres are bases of their own: Palm of
the Dreamer's grants Impurity, Guiding Palm's Cold option is on the one of Purity of Ice. Path of Building's variants, alt variants and groups map onto
choices; old versions of a unique (its `{version}`) are not part of one.

- `newUnique(data, unique, picks?)` makes the unique at the options picked,
  each choice its first option where `picks` names none: on the base they put
  it on, its implicits and explicits at the top of their ranges (a passive one names,
  mod-extractor's `passive`, not picked yet: `0`, which the tooltip shows no line for), its sockets
  (`socketLimit`: the definition's `sockets`, else its base's) and jewel
  sockets, all empty, the options kept as `picks`. It throws for a unique
  without a definition, an option it does not offer, a mod the data lacks and
  ranges for another count of rolls than the mod has.
- `checkUniqueDefinitions(data, definitions?)` reports what does not fit the
  data, throwing nothing: an id `uniqueList` does not give (`unknown-unique`:
  the name the game shows, The Biting Gale, whose id is Kingsguard), a second
  definition of one (`duplicate`), an unknown base or mod (`unknown-base`,
  `unknown-mod`), ranges for another
  count of rolls (`roll-count`), a line with none or more than one of an id,
  a text and a skill (`empty-line`), a skill gem `data.gems` lacks, where it
  is given (`unknown-skill`), a choice without options (`no-options`), a `when` naming a
  choice or an option there is not (`unknown-choice`), an art variant the unique lacks
  (`unknown-variant`).
- `uniqueModProblems(data, item)` checks a unique item's mods against its
  definition at its `picks`: a mod it does not give (`not-in-definition`), a
  value outside its line's range (`out-of-range`; an explicit's on a `corrupted` item may be 78% to
  122% of it, as in `assembleItem`), a mod it gives the item
  lacks (`missing`); `no-definition` for an item without one. A Vaal unique modifier may stand in the place of
  one it gives, by the rules of `assembleItem` (`not-corrupted`, `duplicate`, `limit`); one that breaks them replaced
  none, so the modifier the item lacks is `missing` too. An item without
  `picks` (read back from a link) is read at the options `newUnique` picks,
  each choice its first; `unknown-pick` for a choice or an option the
  definition does not have. It throws for ranges of another count, as
  `newUnique` does: `checkUniqueDefinitions` finds them all before.
- `uniqueDefinition(data, unique)` finds a definition, `resolvePicks(definition,
  picks)` the option of each choice, `uniqueLines(definition, picks)` its lines
  at those options: what tooltip-core's `itemInstanceInput` shows of a unique
  beside its mods' values (a line's `text`, its `rolls`), `uniqueVariant(definition, picks)` the art variant the options show (a
  paper doll draws Grand Spectrum's Emerald in its own art).

## What it reads of the data

The bases, the uniques and the augments are given by the game's id, in any shape that has the fields
item-core reads, spelled out as `CoreBase` and `CoreAugment`:
item-extractor's `Item` and rune-extractor's `Rune` fit them, and a test keeps
them so. `CoreBase` needs `name`, `itemClass`, `classFlags`, `maxSockets` and `maxQuality`
(item-extractor 1.5 on), and the limits read `socketCap`, `qualityCap`,
`width`, `height`, `implicits`, `uniqueOnly`, `jewelSockets` and `socketsAs` where they
are there,
`assembleItem` and `itemDefinition` the mods' `transformedFrom`, `assembleItem` `canBeCorrupted`, `canBeTwiceCorrupted`, `canBeFractured` and, for an item with a `qualityType`,
item-extractor's `qualityTypes` (`itemClasses`) as `data.qualityTypes`; a mod (`CoreMod`,
mod-extractor's `Mod`) needs its `rolls`, and `itemStats` reads its `radiusPassives`, `generationType` and `tagIds`,
and of each roll `raises`, `scalable` and `passive`, and what checks values its `named`; `CoreAugment` needs `slotClasses`, `slotFlags`,
`limit` (with `id` and `shared`), `socketBound` and the three
`canSocketIn...` (rune-extractor 1.6 on), its `type` where an item's mods
let in one kind, and its `itemTags` where it gives the item tags
(rune-extractor 1.7 on). The limits, `canBeInstilled` and the
jewel sockets read an augment's `effectStats` where it is there and the item's mods
(`data.mods`), the jewel sockets a jewel's `itemClass`. The uniques read the definitions (`data.uniques`), a unique
entry's `rarity`, `variants` and `origin` (item-extractor's), the mods' `rolls` and `tagIds` (both what tells a Vaal unique
modifier and where it goes) and,
where given, gem-extractor's `gems` by key (`data.gems`), which a definition's
`skill` line is checked against.

## License

[MIT](./LICENSE). Path of Exile is a trademark of Grinding Gear Games; this
package is not affiliated with or endorsed by Grinding Gear Games.
