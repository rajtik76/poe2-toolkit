# @poe2-toolkit/mod-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/mod-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/mod-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=mods)**: the Mods sheet shows what this package produces, with the code that gets it.

Builds **Path of Exile 2 item-mod** data - affix roll ranges, tiers and the
item-type tags that gate where each mod can roll - from the official
GGPK / patch server, in a flat shape a build front-end can consume.

It mirrors [`@poe2-toolkit/item-extractor`](../poe2-item-extractor) and
[`@poe2-toolkit/rune-extractor`](../poe2-rune-extractor): source-agnostic, built on
a [`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning formatted data rather than
writing into the package. Each mod's `spawnWeights` use the same `Tags.Id`
vocabulary the item extractor puts on each item's `tags`, so **mod data and item
data join on tags**, without either package importing the other - the intended use
is to show, for a given item, only the mods that can roll on it (`canRoll`,
`addableMods`).

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/mod-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

The library **returns formatted data**. It performs no I/O of its own beyond what
the source serves, and it never writes to disk.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractMods } from '@poe2-toolkit/mod-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data } = await extractMods(source);
```

> `currentPatch()` asks the patch server which version is live. The CDN serves
> only that one, so a pinned version 404s as soon as GGG ships an update.

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractMods(source)` resolves to a `ModBundle`. The only art of a mod is the
icon of a skill it grants, so `icons` holds those, decoded where the source
decodes images (`createCdnSource`'s does):

```ts
interface ModBundle {
  data: ModData;                  // mods keyed by Mods.Id
  descriptions: StatDescriptions; // the description blocks of every stat the mods roll
  ladders: ModLadders;            // the rungs of every tier ladder, for gameTier without every mod
  bones: Bone[];                  // the Abyssal bones, which desecrate a rare item
  icons?: ModIconsResult;         // the granted skills' icons, PNGs keyed by their DDS path with .png
}
```

`buildMods(source)` is exported too and returns the `ModData` directly;
`buildModDescriptions(source, mods)` returns the `descriptions` for them,
`modLadders(mods)` the `ladders`, `buildBones(source)` the `bones`.

Field-level docs live on the exported types themselves - `Mod`, `ModRoll`,
`ModRaise`, `ModSpawnWeight` - so your editor shows each field's meaning on hover and they ship
in the `.d.ts`. The rest of this section is the shape and the rules the types alone
don't tell you.

### `data`: the mods (`ModData`)

`ModData` is a plain object keyed by **`Mods.Id`** - the stable internal mod id
(e.g. `LocalIncreasedPhysicalDamagePercent8`), since a mod has no single display
name. Each value is a `Mod`:

```json
"LocalIncreasedPhysicalDamagePercent8": {
  "hash": 3003173568,
  "name": "Merciless",
  "domain": "Item",
  "domainId": 1,
  "generationType": "Prefix",
  "group": "LocalPhysicalDamagePercent",
  "tier": 8,
  "level": 82,
  "spawnLevel": 82,
  "stats": ["(170-179)% increased Physical Damage"],
  "statsMarkup": ["(170-179)% increased [Physical] Damage"],
  "rolls": [{ "stat": "local_physical_damage_+%", "min": 170, "max": 179, "displayMin": 170, "displayMax": 179 }],
  "families": ["LocalPhysicalDamagePercent"],
  "spawnWeights": [
    { "tag": "weapon", "weight": 1 },
    { "tag": "default", "weight": 0 }
  ],
  "tags": ["Damage", "Physical", "Attack"],
  "tagIds": ["physical_damage", "damage", "physical", "attack"],
  "desecrated": false
}
```

- **`hash` is the game's number of the mod**, `Mods.HASH32`. It is given for
  information only: the id is the identifier, and nothing is keyed or linked by the
  number.
- **`spawnLevel` is the lowest item level the mod goes on an item at**:
  `Mods.SpawnLevel_Override` where the row has one, else `level`. 303 mods have
  one on 1.0.0.5.3. An abyss mod of a weapon, an armour or jewellery is `level`
  65 and goes on from item level 1 (seen in the game on a mace of item level
  47); the two lowest tiers of the deflection and of the "Armour also applies to
  Elemental Damage" suffixes are levels 1 and 16 and roll from item level 30.
  `level` still ranks the tiers. `spawnLevel(mod)` in `/rolls` reads it, and
  `level` on a mod made without the field.
- **`stats` are the rendered roll**, each stat line with its range shown as
  `(min-max)` (`+(9-16) to Armour`, `Adds (1-2) to (4-5) Physical Damage`). A fixed
  roll (min equal to max) renders as a plain number. A stat the game shows on two
  lines stays one entry with a real line break (`"Area contains a Summoning
  Circle\nArea contains 1 Reactivation Runes"`). `rolls` carries the same rolls
  structured - `{ stat, min, max }` per stat - so you can do your own math; a
  two-stat line yields two rolls.
- **`min` and `max` are raw, `displayMin` and `displayMax` are what the line
  shows.** The table holds a stat's raw value; the line shows it through the
  description's handlers. Life Regeneration is stored per minute
  (`min: 126, max: 180`) and shown per second (`displayMin: 2.1, displayMax: 3`,
  "(2.1-3) Life Regeneration per second"); a "reduced" line shows a raw -15 as
  15. The display pair is the line's `(low-high)`, low to high, for an input
  bounded by what the player reads: a "reduced" roll of -20 to -10 is 10 to 20, so
  `displayMin` is there the end of `max`. The raw pair is what an item's mod values,
  `renderBlock` and `rawModValues` take. A display end is `null` where the
  line shows no number for it: a stat with no line ("Instant Recovery", a
  hidden stat), or a value its line prints in words ("Loads an additional
  bolt" at 1). Each end is read with `shownRange` from `@poe2-toolkit/ggpk`.
- **`unit` on a roll is how its line writes the raw value**, for a reader without this
  library: the raw value divided by `divisor`, then rounded to `decimals`, `nearest` (a
  half up) or `down`, where the unit has them. Life Regeneration has
  `{ "divisor": 60, "decimals": 1, "rounding": "down" }`, a leech held in hundredths of a
  percent `{ "divisor": 100 }` (711 is 7.11), a "reduced" line `{ "divisor": -1 }`. A roll
  without it is written as it is, or not at all. `null` where the line's rule is no
  division (the count of a map's Reactivation Runes, one less than the value): render it. Where the wording changes within a range
  ("reduced" at one end, "increased" at the other), it is of the high end's line, as the
  display pair is.
- **`statsMarkup` are the same lines as the game writes them**, its keyword
  links kept (`(15-26)% increased [Armour|Armour]`), one entry per line of
  `stats`: for a tooltip that underlines the word and opens its popup, as
  `@poe2-toolkit/tooltip-core` does. Without the links each reads as its
  `stats` line.
- **`tier` is the affix ladder position**, 1-based by ascending `level`: tier 1 is
  the weakest tier, tier 8 the strongest, matching the numeric suffix on the id.
  The ladder is scoped to `(group, domain, generationType)`, so an eight-tier item
  prefix ranks 1..8 even though its `group` also holds the fixed unique rolls of the
  same modifier. `null` when the mod has no group.
- **`spawnWeights` is the item-type gate** - which item types the mod can appear on.
  A mod can roll on an item when the **first** of its `spawnWeights` whose `tag` the
  item carries has a `weight` above zero; `weight` 0 blocks that tag, and the
  trailing `default` (which every item carries) is the catch-all. Order matters, so
  it is a list, not a map.
- **`domain` and `generationType`** are resolved from GGG's `ModDomains` /
  `ModGenerationType` enums. The rollable equipment affix pool is `domain: "Item"`
  with `generationType: "Prefix"` or `"Suffix"`. `"Unique"` is a catch-all, not
  only uniques' rolls: it also holds implicits and map, monster and league mods.
  The names come from dat-schema's list, which PoE1 and PoE2 share; past the
  first five domains they do not always describe PoE2's content, see
  [DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-mod-extractor/DATA.md#domain-and-generationtype).
  A domain the list does not name is its number, as a string: a waystone's
  mods are `"6"`, a relic's `"8"`.
- **`domainId`** is the number `domain` names (`Mods.Domain`), named or not:
  `1` for `Item`, `6` for a waystone's mods. `null` where the row has none.
  item-extractor's `modDomainId` is the same number; `canRoll` matches it.
- **`families`** are mutual-exclusion group ids: two mods sharing a family cannot
  both roll on one item.
- **`desecrated`** marks the desecrated pool, domain 28: mods nature never
  rolls. Desecration (an Abyssal bone) rolls its prefixes and suffixes, on
  equipment, jewels and waystones (`AbyssModHelmUlamanSuffix...`,
  `MapAbyssalOverrun`), each gated by its spawn weights; the abyss unique
  jewels roll its mods of generation type `Unique` (`UniqueHeart...`,
  `HistoricAbyssJewel...`). dat-schema's list (shared with PoE1) names the
  domain `Unveiled`, so `domain` says `"Unveiled"`; branch on `desecrated`,
  not on that name. 470 mods on 1.0.0.5.3: 377 prefixes and suffixes (17 of
  them for waystones) and 93 of type `Unique`.
- **`bloodforged`** is `true` on a Bloodforged mod ("of Blood", domain 30, which
  dat-schema names `Sentinel`), absent on the rest: suffixes a Bloodmark turns into,
  always fractured (`ConquerorsBootsImmuneToChill1`). Their spawn weights say on
  which items.
- **`essenceItemClasses`** are the item classes (`ItemClasses.Id`) an essence
  puts the mod on, absent when no essence gives it. An essence picks by item
  class, not by spawn tag, so its mods are gated by this list: a mod with the
  list and no positive spawn weight comes from an essence only
  (`EssenceLocalRuneAndSoulCoreEffect1` on `Gloves` and `Boots`); a mod with
  both also rolls naturally (an essence's outcome tiers, `Strength2`). 202
  mods on 1.0.0.5.3, 81 of them from an essence only.
- **`liquidEmotionBases`** are the jewels a Liquid Emotion puts the mod on, by the
  ids of their bases (a Ruby's `Metadata/Items/Jewels/JewelStr`), absent when none gives it. As with an essence, a
  mod with the list and no positive spawn weight comes from an emotion only
  (`CraftedJewelPrefixEffect`, "(40-60)% increased Effect of Prefixes").
- **`grantedSkills`** are the skills the mod grants (`ModGrantedSkills`),
  absent when it grants none: each skill's gem by gem-extractor's key, the name
  an item's "Grants Skill" line shows (the active skill's, "Compose Requiem",
  not its gem's "Requiem"), its icon and its levels, the same shape as
  item-extractor's `grantedSkills` of a base (ggpk's `GemSkill`). Most are a
  unique's mods (`UniqueGrantsHeraldOfAsh1`, `UniqueGrantsCastOnBlock1`), and
  most of those write no line of their own: the "Grants Skill" line is all the
  game shows of them. 161 mods on 1.0.0.5.3.
- **A line of `stats` may hold `\n`**: GGG's own break inside one description
  (`UniqueSpellsRemoveLifeFromNearbyMinion1`: "...from a nearby \nMinion to
  deal (40-60)% more Damage"), which the game shows as two rows. 169 mods on
  1.0.0.5.3. A reader that matches an item's text row by row splits on it.
- **`tags`** are the mod's tags as the game shows them beside it ("Life",
  "Elemental", "Fire", "Attack"): `Mods.ImplicitTags` named by
  `Tags.DisplayString`, in the table's order. A tag without a display string
  (`elemental_damage`, `fire_resistance`) is left out, as the game shows none
  for it. Not the spawn tags: those are `spawnWeights`' `tag`s. Over half the
  mods have some (9 877 of 18 698 on 1.0.0.5.2).
- **`tagIds`** are all of those tags by `Tags.Id`, the ones without a display
  string too (`defences`): what a Catalyst's kind of quality raises a mod by
  (item-extractor's `qualityTypes`).
- **`scalable: false`** on a roll marks a value the game never scales
  (`Stats.IsScalable`): "Deal no Elemental Damage", an amulet's instilled notable.
  Neither a quality nor another mod raises it. A roll without the field scales.
- **`raises`** on a roll says which other mods of the same item its value raises, in
  percent (`ModEffectStats`). "(20-30)% increased Explicit Resistance Modifier
  magnitudes" (`AlloyEffectOfResistanceMods1`) has
  `{ "tags": ["resistance"], "implicits": false, "explicits": true }`: the explicits with one of
  `tags` among their `tagIds`, every one where `tags` is empty. `generationType` is there
  where it raises the prefixes or the suffixes alone (`CraftedJewelPrefixEffect`).
  `@poe2-toolkit/item-core` applies it (`modRaises`), in an item's stats and in
  `@poe2-toolkit/tooltip-core`'s tooltip.
- **`described: false`** on a roll marks a stat the game's description file has
  no line for (the size of a jewel's circle, `local_jewel_effect_base_radius`):
  it writes nothing on an item. A stat a set of descriptions lacks without the
  mark is one of another patch.
- **`passive: true`** on a roll marks a passive's skill id: From Nothing's keystone,
  an amulet's instilled notable. The mod's own range is 0 to 0, which names none.
- **`radiusPassives`** is on the mods that give their stats to passives in a
  jewel's radius (a Time-Lost jewel's, Against the Darkness's): `small` or
  `notable` (`Mods.RadiusJewelType`). `stats` has the stat's own line, "(2-3)%
  increased Warcry Speed"; the item shows it in the game's sentence, "Small
  Passive Skills in Radius also grant (2-3)% increased Warcry Speed", which
  `@poe2-toolkit/tooltip-core` writes, for one mod alone its `modLines`.

- **`transformedFrom`** is on the 628 modifiers of Fists of Stone (`HandWraps*`), which
  the gloves of a Martial Artist with Way of the Stonefist turn into while worn: the id
  of the ordinary modifier each takes the place of, `IncreasedLife1` on
  `HandWrapsIncreasedLife1`. No table links the two, the ids do; the names of the affixes
  are the same, and Lochtonial Caress and Maligaro's Virtuosity have in the game what
  theirs give (1.0.1.2.2). `null` on 11: the bases' 3 implicits and 8 of uniques. How a
  value of the one becomes a value of the other is not known.

### Joining mods to items

A mod and an item from [`@poe2-toolkit/item-extractor`](../poe2-item-extractor) share
two vocabularies - the domain (`mod.domainId` / `item.modDomainId`) and the spawn tags
(`mod.spawnWeights[].tag` / `item.tags`) - so the compatible mods for an item are a
pure filter, with no lookup table. A mod rolls when it is in the item's
**domain** *and* the **first** of its `spawnWeights` whose `tag` the item carries has
a positive weight. The domain comes first: many mods carry a positive `default`
weight, so tag-matching alone would let unrelated domains (Monster, Heist, Atlas, ...)
leak onto every item. `canRoll(item, mod)` is that filter, in the browser-safe
subpath `@poe2-toolkit/mod-extractor/rolls` (and the main entry):

```ts
import { canRoll } from '@poe2-toolkit/mod-extractor/rolls';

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
  by one bone where it is given too (see [The bones](#bones-what-desecrates-an-item));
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
[The bones](#bones-what-desecrates-an-item)). The Genesis tree's other tags,
`genesis_tree_caster` and `genesis_tree_minion`, are given to jewellery by no
table: the only row that gives them is the Grasping Mail's implicit
(`ItemCanAlsoRollRingMods`). An app that knows an item has them adds them to
`tags`.

```ts
import { readFileSync } from 'node:fs';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { ModData } from '@poe2-toolkit/mod-extractor';
import { canDesecrate } from '@poe2-toolkit/mod-extractor/rolls';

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

### `bones`: what desecrates an item

Each Abyssal bone (`AbyssBenchTicketTypes`, 12 on 1.0.0.5.3), as `Bone`:

```json
{
  "id": "Metadata/Items/Currency/AbyssalBenchTicketBreach",
  "name": "Altered Collarbone",
  "itemClasses": ["Amulet", "Ring", "Belt"],
  "maxItemLevel": null,
  "minModLevel": null,
  "tag": "breach_desecration"
}
```

- `itemClasses` are the classes it desecrates (item-extractor's `itemClass`),
  `maxItemLevel` the highest item level (64 for a Gnawed bone), `minModLevel` the
  lowest level of a mod it puts on (40 for an Ancient one, read against the
  mod's `level`: the data does not say which level, and by `spawnLevel` no Ancient
  bone would give an abyss mod). `null` for no limit.
- `tag` is the one it gives the item while it desecrates it. The Altered
  Collarbone's `breach_desecration` is what the 36 desecrated `GenesisTree*` mods
  of amulets, rings and belts need: no item has it otherwise.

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
import { addableMods } from '@poe2-toolkit/mod-extractor/rolls';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');
const bones = read('./public/mods/bones.json');

const genesis = (options: object) =>
  addableMods(items['Metadata/Items/Rings/FourRing1'], mods, [], { rarity: 'rare', itemLevel: 80, ...options }).includes('GenesisTreeRingMinionPuppetMaster');

console.log(genesis({}), genesis({ bones })); // false true
```

### Building a magic or rare item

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
import { addableMods, rollWeight } from '@poe2-toolkit/mod-extractor/rolls';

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
import { rollMods } from '@poe2-toolkit/mod-extractor/rolls';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
// item-extractor's and mod-extractor's data, as their CLIs write it.
const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');

const rolled = rollMods(items['Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1'], mods, [{ id: 'IncreasedMana1', values: [11] }], { rarity: 'rare', itemLevel: 82 });

console.log(rolled[0], rolled.length); // { id: 'IncreasedMana1', values: [ 11 ] } 6: three prefixes, three suffixes
```

### Mods the spawn weights keep off an item: sources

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
import { addableMods, checkModSources, essenceSources, genesisTreeSources, liquidEmotionSources, stonefistSources } from '@poe2-toolkit/mod-extractor/rolls';
import type { ModSource } from '@poe2-toolkit/mod-extractor/rolls';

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

### Enchantments

An item's enchantments are apart from its implicits and explicits: the game shows
them in a section of their own. `enchantmentKind(id, mod)` says which mods they
are: `'corruption'` for one a corruption puts on an item, `'instilled'` for the
notable an amulet is instilled with, `null` for any other mod.

```ts
import { readFileSync } from 'node:fs';
import { canCorrupt, enchantmentKind } from '@poe2-toolkit/mod-extractor/rolls';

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

### The tier the game shows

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
import { gameTier } from '@poe2-toolkit/mod-extractor/rolls';

gameTier(item, ladders, 'IncreasedMana1'); // 11 on a wand
```

### `descriptions`: a mod at the values it rolled

`stats` shows a mod's whole range. An item has one value per roll, and the
game sums the values of one stat over the item's mods before it writes the
line. `descriptions` holds what that takes: the blocks of GGG's
`stat_descriptions.csd` that render every stat the mods roll, as
`pickStatDescriptions` from `@poe2-toolkit/ggpk` gives them. Render through
them with the browser-safe renderer of `@poe2-toolkit/ggpk/stat-descriptions`:

```ts
import { renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';

const index = statIndexOf(descriptions);
const mod = data.LocalIncreasedPhysicalDamagePercent8;

renderBlock(index, mod.rolls.map((roll) => roll.stat), [174], { markup: true }).lines;
// ['174% increased [Physical] Damage']
```

Some values stand for a name: Mageblood's legacies, the keystone of a Flesh Crucible, the
affinities of Pale Sovereign's Demand, the skill of a Prism of Belief. `descriptions.names` has
those names, and the renderer writes them:

```ts
const legacy = data.UniqueMagesLegacy01;

renderBlock(index, legacy.rolls.map((roll) => roll.stat), [7]).lines; // ['Legacy of Jade']
```

`statValueNames(index, 'local_unique_mages_legacy_1')` gives them all by value, for an app that
reads the value off an item's text. `stats` keeps the numbers: "Legacy of (1-14)".

The values are the raw stat values, on the scale of `rolls`.
`@poe2-toolkit/tooltip-core` renders an item's mods this way.

### A mod's raw values from its tooltip

A tooltip shows a value as its line's handlers make it: Life Regeneration is
stored per minute and shown per second, a "reduced" line shows -10 as 10.
`rawModValues(index, mod, shown, lines?)` in `/values` goes back: for each
roll, the raw value of its range that its line shows as the number given,
`null` where none does. Where two values show the same number, the mod's
`lines` as the tooltip has them tell which ("10% reduced" from "10%
increased"); else, or where a handler rounds, the lowest is taken. A range of
up to 2 001 values is searched value by value; a wider one (a timeless jewel's
seed, 79-30977) near the value its ends point to on each side of zero, as a
line's handlers show a value linearly there.

```ts
import { statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { rawModValues } from '@poe2-toolkit/mod-extractor/values';

const index = statIndexOf(descriptions);

rawModValues(index, data.LifeRegeneration2, [2.5]);
// [150]: "2.5 Life Regeneration per second", 150 per minute
```

## CLI: write the bundle to disk

```sh
poe2-mod-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/mods
```

All four flags are required. It writes `mods.json`, `stat-descriptions.json`
(the bundle's `descriptions`), `mod-ladders.json` (its `ladders`), `bones.json`
(its `bones`) and `icons/` (the icons of the skills the mods grant).

`--patch latest` asks the patch server for the version it serves now, the
only one the CDN still has; `--tables` must be decoded from that same patch,
with `poe2-export-tables` from `@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/mod-extractor \
  --tables ./tables/English \
  --cache ./.cache
```

### Tables this needs

`Mods`, `ModType`, `ModFamily`, `Stats`, `Tags`, `EssenceMods`,
`EssenceTargetItemCategories`, `ItemClasses`, `LiquidEmotionOutcomes`, `ModEffectStats`,
`AbyssBenchTicketTypes`, for the names some values stand for `UniqueMagesLegacy`,
`PassiveKeystoneList`, `Affinities`, `AffinityTiers` and `SkillGemsForUniqueStat`, and for the skills a mod grants `ModGrantedSkills`,
`SkillGems`, `BaseItemTypes`, `GemEffects`, `GrantedEffects`, `ActiveSkills` and
`ItemExperiencePerLevel`. A source whose `tablesDir` lacks one throws. Which
columns of each: `GGPK_COLUMNS`; what they mean: [DATA.md](./DATA.md).


## How it works

Where each piece of data lives in the game files, what the columns mean and how
they join is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-mod-extractor/DATA.md).

- Each mod carries its roll as a numeric `(stat id, [min, max])` range per stat.
  The stat-description engine from `@poe2-toolkit/ggpk` (GGG's own
  `stat_descriptions.csd`, read straight from the GGPK) renders each stat to text;
  the min-value and max-value passes are then merged into one ranged line
  (`renderRange` from `@poe2-toolkit/ggpk`). A
  value-dependent variant (different text at the two ends of a range) keeps the
  max-value line whole rather than producing a malformed range.
- **Tiers** are ranked within `(group, domain, generationType)` by ascending level,
  because one `ModType` group holds the same modifier for several contexts (its
  eight item prefixes sit beside dozens of fixed unique rolls); ranking the whole
  group would inflate the numbers.
- **Spawn weights** are read from `SpawnWeight_Tags` / `SpawnWeight_Values` in
  order, mapping each tag index to its `Tags.Id`. This is GGG's own first-match gate
  for where a mod can roll.
- **Tags** are read from `ImplicitTags`, each tag row named by its
  `Tags.DisplayString`; one without a display string is skipped.
- **Essences** are read from `EssenceMods`: each row's `Mod` and
  `OutcomeMods` get the item classes of its `TargetItemCategory`
  (`EssenceTargetItemCategories.ItemClasses` to `ItemClasses.Id`).
- **Liquid Emotions** are read from `LiquidEmotionOutcomes`: each row's prefix and
  suffix columns get the jewel they name, the Time-Lost one where `RadiusJewel` is 1.
- **`raises`** is read from `ModEffectStats`: the stat of a row, on any roll, raises the
  mods with the row's `Tags`.
- **Bones** are read from `AbyssBenchTicketTypes`: the base item's id and name, the
  item classes, the levels and the tag of each row.
- **`descriptions`** are the blocks of the same description file that render the
  stats any mod rolls, picked with `pickStatDescriptions`, so a consumer renders
  a mod at its rolled values without the whole file.
- **Granted skills** are read from `ModGrantedSkills` (`Mod`, `Skill`): each
  `SkillGems` row is named by ggpk's `gemSkills`, which item-extractor reads a
  base's skills with too (`BaseItemTypes.Id`, the first `GemEffects` row to its
  `GrantedEffects.ActiveSkill`, `ActiveSkills.DisplayedName` and
  `Icon_DDSFile`, the levels from `ItemExperiencePerLevel`). Their icons are
  decoded with `buildModIcons`, the bundle's only art.

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. Thank you to
Grinding Gear Games for making Path of Exile 2.

GGPK access is provided by [`@poe2-toolkit/ggpk`](../poe2-ggpk), which builds on
[`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer) (MIT, © SnosMe).
Full attribution is in the repository [NOTICE](../../NOTICE.md).

## License

MIT - see [LICENSE](./LICENSE).
