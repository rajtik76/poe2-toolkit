# @poe2-toolkit/mod-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/mod-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/mod-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=mods)**: the Mods sheet rolls and checks mods with this package, with the code that does it.

The rules of **Path of Exile 2's modifiers**, by the game's data: which can roll on
an item and how often, what desecration, an essence, a corruption or an app's own
source puts there, what a magic or rare item can still take, the tier the game
shows, and the raw values behind the lines of a tooltip. Framework-agnostic, no DOM.

The modifiers come from [`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor), the
items from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor). This package
reads no file and depends on
[`@poe2-toolkit/stat-descriptions`](../poe2-stat-descriptions) alone. A whole item with
its sockets and limits is [`@poe2-toolkit/item-core`](../poe2-item-core)'s, which checks
its mods by these rules.

**Code only.** This package contains no game data.

## Install

```sh
npm install @poe2-toolkit/mod-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## What rolls on an item

A mod and an item from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor) share
two vocabularies - the domain (`mod.domainId` / `item.modDomainId`) and the spawn tags
(`mod.spawnWeights[].tag` / `item.tags`) - so the compatible mods for an item are a
pure filter, with no lookup table. A mod rolls when it is in the item's
**domain** *and* the **first** of its `spawnWeights` whose `tag` the item carries has
a positive weight. The domain comes first: many mods carry a positive `default`
weight, so tag-matching alone would let unrelated domains (Monster, Heist, Atlas, ...)
leak onto every item. `canRoll(item, mod)` is that filter:

```ts
import { canRoll } from '@poe2-toolkit/mod-core';

const compatible = Object.keys(mods).filter((id) => canRoll(item, mods[id]));
```

Flasks and charms live in `domain: "Flask"`, ordinary equipment in `domain: "Item"`,
so a flask never draws an equipment affix and vice versa.

`canRoll` matches the domain by its number (`domainId` / `modDomainId`) where
both have it, else by name (`domain` / `modDomain`), for an item or a mod made
without the number. The number is what joins a domain without a name: a
waystone (`modDomain: null`, `modDomainId: 6`) rolls the waystone mods
(`domain: "6"`, `domainId: 6`), which no name matches.

`canRoll` is the natural pool, so four kinds of mod that do go on an item are
not in it:

