# Runes and soul cores: where the data lives

This is a map of the Path of Exile 2 game data behind runes, soul cores, idols
and the other socketables: which tables hold it, what the columns mean, how they
join, where the art is, and the traps along the way. It describes the game's
side of the contract; the [README](README.md) describes what this package
builds from it.

Checked against patch **1.0.0.2** (2026-12-11). The output was compared with the
decoded tables row by row (see [How this was verified](#how-this-was-verified)).
Row counts below are from that patch and will drift.

Three things are not repeated here because they are documented elsewhere:

- the container: how the patch CDN, bundles and the bundle index work, see the
  [Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
  page of the ggpk.discussion wiki;
- the column layout of every table, see
  [dat-schema](https://github.com/poe-tool-dev/dat-schema). This document says
  what the columns *mean* and how the tables connect, which dat-schema does not;
- what is shared by every extractor (file paths, the `.csd` stat description
  format, DDS decoding), see [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).

## At a glance

```mermaid
flowchart LR
    core["<b>SoulCores</b><br/>one row per socketable"]
    base["<b>BaseItemTypes</b><br/>name, art link"]
    stats["<b>SoulCoreStats</b><br/>one row per slot category"]
    cat["<b>SoulCoreStatCategories</b><br/>which item slot"]
    text["<b>Stat text</b><br/>Stats + stat_descriptions.csd"]
    art["<b>Art</b><br/>ItemVisualIdentity, socket textures"]

    stats -- SoulCore --> core
    core -- BaseItemType --> base
    stats -- StatCategory --> cat
    stats -- "Stats, BondedStats" --> text
    base -- ItemVisualIdentity --> art
```

A rune, soul core or idol is one row in `SoulCores` that points at its base
item. The effects are not on that row: they sit in `SoulCoreStats`, one row per
item slot the socketable can go into, each pointing back at the core. Foreign
keys between tables are row indexes, not ids.

## Sources

| Source | Kind | Used for |
|---|---|---|
| `SoulCores` | table, 318 rows | one row per socketable: base item, level requirement, kind |
| `SoulCoreStats` | table, 539 rows | the effects, one row per core and slot category |
| `SoulCoreStatCategories` | table, 37 rows | the slot an effect applies to, and its display text |
| `BaseItemTypes` | table, 5921 rows | the name and the link to the art |
| `ItemVisualIdentity` | table, 17 661 rows | the icon's DDS path |
| `Stats` | table, 30 149 rows | stat ids behind the stat columns |
| `data/statdescriptions/stat_descriptions.csd` | text | stat id + value to an English line |
| `art/textures/interface/2d/2dart/uiimages/ingame/*.dds` | DDS | the three item-socket textures |

Tables are `Data/Balance/<Name>.datc64`; see the shared
[`poe2-ggpk` notes](../poe2-ggpk/DATA.md) for how paths are hashed and cased.

## Socketables: `SoulCores`

Despite the name, the table holds every socketable ("Augment" in the game's
item class list), not only soul cores: runes, soul cores, idols, gazes and one
shard. In 1.0.0.2 all 318 rows have a base item and a unique name.

| Column | Meaning |
|---|---|
| `BaseItemType` | row in `BaseItemTypes`: the item itself, which gives the name, the icon and the item class |
| `RequiredLevel` | character level to equip; `0` means none (62 rows), which the package turns into `null` |
| `Type` | kind of socketable, see below |
| `Limit` | how many of this core a character can have equipped; `0` and `null` both occur and the code does not read it |
| `IsSocketBound` | `true` on 91 rows; not read |
| `Description`, `ExtraDescription` | row keys into other tables; set on 16 and 4 rows, not read |

`Type` is a small integer. The code does not read it. From the names in the
rows, the groups are:

| `Type` | Rows | Contents (by name) |
|---|---|---|
| 0 | 226 | the elemental and utility runes, in tiers: Lesser, plain, Greater, Perfect (`Desert Rune` family) |
| 1 | 52 | `Soul Core of ...` |
| 2 | 35 | `... Idol` |
| 3 | 4 | the `... Gaze` cores (level 60) |
| 4 | 1 | `Raven-Touched Shard` (level 60, the only socket-bound one) |

The meaning of the numbers is inferred from those names, not documented by the
game files.

Every `BaseItemTypes` row behind a core has item class 106, whose id is
`SoulCore` and whose display name is `Augment` (`ItemClasses`, 124 rows). The
base `Id` lives under `Metadata/Items/SoulCores/`, e.g.
`Metadata/Items/SoulCores/RuneFireLesser` for `Lesser Desert Rune`.

**Released cores.** The package drops a core whose name is empty or contains
`DNT` (`[DNT]`, `[DNT-Unused]`), and trims stray spaces from names. In 1.0.0.2
neither case occurs: all 318 rows survive. The filter is there for earlier
patches and for the next one.

## Effects: `SoulCoreStats`

One row per (core, slot category). 539 rows, and every core has at least one
(`SoulCore` covers rows 0 to 317 completely):

| Rows per core | Cores |
|---|---|
| 1 | 180 |
| 2 | 67 |
| 3 | 59 |
| 4 | 12 |

| Column | Meaning |
|---|---|
| `SoulCore` | row in `SoulCores` |
| `StatCategory` | row in `SoulCoreStatCategories`: the slot this row applies to |
| `Stats`, `StatsValues` | the effect when the core is socketed: stat rows and their values, paired by position |
| `BondedStats`, `BondedStatsValues` | the bonded effect, same shape |

```mermaid
flowchart LR
    row["SoulCoreStats<br/>one row"]
    core["SoulCores"]
    cat["SoulCoreStatCategories"]
    stat["Stats<br/>Id"]

    row -- SoulCore --> core
    row -- StatCategory --> cat
    row -- "Stats[i], BondedStats[i]" --> stat
```

Things to know:

- `Stats` and `StatsValues` always have the same length, and so do
  `BondedStats` and `BondedStatsValues` (checked on all 539 rows). One row
  carries 0 to 3 stats, with a single outlier of 8 (see below). 430 rows have one
  stat, 69 have two, 36 have none.
- The 36 rows with no `Stats` belong to 12 cores and carry only a bonded effect.
  Do not skip a row because `Stats` is empty.
- 420 rows have `BondedStats`. The bonded effect is stored on every slot row of
  the core, so a core's bonded lines repeat per slot, and each is prefixed with
  that row's slot (`Martial Weapon: 30% increased Ignite Magnitude`,
  `Wand or Staff: 30% increased Ignite Magnitude`). This package emits them as a
  second list.
- Within one core a slot category appears at most once (checked), so there is no
  merging to do.
- The 8-stat row is core 262, `Legacy of Erian's Cobble Helmet`, on the `Helmet`
  category. It is a normal row, just a long one.

A worked example, `Desert Rune` (`SoulCores` row 1, base 635, level 15):

| `SoulCoreStats` row | Category | `Stats` (ids) | Values | `BondedStats` |
|---|---|---|---|---|
| 3 | Martial Weapon | `local_minimum_added_fire_damage`, `local_maximum_added_fire_damage` | 7, 11 | `base_ignite_effect_+%` = 30 |
| 4 | Wand or Staff | `non_skill_base_all_damage_%_to_gain_as_fire` | 14 | `base_ignite_effect_+%` = 30 |
| 5 | Armour | `base_fire_damage_resistance_%` | 14 | `base_maximum_life` = 20, `base_maximum_mana` = 20 |

which is the `effects` and `bonded` lists shown in the README.

## Slot categories: `SoulCoreStatCategories`

A category says which equipment the effect applies to. A rune is not one effect
everywhere: `Desert Rune` adds fire damage on a martial weapon and gives a fire
resistance on armour (see the example above). That is why a core has one `SoulCoreStats` row per
category.

| Column | Meaning |
|---|---|
| `Id` | the category's internal name, e.g. `Martial Weapon`, `Body Armour`, `Helmet` |
| `Display` | the player-facing name; empty on 20 of the 37 rows |

How the package picks the label: `Display` if it is not empty, else `Id`. Both
can carry GGG markup, and the code unwraps `[ref|text]` to `text` and `[ref]`
to `ref`. On 4 rows the display text has it
(`[MartialWeapon|Martial Weapon]`, `[CasterWeapon|Caster Weapon]`,
`[ParryingShield|Parrying Shields]`, `[MartialWeapon|Martial Weapon], Wand or Staff`).

The 37 categories, grouped by what they cover:

| Group | Categories (by `Id`) |
|---|---|
| everything | `All` (displays as `All Equipment`) |
| weapon families | `Martial Weapon`, `Caster Weapon`, `Wand or Staff`, `Martial Or Caster Weapon` (displays `Weapon`), `Martial Weapon Wand or Staff`, `Two Handed Weapon` |
| single weapon types | `Bow`, `Crossbow`, `Spear`, `Quarterstaff`, `Wand`, `Staff`, `Talisman`, `Dagger`, `Sword`, `One Hand Sword`, `Two Hand Sword`, `One Hand Mace`, `Two Hand Mace`, `Sceptre`, `Trap` |
| weapon combinations | `Quarterstaff or Spear`, `Maces or Talisman`, `Crossbow Bow or Spear`, `One Hand Mace or Quarterstaff` |
| armour | `Armour`, `Body Armour`, `Helmet`, `Gloves`, `Boots` |
| off-hand | `Focus`, `Shield`, `Buckler`, `Buckler or Targe`, `Shield or Buckler`, `Non-parrying Shields` |

In 1.0.0.2, 35 of the 37 categories are used. The two unused rows are index 15
(`Shield or Buckler`) and index 33 (`Two Handed Weapon`).

The table gives names only. It does not say which base item types belong to a
category, so the mapping from a category to equippable items is not in this
data. The package uses the category as a label, nothing more.

## Stat text

`Stats` and `BondedStats` hold row indexes into `Stats`, and `Stats.Id` is the
stat id (`base_ignite_effect_+%`). The English line is rendered from
`stat_descriptions.csd`, the base description file. The file format and the
renderer are covered in [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md); the
rune-specific parts are:

- Only the base `stat_descriptions.csd` is read; the code reads no other
  description file.
- A stat with no `Stats` row (index out of range or an empty `Id`) is dropped
  *together with its value*. Values are paired to stats before the filter, so a
  gap cannot shift values onto the wrong stats.
- A value missing from the values array counts as 0.
- Lines come out in description-file order, not column order, within one row.
  Multi-line templates write the break as a literal `\n`, which the package turns
  into a real newline.
- The final line is `<slot>: <line>`, using the label from the previous section.

## Art

### Rune icons

A socketable is a base item, so its icon is not on `SoulCores`. The chain is:

```mermaid
flowchart LR
    core["SoulCores"]
    base["BaseItemTypes"]
    ivi["ItemVisualIdentity"]
    dds["DDS file"]

    core -- BaseItemType --> base
    base -- ItemVisualIdentity --> ivi
    ivi -- DDSFile --> dds
```

`ItemVisualIdentity.DDSFile` is a direct DDS path. For `Lesser Desert Rune`:
base 645, `ItemVisualIdentity` 11735, `DDSFile`
`Art/2DItems/Currency/Runes/FireRuneTier1.dds`. The same row also has an `AOFile`
(`Metadata/Items/Socketables/Runes/Rune01Drop.ao`) for the dropped 3D model;
the package does not read it.

All 318 cores have an `ItemVisualIdentity`, and they resolve to 243 distinct
DDS files (tiers of one rune often share art, and some cores share a base
visual). The files sit in these folders under `Art/2DItems/Currency/`:

| Folder | Cores |
|---|---|
| `Expedition2` | 146 |
| `Runes` | 80 |
| `SoulCores` | 48 |
| `TormentedSpiritSocketables` | 31 |
| `AbyssalEyeSocketables` | 4 |
| `PerfectSoulCores` | 4 |
| `Ritual` | 4 |
| `Delirium` | 1 |

Counts are by core, from the package's own output. Where a path is a direct DDS
path, decode it with the shared DDS decoder.

### Socket textures

The item socket is not tied to any core. Three UI textures, fixed paths from the
code, all under `art/textures/interface/2d/2dart/uiimages/ingame/`:

| File | Content |
|---|---|
| `runesocketfilled.dds` | the rune content, no ring |
| `soulcoressocketfilled.dds` | the soul-core content, no ring |
| `soulcoressocketempty.dds` | the bare ring, drawn for every socket |

GGG ships no rune-specific empty socket, so the soul-core ring is the shared one.
The filled textures carry content only; draw the ring first and layer them over
it. These paths are written in the code, not found in a table.

## Pitfalls

- **The table name misleads.** `SoulCores` is every socketable, runes and idols
  included (all 318 bases sit under `Metadata/Items/SoulCores/`). Do not filter it down to names starting with "Soul Core".
- **Ids versus indexes.** `SoulCoreStats.SoulCore` is a row index into
  `SoulCores`, `StatCategory` is a row index into `SoulCoreStatCategories`, and
  `Stats` values are row indexes into `Stats`. Indexes move whenever a patch
  inserts rows before them.
- **Effects live on a different table.** Iterating `SoulCores` alone gives names
  and levels but no stats. Group `SoulCoreStats` by `SoulCore` first.
- **A row can have bonded stats only.** 36 rows have an empty `Stats` and a
  filled `BondedStats`.
- **Bonded effects repeat.** Every slot row repeats the core's bonded effect,
  prefixed with its own slot, so bonded lists look duplicated by design.
- **Display text is often empty.** 20 of the 37 category rows have no `Display`.
  Use `Id` as the fallback or those effects lose their slot name.
- **Markup in `Display`.** The text can hold `[ref|text]`; unwrap it before
  showing it.
- **Level 0 is not a level.** `RequiredLevel` 0 means no requirement (62 rows
  here).
- **Placeholders by name.** Unreleased cores are marked with `DNT` in the name,
  not by a flag. None are present in 1.0.0.2, so the filter does nothing on this
  patch.
- **Stray spaces in names.** GGG sometimes leaves spaces around a name; trim
  before using it as a key.
- **Cores share art.** 318 cores point at 243 DDS files, so decode each distinct
  path once.

## How this was verified

- Every join above was followed in the decoded tables for patch 1.0.0.2: all
  539 `SoulCoreStats` rows resolve to a core and a category, and all stat
  indexes resolve to a `Stats.Id`.
- The `Desert Rune` and `Lesser Desert Rune` rows were followed end to end,
  from `SoulCores` through `SoulCoreStats`, the category, `Stats` and the base
  item to the DDS file, and match the example in the README.
- The row counts, the `Type` groups and the art folders come from the table JSON
  files and from the package's own output (318 runes, 549 effect lines).
