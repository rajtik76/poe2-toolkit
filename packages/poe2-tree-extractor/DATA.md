# Passive tree: where the data lives

This is a map of the Path of Exile 2 game data behind the passive tree: which
files and tables hold it, what the columns mean, how they join, where the art
is, and the traps along the way. It describes the game's side of the contract;
the [README](README.md) describes what this package builds from it.

Checked against patch **1.0.0.2** (2026-12-11). The output was compared node by
node with GGG's own tree export
([grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export))
and with Path of Building's 1.0 tree. Row counts below are from that patch and
will drift.

The shared basics (fetching files, the bundle index, reading tables, stat
description files, DDS and sprite images) are in
[the ggpk package's DATA.md](../poe2-ggpk/DATA.md). Two more things are not
repeated here because they are documented well elsewhere:

- the container: how the patch CDN, bundles and the bundle index work, see the
  [Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
  page of the ggpk.discussion wiki;
- the column layout of every table, see
  [dat-schema](https://github.com/poe-tool-dev/dat-schema). This document says
  what the columns *mean* and how the tables connect, which dat-schema does not.

## At a glance

```mermaid
flowchart LR
    psg["<b>passiveskillgraph.psg</b><br/>positions and links"]
    ps["<b>PassiveSkills</b><br/>one row per node"]
    text["<b>Stat text</b><br/>Stats + .csd files"]
    classes["<b>Classes and ascendancies</b><br/>Characters, Ascendancy, overrides"]
    variants["<b>Variant nodes</b><br/>PassiveSkillVariants"]
    art["<b>Art</b><br/>icons, frames, mastery patterns"]
    grants["<b>Grants and anointments</b><br/>SkillGems, BaseItemTypes, Blight*"]

    psg -- "skillId = PassiveSkillGraphId" --> ps
    ps --> text
    ps --> classes
    ps --> variants
    ps --> art
    ps --> grants
```

The geometry (where a node sits, what it links to) lives only in the binary
`.psg` graph. Everything else about a node lives in `PassiveSkills`. The two
meet on one number: the `.psg` node's `skillId` equals
`PassiveSkills.PassiveSkillGraphId`, which is also the node id GGG's export and
Path of Building use. Foreign keys between tables are row indexes, not ids.

## Sources

| Source | Kind | Used for |
|---|---|---|
| `metadata/passiveskillgraph.psg` | binary | groups, node positions, edges, class-start roots |
| `PassiveSkills` | table | every node's name, icon, stats, flags, ascendancy |
| `Stats` | table | stat ids behind `PassiveSkills.Stats` |
| `data/statdescriptions/stat_descriptions.csd` | text | stat id + value to an English line |
| `data/statdescriptions/passive_skill_stat_descriptions.csd` | text | passive wording that supersedes the base file |
| `Characters` | table | classes, their numbers, base attributes, class portrait |
| `Ascendancy` | table | ascendancies, their class, portrait, replacement |
| `ClassPassiveSkillOverrides` | table | per-class node swaps |
| `AscendancyPassiveSkillOverrides` | table | per-ascendancy node swaps (Abyssal Lich over Lich) |
| `PassiveSkillVariants`, `PassiveSkillVariantTypes` | tables | 1.0 variant nodes and their picks |
| `PassiveSkillMasteryGroups`, `PassiveSkillTreeMasteryArt` | tables | mastery background patterns |
| `PassiveJewelSlots` | table | which nodes are jewel sockets |
| `PassiveJewelRadii`, `GameConstants`, `ClientStrings` | tables | the sizes of the jewels' circles, their scale and their names |
| `Mods` | table | the size a jewel base's implicit sets |
| `PassiveJewelRadiiArt`, `AlternateTreeArt` | tables | the circles' art, and which sets are the timeless jewels' |
| `SkillGems`, `BaseItemTypes` | tables | names and ids of granted skills and items |
| `BlightCraftingResults`, `BlightCraftingRecipes`, `BlightCraftingItems` | tables | anointment recipes |
| `QuestStaticRewards`, `QuestFlags`, `ExperienceLevels` | tables | the passive-point budget |
| `PassiveSkillQuestStaticRewards` | table | the passives quests grant |
| `AlternateTreeExtraPassiveOverridesFromJewelStats` | table | the notables Undying Hate puts in place of others (`PassiveSkill`, a row of `PassiveSkills` off the tree) |
| `PassiveSkillTreeUIArt`, `PassiveSkillTreeNodeFrameArt` | tables | node frame sprites |
| `PassiveSkillTreeConnectionArt` | table | the art of the Atlas' lines |
| `PassiveSkillTrees`, `AtlasPassiveSkillSubTrees` | tables | the Atlas tree's graph, and the trees of its mechanics |
| `art/uiimages1.txt` | text | UI sprite name to DDS file and rectangle |

Tables are `Data/Balance/<Name>.datc64`. Paths in the bundle index are hashed
lower-case, so `Data/Balance/PassiveSkills.datc64` and
`data/balance/passiveskills.datc64` are the same file.

## The graph: `metadata/passiveskillgraph.psg`

A small little-endian binary file (185 707 bytes in 1.0.0.2) with no published
spec. This is the layout `src/psg.ts` reads; the parser fails if it does not
land exactly on the last byte, so a layout change cannot pass unnoticed.

| Field | Type | Notes |
|---|---|---|
| version | u8 | 3 |
| graph type | u8 | 0 |
| orbit count | u8 | 10 |
| passives per orbit | u8 × orbit count | `1, 12, 24, 24, 72, 72, 72, 24, 72, 144` |
| root count | u32 | 6 |
| roots | (u32 id, u32 curvature) × root count | the six class-start nodes; curvature is always 0 so far |
| group count | u32 | 2046 |
| groups | see below | |

Each group:

| Field | Type | Notes |
|---|---|---|
| x, y | f32, f32 | world position of the group centre |
| flag | u32 | purpose not decoded |
| unknown | u32 | purpose not decoded |
| proxy | u8 | 1 for a geometry-only group; none in 1.0.0.2 |
| node count | u32 | |
| nodes | see below | |

Each node:

| Field | Type | Notes |
|---|---|---|
| skill id | u32 | = `PassiveSkills.PassiveSkillGraphId` |
| orbit | u32 | ring index into the orbit tables |
| orbit index | u32 | slot on that ring |
| edge count | u32 | |
| edges | (u32 target, i32 orbit word) × edge count | outgoing only |

**Position.** A node sits on a ring around its group centre:

```
radius = ORBIT_RADII[orbit]            // 0, 82, 164, 334, 488, 657, 839, 250, 1076, 1320
angle  = 2π · orbitIndex / passivesPerOrbit[orbit]
x = group.x + radius · sin(angle)
y = group.y - radius · cos(angle)
```

The radii are not in the file. They were derived from the live tree, and the
formula reproduces every baked position in GGG's export.

**Edges.** An edge is listed on one end only, so build adjacency both ways. The
orbit word says how to draw it, the same way Path of Building's
`BuildConnector` does:

| Orbit word | Meaning | Count in 1.0.0.2 |
|---|---|---|
| `2147483647` | straight line | 232 |
| `0` | an arc along the shared ring when both ends sit in the same group on the same orbit, else a straight spoke | 4379 |
| `±N` | an arc of radius `ORBIT_RADII[N]` between any two nodes; the sign picks which side it bows to | 1997 |

## Nodes: `PassiveSkills`

The columns the tree needs, and what they mean:

| Column | Meaning |
|---|---|
| `Id` | internal string id, e.g. `AscendancyRanger3Notable8_Choice_`; GGG's export calls it `id`, PoB `stringId` |
| `PassiveSkillGraphId` | the node id, the join to the `.psg` |
| `Name` | display name, with GGG markup (see below) |
| `Icon_DDSFile` | the node's icon, a direct DDS path |
| `Stats`, `Stat1Value` ... `Stat7Value` | stat rows and their values, paired by slot; `Stat5Value` to `Stat7Value` sit further along the row than the first four |
| `IsNotable`, `IsKeystone`, `IsJewelSocket` | the node's kind |
| `IsAttribute` | a generic "+5 to any Attribute" node; the player picks Str, Dex or Int |
| `MasteryGroup` | the cluster's mastery group; on a mastery node itself it sets the background pattern |
| `Ascendancy` | owning ascendancy, absent on the main tree |
| `IsAscendancyStartingNode` | the root of an ascendancy disc |
| `Characters` | on a class-start node: the classes that start there (row indexes into `Characters`) |
| `IsMultipleChoice`, `IsMultipleChoiceOption` | the older pick-one-of-several shape, a parent node with linked option nodes |
| `VariantType` | 1.0's pick-one shape, see [Variant nodes](#variant-nodes-10) |
| `UnlockedBy`, `VisibleForAscendancy` | conditional nodes, see [Conditional nodes](#conditional-nodes) |
| `IsAnointmentOnly` | on a socket: a Sinister socket, granted by anointing rather than allocated |
| `IsFree` | costs no passive point |
| `HideConnection` | the game draws no line to the node (the Smith of Kitava notables, the Duelist's weapon masteries): GGG's export `hideConnection`; named upstream since dat-schema#273 |
| `GrantedSkill` | a `SkillGems` row; the name and the gem's key come from its `BaseItemType` |
| `GrantedItem` | a `BaseItemTypes` row; named upstream since dat-schema#273 (column 72) |
| `SkillPointsGranted`, `WeaponPointsGranted` | passive points granted, or turned into weapon-set points |
| `FlavourText` | flavour text, with CRLF line breaks |

**What counts as a released node.** The `.psg` and `PassiveSkills` both hold
content that never reaches the live tree. The rules that match GGG's own
export:

- its `Name` must not be empty, except on a mastery (1.0 ships one unnamed
  mastery, the bleeding pattern by "Rivers of Blood");
- its `Name` must not start with `[DNT`;
- its ascendancy, if any, must be named, not `[DNT`, and not `Disabled`. The
  `.psg` still places the discs of ten unreleased `[DNT-UNUSED]` ascendancies
  (Waterman, Trawler, Boatman, ...); GGG's export lists their 170 nodes, Path of
  Building does not;
- a node with `IsFree` and no icon is a quest reward ("Medved's Boon" and 18
  more): it goes in `questRewards`, see [Quest rewards](#quest-rewards).

**Names.** `Name` and stat text carry GGG markup: `[ref|display]` shows
`display`, `[ref]` shows `ref`, `<tag>{text}` shows `text`. An ascendancy start
node's `Name` is internal ("Necromancer" for the Lich); GGG's export keeps it,
Path of Building and this package show the ascendancy's name instead.
The extractor gives a name and stat lines as the text they show (`name`,
`stats`) and, when they carry a link, as written (`nameMarkup`, `statsMarkup`):
a tooltip underlines the word and opens its popup from `KeywordPopups`. GGG's
own export writes the links in `name` and `stats` themselves.

**Masteries.** A mastery node has a `MasteryGroup`, no stats, and is neither
notable nor keystone. Its pattern is
`PassiveSkillMasteryGroups[MasteryGroup].Art` → `PassiveSkillTreeMasteryArt.ActiveEffectImage`,
a UI sprite name. Nodes around it share its `MasteryGroup` and light the
pattern when allocated.

**Jewel sockets.** A plain socket has `IsJewelSocket` and is neither notable
nor keystone. With `IsAnointmentOnly` it is a Sinister socket: hidden, no
radius, referred to by its `Id`. On an ascendancy, `IsJewelSocket` marks a node
that *holds* a socket rather than one that is a socket. `PassiveJewelSlots.Slot`
lists the socket nodes.

### Jewel circles

A jewel with a radius draws a circle around its socket.

- **Sizes.** `PassiveJewelRadii` has eight, `VerySmall` to `Massive`: `Radius`
  for a full circle, `RingInnerRadius` and `RingOuterRadius` for a ring. In the
  tree's coordinates they are multiplied by `GameConstants` row
  `PassiveTreeJewelDistanceMultiplier` (`Value` / `Divisor`, 84 / 100): Small is
  1000 there and 840 on the tree. `ClientStrings` `JewelRadius<ID>` is the name an
  item shows ("Very Large").
- **A jewel's size** is the stat `local_jewel_effect_base_radius` of its mods,
  whose value is a `Radius`. `BaseItemTypes.Implicit_Mods` of the four Time-Lost
  bases has it (1000). A unique's mod has it too, but no table links a unique to
  its mods: its size comes from the mods of the item (tooltip-core's `jewelInfo`)
  or its "Radius:" line.
- **The upgrade prefixes do not add up.** `JewelRadiusMediumSize`,
  `JewelRadiusLargeSize` and `CraftedJewelRadiusExtraLargeSize` add 150, 300 and
  300 to the stat, so Very Large would be 1300, the same as Large. The game draws
  1500, the size the mod names (measured in the game, 2026-12-25).
- **Art.** `PassiveJewelRadiiArt` names the sprites of a set: `Circle1` and
  `Circle2` lie over each other, `Inverse1` and `Inverse2` are a ring's inner
  edge. `AlternateTreeArt.JewelRadiiArt` points at the sets of the timeless
  jewels' conquerors; every other jewel has `Default`. The remaining sets are
  microtransactions', and one no table points at (`DruidOracleAscendancy`).

### Conditional nodes

`UnlockedBy` lists `PassiveSkills` rows that must **all** be allocated before
the node shows up (the Oracle's "The Unseen Path", the Spirit Walker's "Sacred
Unity"). `VisibleForAscendancy` names the ascendancy that reveals it.

In 1.0 twelve Master at Arms nodes unlock on a *variant pick* instead of on a
node: their `UnlockedBy` points at the picks of "Lessons in War" (Redblade,
Mutewind, Brinerot), which are not nodes in the graph. Treat the pick of each
allocated variant node as allocated when you check these.

### Variant nodes (1.0)

1.0 turned fifteen ascendancy nodes into one node with a picked effect:
Infernal Covenant, Lessons in War, Bannerlord and more. 1.0.0.5 took one back:
Pathfinder's "Path Seeker" is a pick-one set again (`IsMultipleChoice`), its
two paths nodes of their own (`IsMultipleChoiceOption`), which leaves
fourteen. The picks are not in the `.psg`. The chain is:

```mermaid
flowchart LR
    node["PassiveSkills<br/>the variant node"]
    type["PassiveSkillVariantTypes"]
    link["PassiveSkillVariants<br/>one row per pick"]
    pick["PassiveSkills<br/>a pick: name, icon, stats"]

    node -- VariantType --> type
    link -- Type --> type
    link -- Variant --> pick
```

So a node's picks are the `PassiveSkillVariants` rows whose `Type` equals its
`VariantType`, in table order, which is the game's order. Each pick is a full
`PassiveSkills` row with its own name, icon and stats. Things to know:

- `VariantType` is column 65. dat-schema's `PassiveSkills` adds up to the
  table's 500-byte row on 1.0.0.5.2, and column 72 is `GrantedItem` (a
  `BaseItemTypes` row: Maligaro's Perfection), checked against the game.
- The 305 generic attribute nodes carry a `VariantType` too (`GenericAttribute`,
  with Strength, Dexterity and Intelligence as picks). They are not variant
  nodes in GGG's export; keep them as attribute nodes.
- The type `PathfinderAlternateAttribute` has three more picks for those same
  nodes: Damage, Defences and Cost Efficiency. No node names that type and the
  picks have no `UnlockedBy`. The one thing that tells who opens them is a stat,
  `display_travellers_wisdom_extra_attribute_options` on Traveller's Wisdom, so
  the extractor names that stat and what the picks' ids begin with
  (`pathfinder_alternate_generic_attribute`).
- The type's `Id` usually equals the node's `Id`, but not always (Lessons in
  War is `AscendancyDuelist1StyleSelection2`, its type
  `AscendancyDuelist1ReservationSelection`). Join on the key, not the name.
- An allocated variant node without a chosen pick takes the first one, as in
  Path of Building.
- Six of these were multiple-choice nodes in 0.5, and the ids of their old
  option nodes are the ids of today's picks, so old builds map one to one.
- Most of the table belongs to the Atlas and Brequel trees, which share the
  mechanism.

### Granted skills, items and points

Some nodes describe themselves through a grant rather than a stat line. The
wording below is what GGG's export and Path of Building show:

| Column | Line |
|---|---|
| `GrantedSkill` → `SkillGems.BaseItemType` → `BaseItemTypes.Name` | `Grants Skill: <name>`; `BaseItemTypes.Id` is the node's `grantedSkill` |
| `GrantedItem` → `BaseItemTypes.Name` | `Grants Item: <name>` (only "Maligaro's Perfection" in 1.0) |
| `SkillPointsGranted` | `Grants N Passive Skill Point(s)` |
| `WeaponPointsGranted` | `N Passive Skill Points become Weapon Set Skill Points` |

## Stat text: `.csd` files

`PassiveSkills.Stats` holds `Stats` rows, and `Stats.Id` is the stat id, e.g.
`armour_+%`. The English line comes from the stat description files, which are
UTF-16 text despite the extension:

- `passive_skill_stat_descriptions.csd` starts with
  `include "Data/StatDescriptions/stat_descriptions.csd"` and supersedes it: a
  stat described in both uses the passive wording.
- A description block lists one or more stat ids, then variants keyed by value
  ranges, each with a template like `{0}% increased Armour` and optional
  handlers (`per_minute_to_per_second`, `negate`, ...). Only the first,
  untagged language block is English.
- A node's lines come out in description-file order, not in the order of its
  `Stats` column, which is how the game and GGG's export list them.
- Templates write a line break as a literal `\n`.

The parser and renderer are `@poe2-toolkit/ggpk`'s `buildStatIndex` and
`renderBlock`.

## Classes and ascendancies

```mermaid
flowchart LR
    node["PassiveSkills"]
    chars["Characters"]
    asc["Ascendancy"]
    over["ClassPassiveSkillOverrides<br/>AscendancyPassiveSkillOverrides"]

    node -- "Characters<br/>(class start)" --> chars
    node -- Ascendancy --> asc
    asc -- Character --> chars
    asc -- "BaseAscendancy<br/>(replaces)" --> asc
    over -- "SkillToOverride,<br/>Override" --> node
```

`Characters` has 12 rows: the 10 PoE2 classes and 2 PoE1 placeholders
(Marauder, Templar) whose ascendancies are all `[DNT-UNUSED]`. Keep a class only
if it has a released ascendancy; before 1.0, Duelist and Shadow were
placeholders too. Base attributes are
`BaseStrength`, `BaseDexterity`, `BaseIntelligence`.

`IntegerId` is the game's number of the class (Witch 1, Warrior 6, Druid 11),
which Path of Building uses too. The output keeps it as `integerId`: a class's
index in the output's `classes` is another number, as the placeholders are left out.

A class's start node is the node whose `PassiveSkills.Characters` lists the
class. Several classes share a start (Ranger and Huntress, for one), which is
why the `.psg` has six roots for ten classes.

`Ascendancy.Character` is the class. `Disabled` and a `[DNT` name mark
unreleased ones. `BaseAscendancy` marks one that replaces another on the same
disc: Abyssal Lich plays on the Lich's nodes, and
`AscendancyPassiveSkillOverrides` swaps a few of them for its own.

`ClassPassiveSkillOverrides` does the same per class on the main tree: the base
node (`SkillToOverride`) keeps its position and links but shows the override
node's (`Override`) name, icon and stats. Both columns are `PassiveSkills`
rows. Override nodes are not in the `.psg`. Rows whose base node is gone from
the tree still exist; skip them.

## The passive-point budget

- Level points: the highest `ExperienceLevels.Level` minus one (99 at level
  100).
- Weapon-set points: the sum of `QuestStaticRewards.WeaponPassives` (column 1,
  named upstream since dat-schema#273) over campaign rewards. Optional content (fishing, logbook
  runes) also grants some; Path of Building leaves those out by their
  `QuestFlags.Id`, and so does this package. That gives 24 in 1.0.
- Main-tree points: level points plus weapon-set points, since weapon-set
  points can be spent on the shared tree too.

## Quest rewards

`PassiveSkillQuestStaticRewards` has one row per passive a quest grants, 34 in
1.0.0.5.3:

| Column | Meaning |
|---|---|
| `PassiveSkill1` | the passive, a `PassiveSkills` row |
| `PassiveSkill2` | on a choice, the reward it belongs to (Venom Draught of Stone: Venom Draught); null on a reward itself |
| `UnlockText` (2) | where it unlocks: "Unlocked in Act 1" |
| `Description` (4) | how to get it: "Find Beira in Clearfell" |
| `Icon` (6) | its icon, a UI sprite name: `Art/2DArt/UIImages/InGame/PassiveTree/BonusIcons/A1WolfHead` |
| `QuestFlag1`, `QuestFlag2` | `QuestFlags` rows, such as `Act1BossCompleteOrInAct2Town` and `Visited-G_Endgame_Town`; not read |
| index 5, a bool | not known, not read: false on the rewards with choices and on the choices of Clan Relics and Goddess of Justice, true on the rest |

dat-schema leaves column 5 unnamed and calls column 6 `QuestIcon`, which `@poe2-toolkit/ggpk`
reads as `Icon` too.

Their `PassiveSkills.Id` starts with `QuestFlagRewardPassive`. They are the free
rows without an icon in that table (`IsFree`, no `Icon_DDSFile`), which is how the
tree's nodes leave them out, as GGG's own export does. A reward with choices has no
stats and a `VariantType`, whose picks are the same choices in the same order: the
numbers of the game's tooltip.

The `.psg` places every reward, each in a group of its own on orbit 0, without
connections, on a circle of about 1610 to 1635 units around the origin. It does not
place a choice, which takes the place of its reward.

What they are drawn with, checked against screenshots of the game on 1.0.1.2.2:

| What | Where it comes from |
|---|---|
| the icon | `PassiveSkillQuestStaticRewards.Icon`, 160x160 |
| the grey icon | the same name with `Unallocated` after it, in no table; `Unknown`, the icon of the three Boons, and the icons of single choices have none. Not seen in the game |
| the number of a pick | `Art/2DArt/UIImages/Common/GoldenNumber<n>`, in no table, 100x100. The game draws it over a pick whose icon is its reward's |
| the frame, under the icon | `PassiveSkillTreeNodeFrameArt` rows `Bonus` and `BonusMultiChoice`, 180x180, which no table points to. `Active` is the frame of a taken one and `Bonus`'s `Normal` that of one not taken, both seen in the game; `BonusMultiChoice` for a reward with choices is a reading of its name |

`BonusLocked` is in the same table; where the game draws it is not known.

Path of Building exports the ones a character has among its nodes, by
`PassiveSkillGraphId`.

## The Atlas tree

The Atlas has a passive tree of its own ("Atlas Skills"). Checked on patch 1.0.1.2.3 against the game's screens of
all its trees with nothing allocated, and on pictures of a player's general tree and of the first node of Breach.

- **Graph.** `PassiveSkillTrees`, row `Atlas`, names it in `PassiveSkillGraph`, without the `.psg` and not in lower
  case: `metadata/atlasskillgraphs/atlasskillgraph.psg`. It has the layout of the character's. Its nodes are rows of
  `PassiveSkills`, joined the same way.
- **Seven trees in one graph.** `PassiveSkills.AtlasSubTree` is a row of `AtlasPassiveSkillSubTrees` (Breach,
  Expedition, Delirium, Ritual, Abyss, Incursion), null on the general tree. The game's panel lists the general tree
  and then the rows in their order. No edge leads from one tree to another.
- **Roots** have `IsRootOfAtlasTree`, one per tree, and no name.
- **Points.** The most points of a tree is the count of its nodes less the root and those with `IsFree`. No table has
  the number; the count gives the game's for all seven.
- **Choices.** `VariantType` and `PassiveSkillVariants`, as on [variant nodes](#variant-nodes-10). Every node with
  `IsKeystone` has one, and nothing else.
- **Text.** Four files, each `include`s the one before it: `stat_descriptions.csd`, `map_stat_descriptions.csd`,
  `atlas_stat_descriptions.csd` and, for the options alone, `atlas_variant_stat_descriptions.csd`. The last has shorter
  lines ("Strength") and hides some stats with `no_description`. The base file is needed too: `Sprawling Rupture` has
  its only line there.
- **`Requirement`** is a row of `ClientStrings`: "Requires defeating Atziri in the Temple". The tooltip does not show it,
  with Alt or without: checked on `Bloodrite Vestments` with a character that has not defeated Atziri. Whether the game
  refuses the node then is not known.
- **`AtlasPassiveSkillSubTrees`** names the art of a mechanic's tree: `UI_Image` its root, `UI_Background` the picture
  behind it, centred at the root plus `IllustrationX` and `IllustrationY`. `CounterX` and `CounterY` place the points
  counter the same way. The counter's first number is the points the player has earned, spent or not. The picture is drawn at 4.5 units to a pixel, which no column says.
- **The general tree's art.** Its root is the row `AtlasStart` of `PassiveSkillTreeNodeFrameArt`. No table names its
  background, `AtlasMainTreeBG2`. Measured on two of the game's screens: drawn at 1.575 units to a pixel, its centre 2364
  units above the root, the counter 230 below. The same way of measuring gives the counters of Breach, Expedition and
  Abyss within 3 units of their columns.
- **Frames** are the row `Atlas` of `PassiveSkillTreeUIArt`. Frames, roots and the counter are drawn at one unit to a pixel.
- **Lines.** `PassiveSkillTreeUIArt.Connection` is a row of `PassiveSkillTreeConnectionArt`: a picture per state (`Normal`,
  `Active`), 1436 pixels square, each with a straight line and a quarter of a circle for each of the orbits 1 to 9, a unit to
  a pixel, their centre in the bottom right corner. The character's row has pictures of the same layout in other
  colours. A lit line is `Active` with a moving shine over it, where the green of `Mask` is (`PShad_Shine` in
  `shaders/passiveskillscreeneffects.hlsl`, added in linear light). The shader takes the shine's colour
  and strength (`low_shine_colour`, `full_shine_colour`, `shine_intensity`) from the client, and no value of them was found:
  not in the tables of the tree's art, nor in the shaders and the texts of `metadata/ui`. `uisettings.xml` has shine
  colours for the Chayula tree alone. So its mean was measured along a lit line of the Breach tree, on a screenshot.
- **A picked option.** An allocated node with a choice has the icon of its option and the option's number over it,
  `GoldenNumber1` and on, at a unit to a pixel. Measured on pictures of a player's tree.
- **The rest of the screen** has names no table holds: the counter `AtlasPassivePointBackground`, the strip
  `AtlasNodeRestrictionsBg`, the stone `AtlasBGTile`, and the panel's `AtlasButtonMain`, `MapButtonBreach` and so on, where
  Abyss alone is not `MapButton<id>` but `MapButtonAbyssHub`.
- **Area level.** "Applies to Level 75+ Areas" under a name is an `i32` of `PassiveSkills` between `VariantType` and
  `QuestFlag` (0, 70 or 75), which dat-schema has without a name, so the extractor does not read it yet.

## Anointments

`BlightCraftingResults.PassiveSkill` names the notable a result grants;
`BlightCraftingRecipes` ties a result to its `BlightCraftingItems`, whose
`NameShort` is the emotion's short name. The recipe is that list in order. A passive
with one can be instilled on an amulet: 963 on 1.0.1.2.2, two of them no notable
(Zarokh's Gift, a jewel socket, and Shapeshifted Damage). That a recipe means so is
read from the data; all 87 notables on the amulets of 81 players' builds have one.

## Art

| What | Where it comes from |
|---|---|
| node icons | `PassiveSkills.Icon_DDSFile`, a direct DDS path |
| node frames | `PassiveSkillTreeUIArt` row `Character` (main tree) or `Ascendancy` (discs) → its `PassiveFrame`, `NotableFrame`, `KeystoneFrame`, `JewelFrame`, `AscendancyStart` → `PassiveSkillTreeNodeFrameArt` row → `Normal`, `CanAllocate`, `Active` sprite names |
| mastery patterns | `PassiveSkillTreeMasteryArt.ActiveEffectImage`, a sprite name |
| jewel circles | `PassiveJewelRadiiArt.Circle1`, `Circle2`, `Inverse1`, `Inverse2`, sprite names |
| quest rewards | see [Quest rewards](#quest-rewards) |
| class portraits | `Characters.PassiveTreeImage`, a DDS path |
| ascendancy portraits | `Ascendancy.PassiveTreeImage`, a DDS path |
| hub rings | under `Art/2DArt/UIImages/InGame/PassiveTree/`, the static frame uses `PassiveTreeMainCircleBonuses` and falls back to `PassiveTreeMainCircle` if that sprite is absent. The gold highlight uses `PassiveTreeMainCircleActive2`. |

```mermaid
flowchart LR
    ui["PassiveSkillTreeUIArt<br/>row Character or Ascendancy"]
    frame["PassiveSkillTreeNodeFrameArt<br/>Normal, CanAllocate, Active"]
    index["art/uiimages1.txt"]
    dds["DDS file + rectangle"]

    ui -- "PassiveFrame, NotableFrame, ..." --> frame
    frame -- "sprite name" --> index
    index --> dds
```

A **DDS path** is a file you read straight from the bundles. A **sprite name**
is a logical name resolved through `art/uiimages1.txt` to a DDS file and a
rectangle inside it; the format, the 4K variants and the DDS formats are in
[the ggpk package's DATA.md](../poe2-ggpk/DATA.md#images).

## Pitfalls

- **Columns named late.** Three columns the tree needs had no name in
  dat-schema until dat-schema#273 (2026-12-17): `PassiveSkills` column 50
  (`HideConnection`, a bool), `PassiveSkills` column 72 (`GrantedItem`, a key
  into `BaseItemTypes`) and `QuestStaticRewards` column 1 (`WeaponPassives`,
  an i32). `@poe2-toolkit/ggpk` 2.0 decodes an extract whose kept schema is
  older with the latest build in its place. Indexes move between patches: 1.0 removed `PassiveSkills.ReminderStrings`, which shifted
  it from 51 to 50. The toolkit first named it `ApplyToArmour`, from a
  comment in dat-schema; it is set on the same 19 nodes as GGG's
  `hideConnection`, seven of them weapon masteries with no armour in them.
- **Renamed columns and rows that grew.** See
  [Tables](../poe2-ggpk/DATA.md#tables) in the shared basics.
- **GGG's export is not always current.** The "1.0.0 preview" export predates
  the live 1.0.0.1 data: it has an older balance value (Owl Feathers), a typo
  the live stat files fixed, and lacks one Blood Mage node (13254) the live
  graph links in. Treat the game files as the source of truth and the export
  as a cross-check.
- **Ids versus indexes.** `PassiveSkillGraphId` is the node id everywhere
  outside the tables. Inside them, every foreign key is a row index; a row's
  index changes whenever rows are inserted before it.

## How this was verified

- Every node, edge, flag and stat line compared with GGG's export for 1.0;
  the remaining differences are the ones named above.
- Allocation scenarios replayed in Path of Building's own code (headless, on
  its 1.0 tree) and compared node for node, see `@poe2-toolkit/tree-core`'s
  `test/pob-parity.test.ts`.
- The unnamed `VariantType` and `GrantedItem` columns located by scanning
  `PassiveSkills` rows for keys that match known pairs, then confirmed against
  GGG's export.