- **A desecrated mod** is in its own domain (`Unveiled`), yet desecration puts
  it on an item, gated by its spawn weights like any affix, whatever the item's
  domain: none of them weighs `default` above 0, so its tags keep it to its
  items (an amulet's to amulets, a waystone's to waystones).
  `canDesecrate(item, mod, rarity?)` is that filter, on a rare item only where
  the rarity is given (the bones' "Desecrates a Rare Amulet, Ring or Belt"), or
  by one bone where it is given too (see [The bones](#what-a-bone-desecrates));
  `isDesecrated(mod)` says whether a mod is one. `goesOn` and `addableMods`
  take these mods beside those that roll, `addableMods` one at a time (none on
  an item that has one already, or a usual mod a desecration revealed, which only the
  item knows: the option `desecrated`; a bone desecrates such an item no more; Omen of
  Putrefaction's up to six replace all its mods at once and corrupt it), and
  `rollMods` never rolls them.
- **A Bloodforged mod** is in its own domain too (30). A Bloodvial puts a Bloodmark in
  place of a suffix, and reforging the item turns that into one of these, by its spawn
  weights, whatever the item's domain. `canBloodforge(item, mod)` is that filter,
  `isBloodforged(mod)` says whether a mod is one. The game's keywords `Bloodmark` and
  `Forgemark` have the rest: it is always fractured, and an item has one at most.
  `goesOn` and `addableMods` take these mods, `addableMods` none beside another; the
  item has it marked fractured, which only the item says. `rollMods` never rolls them.
- **A Vaal unique modifier** has no spawn weight at all: a Vaal Cultivation Orb puts it on a corrupted Vaal
  unique. `isVaalUnique(mod)` says whether a mod is one, by its tag `mutatedunique_vaal`. No function here
  offers one: the data does not say on which unique it goes.
- **An essence's mod** has no positive spawn weight when only an essence gives
  it. Its `essenceItemClasses` gate it, by the item's class.

The tags an item carries are its base's and those its socketed augments give it
(rune-extractor's `itemTags`: Medved's Tending gives a body armour `soul`, and
the `SoulInfluence` mods roll on it); item-core's `assembleItem` adds them. A
bone gives one while it desecrates (`breach_desecration`: see
[The bones](#what-a-bone-desecrates)). The Genesis tree's other tags,
`genesis_tree_caster` and `genesis_tree_minion`, are given to jewellery by no
table: the only row that gives them is the Grasping Mail's implicit
(`ItemCanAlsoRollRingMods`). An app that knows an item has them adds them to
`tags`.

```ts
import { readFileSync } from 'node:fs';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { ModData } from '@poe2-toolkit/mod-extractor';
import { canDesecrate } from '@poe2-toolkit/mod-core';

// item-extractor's and mod-extractor's data, as their CLIs write it.
const items = JSON.parse(readFileSync('./public/items/items.json', 'utf8')) as ItemData;
const mods = JSON.parse(readFileSync('./public/mods/mods.json', 'utf8')) as ModData;
const item = items['Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1']!;

const desecrated = Object.entries(mods)
  .filter(([, mod]) => canDesecrate(item, mod))
  .map(([id]) => id);
const fromEssence = Object.entries(mods)
  .filter(([, mod]) => item.itemClass !== null && mod.essenceItemClasses?.includes(item.itemClass))
  .map(([id]) => id);

console.log(desecrated.length, fromEssence.length);
```

## What a bone desecrates

mod-extractor gives the Abyssal bones ([`bones`](../poe2-mod-extractor/README.md#bones-what-desecrates-an-item)),
each with the item classes it desecrates, its level limits and the tag it gives the item meanwhile.
`boneFits(item, bone, itemLevel?)` says whether a bone desecrates an item,
`canDesecrate(item, mod, rarity, bone)` whether it puts the mod there. Give them
to `addableMods` as `bones` (item-core's `assembleItem`: `data.bones`), all of
them or the one used: a desecrated mod is then offered only where one of them
puts it. Without them the spawn weights and the item's own tags alone decide, and
the `GenesisTree*` mods are never offered.

The game takes a random mod off a full item to make room for the desecrated one.
`addableMods` says what still fits, so an item with no slot left is offered none:
take a mod off first.

```ts
import { readFileSync } from 'node:fs';
import { addableMods } from '@poe2-toolkit/mod-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');
const bones = read('./public/mods/bones.json');

const genesis = (options: object) =>
  addableMods(items['Metadata/Items/Rings/FourRing1'], mods, [], { rarity: 'rare', itemLevel: 80, ...options }).includes('GenesisTreeRingMinionPuppetMaster');

console.log(genesis({}), genesis({ bones })); // false true
```

## Building a magic or rare item

`addableMods(item, mods, current, { rarity, itemLevel })` gives the ids of the
mods that can still go on an item that has `current`, by the game's rules: a
prefix or a suffix with a slot of its kind left (`AFFIX_LIMITS`: none on a
normal item, 1 + 1 on a magic one, 3 + 3 on a rare; `limits` sets others, with a `total` the most of both
together: give item-core's `affixLimits`, which knows a rare jewel's 2 + 2), not
on it already, that `canRoll` on the item (or desecration puts there,
`canDesecrate`, on a rare item without a desecrated mod, a Bloodmark,
`canBloodforge`, on an item without a Bloodforged one, or a source: see
below), shares no family with a mod it has
(`families`: flat life and the life hybrid never roll together) and is of a `spawnLevel` within the
item level. `rollWeight(item, mod, itemLevel)` is the weight it rolls with there, the
first of its spawn weights whose tag the item has (`spawnWeight`): the game picks
among the addable mods by it. It is 0 for one that does not roll there at that level,
which a bone or a source alone puts on. A modifier of Fists of Stone counts as the
ordinary one it was on the gloves, for its slot, its families and desecration:
`countedMod(mods, mod)` gives it so, and any other mod as it is.

```ts
import { addableMods, rollWeight } from '@poe2-toolkit/mod-core';

const options = addableMods(item, mods, ['IncreasedMana1'], { rarity: 'rare', itemLevel: 82 });
const weights = options.map((id) => rollWeight(item, mods[id], 82));
```

`rollMods(item, mods, current, { rarity, itemLevel, count }, random)` rolls the rest
of an item by the game's weights: it keeps the mods of `current` (`{ id, values }`)
and picks among the addable mods by their weight until no slot is left, or the item
has `count` mods (only
among those that roll there: no desecrated mod, no source's), each
roll of a mod at a random value of its range (`rollValues`). `random` gives
numbers in [0, 1), `Math.random` by default; a seeded one gives the same item
each time. The game makes a magic item with 1 or 2 mods and a rare with 4 to 6
(`MOD_COUNTS`, from its `Rarity` table); how often it gives each count we found in
no table, so the app picks `count`. Without it every slot is filled.

```ts
import { readFileSync } from 'node:fs';
import { rollMods } from '@poe2-toolkit/mod-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
// item-extractor's and mod-extractor's data, as their CLIs write it.
const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');

const rolled = rollMods(items['Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1'], mods, [{ id: 'IncreasedMana1', values: [11] }], { rarity: 'rare', itemLevel: 82 });

console.log(rolled[0], rolled.length); // { id: 'IncreasedMana1', values: [ 11 ] } 6: three prefixes, three suffixes
```

## Mods the spawn weights keep off an item: sources

Some mods go on items their spawn weights keep them off, by a way the game's
data does not hold: mods seen on items on trade. An app that knows them gives
them as sources (`ModSource`: the mod, the item classes it goes on, the tags an
item needs too where it names any, and how it is known), as it gives a unique's
definition to item-core: the toolkit ships none. An essence's mods are sources
the data does hold: `essenceSources(mods)` gives them from `essenceItemClasses`. So
are the affixes an item grown on the Genesis Tree comes with
(`GenesisTree...Crafted`): `genesisTreeSources(mods)` puts each on the ring, the
amulet or the belt its spawn weights name, all of them 0. And a Liquid Emotion's:
`liquidEmotionSources(mods)` puts each on the jewels of its `liquidEmotionBases`. And
the modifiers of Fists of Stone, which the gloves of a Martial Artist with Way of the
Stonefist turn into (`HandWraps*`; no other gloves have them): `stonefistSources(mods)`
puts each that an affix turns into (`transformedFrom`) on the bases Fists of Stone and
Runeforged Fists of Stone. The last two name `bases` by id, as a class does not tell a Ruby from an Emerald: give
`addableMods` the item with its id, `{ ...items[id], base: id }`.

`addableMods` takes them as `sources`: a mod of the item's domain that a source
puts on the item (`sourceFits`: its class, and one of its tags) is addable
beside those that roll there (`goesOn`), whatever the item level: an essence's mod
of level 72 is on an amulet of item level 32 (`fitsItemLevel(item, id, mod,
itemLevel, sources)`). `rollMods` never rolls what does not roll there at that level
(`rollWeight` 0): it is picked by hand. `checkModSources(mods, sources)` reports a
source of a mod the data lacks (`unknown-mod`), of one that is no affix
(`not-affix`) or of no item class (`no-item-class`), throwing nothing.
item-core's `assembleItem` takes them as `data.modSources`.

```ts
import { readFileSync } from 'node:fs';
import { addableMods, checkModSources, essenceSources, genesisTreeSources, liquidEmotionSources, stonefistSources } from '@poe2-toolkit/mod-core';
import type { ModSource } from '@poe2-toolkit/mod-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');

// The app's own, a mod it has seen on an item.
const seen: ModSource = { mod: 'IncreasedMana1', itemClasses: ['Crossbow'], source: 'trade listing' };
const sources = [...essenceSources(mods), ...genesisTreeSources(mods), ...liquidEmotionSources(mods), ...stonefistSources(mods), seen];

console.log(checkModSources(mods, sources)); // []

const at = (id: string) => ({ ...items[id], base: id }); // the item with its id, which a source of certain bases names
const gloves = addableMods(at('Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancy'), mods, [], { rarity: 'rare', itemLevel: 82, sources });

console.log(gloves.includes('HandWrapsIncreasedLife1'), gloves.includes('EssenceLocalRuneAndSoulCoreEffect1')); // true true
console.log(addableMods(items['Metadata/Items/Belts/FourBelt10'], mods, [], { rarity: 'rare', itemLevel: 82, sources }).includes('GenesisTreeBeltMinionMeleeSplashCrafted')); // true
console.log(addableMods(at('Metadata/Items/Jewels/JewelStr'), mods, [], { rarity: 'rare', itemLevel: 82, sources }).includes('CraftedJewelPrefixEffect')); // true
```

## Enchantments

An item's enchantments are apart from its implicits and explicits: the game shows
them in a section of their own. `enchantmentKind(id, mod)` says which mods they
are: `'corruption'` for one a corruption puts on an item, `'instilled'` for the
notable an amulet is instilled with, `null` for any other mod.

```ts
import { readFileSync } from 'node:fs';
import { canCorrupt, enchantmentKind } from '@poe2-toolkit/mod-core';

const items = JSON.parse(readFileSync('./public/items/items.json', 'utf8'));
const mods = JSON.parse(readFileSync('./public/mods/mods.json', 'utf8'));
const ring = items['Metadata/Items/Rings/FourRing1'];

// What a corruption can put on a ring.
const corruptions = Object.keys(mods).filter((id) => enchantmentKind(id, mods[id]) === 'corruption' && canCorrupt(ring, id, mods[id]));

console.log(corruptions.length > 0, enchantmentKind('GrantedPassive', mods.GrantedPassive)); // true 'instilled'
```

- **A corruption's** has the generation type `Corrupted`, or an id of
  `CorruptionUpgrade...` or `HeadhunterCorruption...` ("When stealing X, instead gain
  a random Shrine buff") or `SpecialCorruption...` (Glimpse of Chaos's): the stronger
  versions and those two uniques' own are `Unique` in the table, and nothing else marks them. Half of those weigh nothing on any item, as currency
  alone puts them on.
- **Which item takes a corruption** is `canCorrupt(item, id, mod)`: by the spawn weights,
  as `canRoll`. One that weighs nothing goes on an item with a tag it names, or on
  any of its domain. `CorruptionUpgradeJewel...` goes on jewels alone: the table has
  those seven in the gear's domain, weighing 1 on anything.
- **An instilled notable** is `GrantedPassive` to `GrantedPassive4`. Its value is
  the notable's skill id, which the item has: the mod's own roll is 0 to 0, and it
  has no line of its own in `stats`.

## The tier the game shows

`tier` counts a mod's ladder from the lowest level, as the ids do
(`IncreasedMana1` is tier 1). The game's advanced tooltip (Alt) counts the
other way, T1 the best, and only among the tiers that can roll on the item:
`gameTier(item, mods, id)` gives that number. It ranks by level, highest
first, the mods of the same `group`, `domain` and `generationType` whose spawn
weights let them roll on the item. "+11(10-14) to maximum Mana"
(`IncreasedMana1`) is T11 on a Withered Wand, where eleven mana prefixes roll;
"+74(74-80) to maximum Energy Shield" (`LocalIncreasedEnergyShield9`) is T3 on a
Ceremonial Robe. The item's domain is not asked, as the mod is on the item
already: a desecrated mod (domain `Unveiled`) on a helmet is T1 of its own
ladder, as the game shows it. A `GenesisTree*` one needs the bones too, for the tag
one gives the item: `gameTier(item, mods, id, bones)`, the item with its
`itemClass`. A mod only an essence puts on (`essenceItemClasses`), whose spawn
weights are all 0, is counted among those that roll there when the item has its
`itemClass`: "+2 to Level of all Attack Skills" is T1 on a dagger. `null` for a mod
without a group or one whose spawn weights keep it off the item otherwise.
Checked against 99 mods on 12 bases of the game's market (1.0.1.2.2).

A page need not load every mod for it. `modLadders(mods)` (the bundle's
`ladders`, `mod-ladders.json` from the CLI) keeps only the rungs: each mod
with a group that some item rolls or an essence gives, with only what a tier reads. On patch
1.0.0.3.3 that is 5805 of 18697 mods, 1.4 MB, 81 KB gzipped; `gameTier` over it
gives the same tiers.

```ts
import { gameTier } from '@poe2-toolkit/mod-core';

gameTier(item, ladders, 'IncreasedMana1'); // 11 on a wand
```

## A mod's raw values from its tooltip

A tooltip shows a value as its line's handlers make it: Life Regeneration is
stored per minute and shown per second, a "reduced" line shows -10 as 10.
`rawModValues(index, mod, shown, lines?)` goes back: for each
roll, the raw value of its range that its line shows as the number given,
`null` where none does. Where two values show the same number, the mod's
`lines` as the tooltip has them tell which ("10% reduced" from "10%
increased"); else, or where a handler rounds, the lowest is taken. A range of
up to 2 001 values is searched value by value; a wider one (a timeless jewel's
seed, 79-30977) near the value its ends point to on each side of zero, as a
line's handlers show a value linearly there.

```ts
import { statIndexOf } from '@poe2-toolkit/stat-descriptions';
import { rawModValues } from '@poe2-toolkit/mod-core';

const index = statIndexOf(descriptions);

rawModValues(index, data.LifeRegeneration2, [2.5]);
// [150]: "2.5 Life Regeneration per second", 150 per minute
```

## License

MIT for the code. Game data is Grinding Gear Games' property; see the repository
[NOTICE](../../NOTICE.md).
