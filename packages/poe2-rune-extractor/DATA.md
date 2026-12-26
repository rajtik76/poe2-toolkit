# Runes and soul cores: where the data lives

This is a map of the Path of Exile 2 game data behind runes, soul cores, idols
and the other socketables: which tables hold it, what the columns mean, how they
join, where the art is, and the traps along the way. It describes the game's
side of the contract; the [README](README.md) describes what this package
builds from it.

Checked against patch **1.0.0.2** (2026-12-11). The output was compared with the
decoded tables row by row (see [How this was verified](#how-this-was-verified)).
Row counts below are from that patch and will drift. The type, limit and
description sections were added on patch **1.0.0.3.3** (2026-12-15), and
their counts are from that one.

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
    kind["<b>SoulCoreTypes</b><br/>Rune, Soul Core, Idol"]
    limit["<b>SoulCoreLimits</b><br/>Limited to"]
    cs2["<b>ClientStrings2</b><br/>own descriptions"]
    cur["<b>CurrencyItems</b><br/>stack size, description"]
    sockart["<b>CustomSocketArt</b><br/>art in a socket"]
    warp["<b>Expedition2WarpingRuneStatToTag</b><br/>stat to item tag"]

    stats -- SoulCore --> core
    core -- BaseItemType --> base
    core -- Type --> kind
    core -- Limit --> limit
    core -- "Description, ExtraDescription" --> cs2
    cur -- BaseItemType --> base
    stats -- StatCategory --> cat
    stats -- "Stats, BondedStats" --> text
    base -- ItemVisualIdentity --> art
    sockart -- BaseItemType --> base
    warp -- Stat --> text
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
| `SoulCoreTypes` | table, 5 rows (1.0.0.3.3) | the kind's name: Rune, Soul Core, Idol, Abyssal Eye, Congealed Mist |
| `SoulCoreLimits` | table, 4 rows (1.0.0.3.3) | the "Limited to" count and text |
| `ClientStrings2` | table, 1443 rows (1.0.0.3.3) | the description of the unique augments and the Aldur runes' extra line |
| `CurrencyItems` | table, 1591 rows (1.0.0.3.3) | stack size and the description worded for the augment's slots |
| `CustomSocketArt` | table, 287 rows (1.0.1.2.2) | the art drawn in a socket holding the augment |
| `Expedition2WarpingRuneStatToTag` | table, 6 rows (1.0.0.5.3) | the tag a warping rune's stat gives its item |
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
| `Type` | row in `SoulCoreTypes`: the kind of socketable, see below |
| `Limit` | row in `SoulCoreLimits`: how many an item may hold, see [Limit](#limit-soulcorelimits); `null` for none |
| `IsSocketBound` | `true` on 91 rows: once socketed, the core cannot be replaced; read into `socketBound` |
| `CanSocketInUniqueItems`, `CanSocketInJewellery`, `CanSocketInCorruptedSanctified` | where the core goes; `false` on 12, 86 and 15 of 318 rows in 1.0.0.5.2 (the Aldur runes and the unique augments among them); read into `canSocketIn...` |
| `CanSocketInMartialArtistSlots` | `true` on 131 of 318 rows in 1.0.0.5.3 (128 runes, the Panther, Hawk and Stoat Idol); read into `canSocketInMartialArtistSlots`. The Martial Artist's chakras, which its Runic Meridians (`enable_chakras`) opens: Path of Building reads the column as `canSocketInChakraSlots` |
| `Description`, `ExtraDescription` | rows in `ClientStrings2`; set on 16 and 4 rows, see [Description](#description) |

`Type` is a row in `SoulCoreTypes` (`Id`, `Name`, `EffectStat`,
`SocketedStat`); the package reads `Name`, which carries a keyword link
(`[SoulCore|Soul Core]`), into `type` and `typeMarkup`. The groups:

| `Type` | `SoulCoreTypes.Id` | Shown | Rows | Contents (by name) |
|---|---|---|---|---|
| 0 | `Rune` | Rune | 226 | the elemental and utility runes, in tiers: Lesser, plain, Greater, Perfect (`Desert Rune` family) |
| 1 | `SoulCore` | Soul Core | 52 | `Soul Core of ...` and the four `... Thesis` |
| 2 | `Idol` | Idol | 35 | `... Idol`, `Idol of ...` and the four `Carved ...` |
| 3 | `AbyssalEye` | Abyssal Eye | 4 | the `... Gaze` cores (level 60) |
| 4 | `CongealedMist` | Congealed Mist | 1 | `Raven-Touched Shard` (level 60, the only socket-bound one) |

Go by `Type`, not by the name or the base id: 18 idols have a base id under
`Metadata/Items/SoulCores/Talisman*`, and the unique augments name no kind.

### Limit: `SoulCoreLimits`

| Row | `Id` | `Limit` | `Text` | Cores (1.0.0.3.3) |
|---|---|---|---|---|
| 0 | `GenericLimit1` | 1 | empty | 136 |
| 1 | `GenericLimit2` | 2 | empty | 0 |
| 2 | `AncientAugment` | 1 | `{0} [Ancient\|Ancient Augment]` | 16 |
| 3 | `AldursLegacyLimit1` | 1 | `{0} [AldursLegacy\|Aldur's Legacy]` | 73 |

`SoulCores.Limit` is a row index, so `0` is `GenericLimit1`, not "no limit";
`null` (93 cores) is none. The package fills `{0}` with the count and keeps the
rest as the `label` after "Limited to" (`1 Ancient Augment`), or the count
alone where `Text` is empty. The label "Limited to" is
`ClientStrings.JewelItemLimit`.

A row with a `Text` names a kind of augment, and its limit counts every core
of that row together: an item holds one Ancient Augment, whichever, and one
of Aldur's Legacy. A row without one counts the core alone: "Limited to: 1" on
a soul core lets an item hold one of that core, beside others. The package
gives the row as `limit.id` and this as `limit.shared`.

### Description

The text at the bottom of the tooltip, worded for the slots the augment fits,
lives on the base's `CurrencyItems` row, not on `SoulCores`:

| Source | Cores (1.0.0.3.3) | Example |
|---|---|---|
| `SoulCores.Description` -> `ClientStrings2.Text` | 16 (the unique augments) | `ItemDescriptionAbyssGazeSocketable`: "... in an Armour ..." |
| `CurrencyItems.Description`, by `BaseItemType` | 222 with a text | "Place into an empty [Augment] Socket in a Body Armour or a Focus to apply its effect to that item. ..." |
| none | 80 (`CurrencyItems.Description` empty, e.g. `Desert Rune`, `Perfect Adept Rune`) | |

The 16 unique augments and `Legacy of Kingsguard` have no `CurrencyItems` row,
so no stack size either. Some texts end in a space or hold a double space
(`in a  Quarterstaff`); the package trims the ends only.
`ClientStrings.ItemDescriptionSoulCore` holds the game's generic text ("... in
a Weapon or Armour ..."); the package does not put it in place of a missing
description.

`SoulCores.ExtraDescription` is set on the four Aldur runes (`Passion of
Aldur`: "Forged by the Passion of Aldur", `ClientStrings2`
`ItemDescriptionRuneConvertFireEnhancementTextOverride`). The game does not
show it on the rune's tooltip (checked on `Passion of Aldur`); the id suggests
it replaces a text on the item the rune transforms.

The flavour text is the base's: `BaseItemTypes.FlavourText` -> `FlavourText.Text`,
set on 104 cores, with `\r\n` line breaks and no markup.

`CurrencyItems.StackSize` is 10 on 229 cores and 1 on 72.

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

### Item tags: `Expedition2WarpingRuneStatToTag`

Six rows, `Stat` (a row in `Stats`) and `Tag` (a row in `Tags`): the stats
`warping_rune_add_item_tag_1` to `_6` give the item the augment sits in a tag
of its own. They are the effect stats (value 1) of the six warping runes, each
in one slot, and the tags are those of the influence mods' spawn weights
(`SoulInfluence*`, `TimeInfluence*` and so on), which no base carries:

| Augment | Slot | Stat | Tag |
|---|---|---|---|
| Uhtred's Sidereus | Boots | `warping_rune_add_item_tag_1` | `chronomancy` |
| Medved's Tending | Body Armours | `warping_rune_add_item_tag_2` | `soul` |
| Vorana's Carnage | Helmets | `warping_rune_add_item_tag_3` | `berserking` |
| Kolr's Hunt | Gloves | `warping_rune_add_item_tag_4` | `marksman` |
| Katla's Gloom | Gloves | `warping_rune_add_item_tag_5` | `decay` |
| Thrud's Might | Weapon | `warping_rune_add_item_tag_6` | `destruction` |

The game's line says the same ("Body Armour: Can roll Soul modifiers"). This
package gives them as `itemTags`, per slot as `effectStats` gives the stats.

## Slot categories: `SoulCoreStatCategories`

A category says which equipment the effect applies to. A rune is not one effect
everywhere: `Desert Rune` adds fire damage on a martial weapon and gives a fire
resistance on armour (see the example above). That is why a core has one `SoulCoreStats` row per
category.

| Column | Meaning |
|---|---|
| `Id` | the category's internal name, e.g. `Martial Weapon`, `Body Armour`, `Helmet` |
| `Display` | the player-facing name; empty on 20 of the 37 rows |
| `TargetItemClasses` | rows in `ItemClasses`: the item classes the category takes (empty on `All`, `Martial Weapon`, `Armour`) |
| `ItemClassFlag` | the `ItemClassFlags` value a class needs to be taken too: `0` (`WEAPON`) on `Martial Weapon`, `Martial Or Caster Weapon` and `Martial Weapon Wand or Staff`, `5` (`ARMOUR`) on `Armour`, `8` (past the enum: none) on the rest. dat-schema names it since dat-schema#273 |

How the package picks the label for `effects` and `bonded`: `Display` if it is
not empty, else `Id`, as Path of Building does. The game names a category with
no display by its target item classes (`ItemClasses.Name`): `Helmets`, `Body
Armours`, `Boots`, `Foci` (checked against the game's tooltips of `Raven-Touched
Shard`, `Amanamu's Gaze` and `Legacy of Kingsguard`). Each of the 20 rows with
no display targets exactly one class. `effectsMarkup` and `bondedMarkup` use
the game's label, `Display`, else the classes, else `Id`. `slotClasses` gives,
by that label, the classes' `ItemClasses.Id`; the data names none for `All`,
`Martial Weapon` and `Armour`. Those take the classes with a flag instead:
`ItemClasses.ItemClassFlags` lists each class's flags of the same enum
(`WEAPON` on the bows, swords, maces, spears, crossbows and the rest of the
martial weapons, not on wands, staves and sceptres; `ARMOUR` on the helmets,
body armours, gloves, boots, shields and foci), and `slotFlags` gives the flag
by label. `All` has neither and goes on any item. `slotIds` gives, by the same
label, the category's `Id`. Both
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

A category reaches the base item types through their class: a base's
`ItemClass` is in its `TargetItemClasses`, or has its `ItemClassFlag`.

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

### Socketed art: `CustomSocketArt`

What the game draws in a socket holding an augment is in a table, one row per
augment:

| Column | Meaning |
|---|---|
| `BaseItemType` | row in `BaseItemTypes`: the augment |
| `Art` | a UIImages sprite name (`Art/2DArt/UIImages/InGame/RuneSocketFilledFire`), resolved through `art/uiimages1.txt` |

On 1.0.1.2.2 it has 287 rows for 319 cores and 30 different pieces of art: the
plain rune (`RuneSocketFilled`) and soul core (`SoulCoresSocketFilled`), a
`Special` variant of each, one per element (`RuneSocketFilledFire`, `Cold`,
`Lightning`, `Chaos`, `Physical`), the Abyss eyes (`AbyssSocketFilledAmanamu`),
the Azmeri, Wardic, Ritual and endgame runes. The seven named idols (of Kraityn,
Silk and the rest) got their rows in 1.0.1. The 32 cores without a row are seven
idols (Panther, Hawk, Stoat and the four Carved), the ward and charging runes, the Emergent runes, a few Warding and
Ancient runes and one soul core; no table says what the game draws for those.

What it draws, seen in the game (`socketArtShown`, `DEFAULT_SOCKET_ART`):

| Kind (`SoulCoreTypes.Id`) | Without a row | Seen |
|---|---|---|
| `Rune` (24) | `RuneSocketFilled`, the plain rune's | a Lesser Ward Rune in a body armour; not one of the ten below |
| `Idol` with a colour tag (3) | `AzmeriSocketFilled` of its `BaseItemTypes.Tags` colour: `primal_idol` Primal, `sacred_idol` Sacred, `vivid_idol` Vivid, `wild_idol` Wild | an Idol of Kraityn (`vivid_idol`) in gloves, the plain Vivid art, before 1.0.1 gave it a row |
| `SoulCore` (1) | `SoulCoresSocketFilled` | not seen: by likeness to the runes |
| `Idol` tagged `rune`, the four Carved idols | not known | none found |

**Ten runes may have other art than shown.** Seven Warding Runes (of Annihilation,
Armature, Obsession, Equinox, Salvaging, Bodyguards and Hollowing) and three Ancient
Runes (of Extraction, Blades and Mechanism) have no row, while every rune of their
families that has one shows the family's own: `WardicRuneSocketFilled` (seen in the
game on a Warding Rune of Reinforcement) and `RuneSocketFilledSpecial`. They show the
plain rune's here as the other runes without a row; not checked in the game.

Every idol with a row has the Azmeri art of its tag (a named idol the `Special`
variant, a corrupted one `RitualSocketFilled`), which is the rule the tag
default follows.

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
- **Limit 0 is a row.** `SoulCores.Limit` 0 is `GenericLimit1` ("Limited to:
  1"); only `null` means no limit.
- **The description is not on `SoulCores`.** For all but 16 cores it is the
  base's `CurrencyItems.Description`, and 80 of those are empty.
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
- On 1.0.0.3.3 the type, limit, stack size and description of `Atmohua's Soul
  Core of Retreat`, `Idol of Maxarius` and `Lesser Adept Rune` were compared
  with screenshots from the game; the characterization test checks them.
