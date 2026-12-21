# @poe2-toolkit/item-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/item-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/item-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

A **Path of Exile 2 item as a player has it**: its base, rarity, quality, mods,
sockets with the augments in them (runes, soul cores, idols) and jewel sockets
with the jewels in them (Tabula Rasa's six). And which augment or jewel goes in
which item, by the game's data, not by a hand list.
Framework-agnostic, no dependencies, no DOM.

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

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// item-extractor's and rune-extractor's data, as their CLIs write it.
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json') };

// A rare body armour: as many empty sockets as its base rolls (2).
let armour = newItem(data, 'Vaal Cuirass', 'rare');

armour = socket(data, armour, 0, 'Iron Rune');
console.log(socketProblem(data, armour, 1, 'Iron Rune')); // null: a second one goes in
console.log(socketProblem(data, armour, 1, 'Passion of Aldur')); // 'slot': it goes in a wand, a staff or a sceptre

armour = socket(data, armour, 1, 'Desert Rune');
console.log(armour); // { base: 'Vaal Cuirass', rarity: 'rare', sockets: ['Iron Rune', 'Desert Rune'] }

// What its tooltip reads of the sockets: the augments, and their slots that apply to it.
const { augments, augmentSlots } = socketedAugments(data, armour);
console.log(augmentSlots); // ['Armour']

// tooltip-core then shows the augments' lines for the item's slots, summed, as the game does.
// mod-extractor's mods and stat descriptions and tooltip-extractor's data, as their CLIs write them.
const tooltip = buildTooltip(
  {
    kind: 'item',
    name: armour.base,
    item: data.items[armour.base],
    mods: read('./public/mods/mods.json'),
    descriptions: read('./public/mods/stat-descriptions.json'),
    rarity: armour.rarity,
    augments,
    augmentSlots,
  },
  read('./public/tooltips/tooltips.json'),
);
console.log(tooltip.sections.flat().map((line) => line.map((span) => span.text).join('')));
```

## The item

```ts
interface ItemInstance {
  base: string;                 // the base's name, a key of item-extractor's data
  unique?: string;              // a unique's name, for a unique on that base
  rarity: 'normal' | 'magic' | 'rare' | 'unique';
  quality?: number;
  corrupted?: boolean;
  sanctified?: boolean;
  exceptional?: boolean;        // an Exceptional base: one socket more than the base's limit
  implicits?: { id: string; values: number[] }[]; // the base's implicits as rolled, by mod-extractor's key
  explicits?: { id: string; values: number[] }[]; // mod-extractor's keys and one value per roll
  sockets: (string | null)[];   // each empty or an augment's name, a key of rune-extractor's data
  jewels?: (ItemInstance | null)[]; // jewel sockets, each empty or holding a jewel, itself an item
  socketsDestroyedBy?: string;  // the augment that destroyed its sockets to make jewel sockets (Cadigan's Epiphany)
}
```

A plain object: keep it, send it, store it as JSON. The functions never change
the item they are given; they return a new one.

A unique is given by its base: item-extractor has no base for a unique (the
game's data does not link them), so the caller says which base it is on.

**Sockets are the item's own.** `sockets` holds as many as the item has, set
with `withSockets`. A dropped item has its base's `maxSockets` at most
(item-extractor, from the base's template: 2 on body armour and two-hand
weapons, 1 on other armour and weapons, 0 on jewellery, 1 on jewellery with a
hidden socket), and `newItem` gives that many. How many it may have is
`socketLimit(data, item)`:

- the base's `maxSockets`, or a "Has 3 Sockets" mod's count in its place, or
  none with "Has no Sockets", and none on a unique with jewel sockets of its
  own (Tabula Rasa);
- plus each "+1 to maximum Sockets" mod;
- on a base that takes sockets past its limit (its `socketCap` above its
  `maxSockets`: weapons and armour), one more for an `exceptional` item and one
  more for a `corrupted` one;
- never more than the cells the base takes (`width` x `height`).

**Quality has a limit too.** `qualityLimit(data, item)` is a "Maximum Quality is
40%" mod's, else the base's plus each "+20% to Maximum Quality": the base's is
its `qualityCap` on weapons and armour (the Vaal Infuser, up to 30%, which may
leave the item uncorrupted) and on a corrupted flask or charm (23%), else its
`maxQuality`. A mod's value is the item's roll, or the top of its range for a
base implicit the item lists no value for. The mods are mod-extractor's, given
as `data.mods`; without them only the base counts.

**Mods are data.** The rules of which mod rolls on an item are
mod-extractor's (`addableMods`, `spawnWeight`, `gameTier`). item-core keeps the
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

`socketProblem(data, item, index, name)` says why an augment does not go in a
socket, or `null` when it does:

| Problem | Why |
|---|---|
| `unknown` | the data has no such base or augment |
| `no-socket` | the item has no socket at that index |
| `socket-bound` | the socket holds a socket-bound augment (`socketBound`), which cannot be replaced |
| `slot` | none of the augment's slots applies to the base |
| `unique` | the item is a unique and the augment goes in none (`canSocketInUniqueItems`: the Aldur runes) |
| `jewellery` | the base is jewellery and the augment goes in none (`canSocketInJewellery`) |
| `corrupted` | the item is corrupted or sanctified and the augment goes in none of those |
| `limit` | the item's other sockets hold as many of the augment's limit as it may: one of a soul core limited to 1, one Ancient Augment whichever, one of Aldur's Legacy whichever (rune-extractor's `limit.shared`) |

`socket(data, item, index, name)` puts the augment in, in place of what was
there, and throws, saying why, where it does not go. `unsocket(item, index)`
empties a socket: the game takes no augment out, it only puts another in its
place, but a planner empties one freely. `withSockets(item, count)` sets how
many the item has (the first kept with what they hold), `newItem(data, base,
rarity?)` makes one with its base's sockets, all empty.

`withAugments(data, item, names)` puts the augments of a list in the item's
sockets, by socket, each where `socketProblem` lets it in and the rest left
empty: for an item read back from a link or a store, which may name an
augment that does not go there. `withQuality(data, item, quality)` keeps the
quality to `qualityLimit`.

## Jewel sockets

Some items have jewel sockets beside their augment sockets: Tabula Rasa six,
each Sekhema's Resolve ring one (Safrin's Resolve, Eshtera's Path and Zaida's
Longevity in game), gloves one once Cadigan's Epiphany is in them. A jewel
socket holds a jewel, which is itself an item: its base a jewel's (`Ruby`,
`Time-Lost Diamond`), its rarity, its mods.

```ts
import { readFileSync } from 'node:fs';
import { jewelProblem, newItem, newUnique, socket, socketJewel, socketLimit } from '@poe2-toolkit/item-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = { items: read('./public/items/items.json'), augments: read('./public/runes/runes.json') };

// Tabula Rasa on its base: its own six jewel sockets, all empty, and no augment socket beside them.
let tabula = newUnique(data, 'Garment', 'Tabula Rasa');
console.log(tabula.jewels?.length); // 6

const ruby = { base: 'Ruby', rarity: 'rare' as const, sockets: [] };
tabula = socketJewel(data, tabula, 0, ruby);

// A ring that takes Rubies alone.
const ring = newUnique(data, 'Iron Ring', "Sekhema's Resolve Fire");
console.log(jewelProblem(data, ring, 0, { ...ruby, base: 'Emerald' })); // 'only'

// Cadigan's Epiphany destroys the augment sockets of gloves to make a jewel socket.
const gloves = socket(data, newItem(data, 'Stocky Mitts', 'rare'), 0, "Cadigan's Epiphany");
console.log(gloves.sockets, gloves.jewels, socketLimit(data, gloves)); // [] [null] 0
```

How many jewel sockets an item may have is `jewelSocketLimit(data, item)`:

- its unique's own, item-extractor's `jewelSockets` on the unique's entry
  (`item.unique`): 6 on Tabula Rasa, 1 on a Sekhema's Resolve ring;
- plus those the augment in `socketsDestroyedBy` makes on the base, by its
  effect's `dummy_display_stat_rune_create_jewel_socket` stat in a slot that
  applies to it: 1 for Cadigan's Epiphany on gloves (`jewelSocketsMade(base,
  augment)`).

Corruption leaves them as they are. A unique's own jewel sockets take the place
of its augment sockets: Tabula Rasa shows six jewel sockets and no other (the
trade site's copies, corrupted ones too; Path of Building's `Sockets: J J J J J
J`), so `socketLimit` is `0` for such a unique. `newUnique(data, base, unique)`
makes a unique on a base with the sockets it may have and its jewel sockets,
all empty, and `withJewelSockets(item,
count)` sets how many an item has, the first kept with what they hold, as
`withSockets` does for augment sockets.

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
| `unknown` | the data has no such base (the item's or the jewel's) or unique |
| `no-socket` | the item has no jewel socket at that index |
| `not-jewel` | the jewel's base is not of the class `Jewel` |
| `unique` | the jewel is a unique: a jewel socket on an item takes none |
| `only` | the item's unique takes other jewels ("You can only Socket Ruby Jewels in this item", item-extractor's `only`); a Time-Lost Ruby is not a Ruby there |

Any other jewel goes in, Time-Lost ones too: the game's data says no more, and
Path of Building lets in every jewel that is not unique.

`socketJewel(data, item, index, jewel)` puts it in, in place of what was there,
and throws, saying why, where it does not go. `unsocketJewel(item, index)`
empties a socket, and `withJewels(data, item, jewels)` puts the jewels of a list
in by socket, each where `jewelProblem` lets it in, for an item read back from a
link or a store.

What a socketed jewel does to the character is not item-core's: its mods are
the jewel's, as on the passive tree.

## What it reads of the data

The bases and augments are given by name, in any shape that has the fields
item-core reads, spelled out as `CoreBase` and `CoreAugment`:
item-extractor's `Item` and rune-extractor's `Rune` fit them, and a test keeps
them so. `CoreBase` needs `itemClass`, `classFlags`, `maxSockets` and `maxQuality`
(item-extractor 1.5 on), and the limits read `socketCap`, `qualityCap`,
`width`, `height` and `implicits` where they are there; a mod (`CoreMod`,
mod-extractor's `Mod`) needs its `rolls`; `CoreAugment` needs `slotClasses`, `slotFlags`,
`limit` (with `id` and `shared`), `socketBound` and the three
`canSocketIn...` (rune-extractor 1.6 on). The jewel sockets read a unique's
`jewelSockets` (`CoreJewelSockets`, item-extractor 1.7 on; none without it), a
jewel's `itemClass`, and an augment's `effectStats` where it is there.

## License

[MIT](./LICENSE). Path of Exile is a trademark of Grinding Gear Games; this
package is not affiliated with or endorsed by Grinding Gear Games.
