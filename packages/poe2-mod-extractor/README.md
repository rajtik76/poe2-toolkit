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
is to show, for a given item, only the mods that can roll on it: the rules for that are
in [`@poe2-toolkit/mod-core`](../poe2-mod-core).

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
- **`named: true`** on a roll marks another value that stands for a name: Mageblood's
  legacy, a Flesh Crucible's keystone, an affinity of Pale Sovereign's Demand, the skill of
  a Prism of Belief. It is a number of something, no amount, so nothing multiplies it;
  `descriptions.names` has the names.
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
pure filter, with no lookup table. That filter and every other rule over this data is in
[`@poe2-toolkit/mod-core`](../poe2-mod-core), which reads no game files: what rolls on an
item (`canRoll`), what a bone, an essence or a corruption puts there, what a magic or
rare item can still take (`addableMods`), the tier the game shows (`gameTier`), and a
mod's raw values from its tooltip (`rawModValues`).

```ts
import { canRoll } from '@poe2-toolkit/mod-core';

const compatible = Object.keys(mods).filter((id) => canRoll(item, mods[id]));
```

The main entry of this package exports most of them too. Its entries `/rolls` and
`/values` give what they did and are deprecated: they go in the next major version.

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

Which item a bone desecrates and which mod it puts there:
[mod-core's README](../poe2-mod-core/README.md#what-a-bone-desecrates).

### `descriptions`: a mod at the values it rolled

`stats` shows a mod's whole range. An item has one value per roll, and the
game sums the values of one stat over the item's mods before it writes the
line. `descriptions` holds what that takes: the blocks of GGG's
`stat_descriptions.csd` that render every stat the mods roll, as
`pickStatDescriptions` gives them. Render through them with
[`@poe2-toolkit/stat-descriptions`](../poe2-stat-descriptions), in a browser too:

```ts
import { renderBlock, statIndexOf } from '@poe2-toolkit/stat-descriptions';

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
  The renderer of `@poe2-toolkit/stat-descriptions` (GGG's own
  `stat_descriptions.csd`, read straight from the GGPK) renders each stat to text;
  the min-value and max-value passes are then merged into one ranged line
  (`renderRange`). A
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
