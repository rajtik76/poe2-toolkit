# Item mods: where the data lives

This is a map of the Path of Exile 2 game data behind item mods (affixes,
implicits, uniques' fixed rolls, map and monster mods): which tables hold it,
what the columns mean, how they join, and the traps along the way. It describes
the game's side of the contract; the [README](README.md) describes what this
package builds from it.

Checked against patch **1.0.0.2** (2026-12-11). Row counts below are from the
decoded tables of that patch and will drift.

Three things are not repeated here because they are documented elsewhere:

- the container: how the patch CDN, bundles and the bundle index work, see the
  [Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
  page of the ggpk.discussion wiki;
- the column layout of every table, see
  [dat-schema](https://github.com/poe-tool-dev/dat-schema). This document says
  what the columns *mean* and how the tables connect, which dat-schema does not;
- file paths and the `.csd` stat description format (how a stat id plus a value
  becomes a line of text), see [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).

## At a glance

```mermaid
flowchart LR
    mods["<b>Mods</b><br/>one row per mod"]
    stats["<b>Stats</b><br/>stat ids behind Stat1..Stat6"]
    text["<b>stat_descriptions.csd</b><br/>stat id + value to a line"]
    group["<b>ModType, ModFamily</b><br/>ladder group, exclusion group"]
    tags["<b>Tags</b><br/>spawn weight vocabulary, shown tag names"]
    essence["<b>EssenceMods</b><br/>what an essence gives"]
    category["<b>EssenceTargetItemCategories</b><br/>the item classes it targets"]
    emotion["<b>LiquidEmotionOutcomes</b><br/>what a Liquid Emotion gives"]
    classes["<b>ItemClasses</b><br/>item class ids"]
    granted["<b>ModGrantedSkills</b><br/>the skill a mod grants"]
    bones["<b>AbyssBenchTicketTypes</b><br/>the Abyssal bones"]
    gems["<b>SkillGems</b> to <b>ActiveSkills</b><br/>the skill's gem, name, icon"]
    names["<b>UniqueMagesLegacy</b> and others<br/>the names values stand for"]

    mods -- "Stat1..Stat6" --> stats
    stats --> text
    mods -- "ModType, Families" --> group
    mods -- "SpawnWeight_Tags, ImplicitTags" --> tags
    essence -- "Mod, OutcomeMods" --> mods
    essence -- "TargetItemCategory" --> category
    category -- "ItemClasses" --> classes
    emotion -- "RubyPrefix..DiamondSuffix" --> mods
    bones -- "UsableOnItemClasses" --> classes
    bones -- "Tag" --> tags
    granted -- "Mod" --> mods
    granted -- "Skill" --> gems
    text -- "lookup handlers" --> names
```

Everything a mod is lives in one table, `Mods`. The other tables only name what
its row indexes point at, except `EssenceMods`, which points at the mods an
essence gives, `LiquidEmotionOutcomes`, which points at the mods a Liquid Emotion
gives, `ModGrantedSkills`, which points at the mods that grant a
skill, and `AbyssBenchTicketTypes`, which points at no mod: its tag and item
classes say what a bone does. Foreign keys between tables are row indexes, not ids:
`Mods.ModType = 268` means row 268 of `ModType`, and `_index` in the decoded
JSON is that row number.

## Sources

| Source | Kind | Used for |
|---|---|---|
| `Mods` | table | every mod: level, domain, kind, stats and roll ranges, spawn weights |
| `Stats` | table | stat ids behind `Mods.Stat1` ... `Stat6`, and whether the game scales a stat's value (`IsScalable`) |
| `ModEffectStats` | table (1.0.1.2.2) | the stats that raise an item's other mods, and which (`ModRoll.raises`) |
| `ModType` | table | the ladder group of a mod (`Mod.group`) |
| `ModFamily` | table | mutual exclusion groups (`Mod.families`) |
| `Tags` | table | tag ids that gate spawn weights, and the names the game shows for a mod's tags |
| `EssenceMods` | table (1.0.0.5.3) | the mods an essence gives, by target category (`Mod.essenceItemClasses`) |
| `EssenceTargetItemCategories` | table | the item classes of each target category |
| `LiquidEmotionOutcomes` | table (1.0.1.2.2) | the mods a Liquid Emotion gives, by jewel (`Mod.liquidEmotionBases`) |
| `AbyssBenchTicketTypes` | table (1.0.0.5.3) | the Abyssal bones (`bones`) |
| `ItemClasses` | table | item class ids (`ItemClasses.Id`) |
| `ModGrantedSkills` | table (1.0.0.5.3) | the skill gem a mod grants (`Mod.grantedSkills`) |
| `SkillGems`, `GemEffects`, `GrantedEffects`, `ActiveSkills`, `ItemExperiencePerLevel`, `BaseItemTypes` | tables | the granted skill's gem key, name, icon and levels, read by ggpk's `gemSkills` |
| `UniqueMagesLegacy`, `PassiveKeystoneList`, `Affinities`, `AffinityTiers`, `SkillGemsForUniqueStat` | tables (1.0.1.2.3) | the names some values stand for (`descriptions.names`) |
| `data/statdescriptions/stat_descriptions.csd` | text | stat id + value to an English line |

Tables are `Data/Balance/<Name>.datc64`. Only the base stat description file is
used. The `passive_skill_stat_descriptions.csd` that the passive tree prefers is
not read here.

## Mods

One row per mod. Columns the extractor reads (the package exports the list as
`GGPK_COLUMNS`):

| Column | Meaning |
|---|---|
| `Id` | the internal mod id, unique across the table (`LocalIncreasedPhysicalDamagePercent8`). This is the key of the output |
| `HASH32` | the game's number of the mod, as unique as the id and the same from patch to patch, where the row index moves. Given as `hash`, for information: the id is the identifier |
| `Name` | the affix name shown on the item ("Merciless"). Empty for 11 567 of the rows: implicits, uniques' fixed rolls, and most map, monster and other generated mods. 5 352 of the 5 894 prefixes and suffixes have one |
| `Level` | the mod's level. Within one ladder a higher tier has a higher level (`...Percent8` is 82, `...Percent1` is 1). Tiers are derived from it, see below |
| `SpawnLevel_Override` | the lowest item level the mod goes on an item at, in place of `Level`; 0 for none (`Mod.spawnLevel`). See [Spawn level](#spawn-level) |
| `Domain` | what the mod is for (equipment, flask, monster, ...), a 1-based enum index. See [Domain and GenerationType](#domain-and-generationtype) |
| `GenerationType` | what kind of mod it is (prefix, suffix, ...), a 1-based enum index. Same section |
| `ModType` | row of `ModType`; the mod's ladder group, see [Groups, families and tiers](#groups-families-and-tiers) |
| `Families` | list of `ModFamily` rows; the exclusion groups. Nearly every mod has one; some have none, a few two or three |
| `Stat1` ... `Stat6` | `Stats` row or null: up to six stats the mod grants |
| `Stat1Value` ... `Stat6Value` | `[min, max]` roll for the stat in the same slot |
| `SpawnWeight_Tags`, `SpawnWeight_Values` | parallel lists: tag row and weight, see [Spawn weights](#spawn-weights) |
| `ImplicitTags` | list of `Tags` rows: the mod's own tags, see [A mod's tags](#a-mods-tags) |
| `RadiusJewelType` | which passives in a jewel's radius get the stats: 1 the small ones (102 mods of 1.0.1.2.2), 2 the notable ones (124), 3 none. The sentences are `ClientStrings` `ModStatJewelAddToSmall` and `ModStatJewelAddToNotable` |
| `CraftingItemClassRestrictions` | not read; empty in every row |

### Stats and roll ranges

`StatN` and `StatNValue` are paired by slot. The number of used slots per mod in
1.0.0.2:

| Used slots | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| Mods | 501 | 13 500 | 2 267 | 809 | 850 | 297 | 473 |

Details that matter:

- A slot is used when `StatN` is not null. The value column is a two-element
  array even for unused slots, where it holds `[0, 0]`.
- A fixed value is a range with `min == max` (`[10, 10]`). A stat with `[0, 0]`
  is legal: 1 787 used slots have it.
- Values sit in the slot of their stat, but a few rows carry a value without a
  stat: 104 slots have a null `StatN` and a non-zero `StatNValue`. The extractor
  skips them. `UniqueFragileRegrowth1` is one (slot 3 holds `[1, 1]`).
- Several slots usually form one line of text. `LocalBaseArmourAndEvasionRating1`
  has `local_base_physical_damage_reduction_rating` `[9, 16]` and
  `local_base_evasion_rating` `[6, 10]`, and its in-game line is built from both.
  That is why a mod's rolls are rendered as one block, not stat by stat.
- Stat ids are `Stats.Id` (`local_physical_damage_+%`). Turning an id and a value
  into text is the `.csd` renderer's job, see
  [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).

**Shown numbers.** A line shows a stat's value through its handlers
(`per_minute_to_per_second`, `divide_by_one_hundred`, `negate`), so the
numbers in a line are not the raw values. `LifeRegeneration2` holds
`[126, 180]` per minute and reads "(2.1-3) Life Regeneration per second". The
extractor reads each end as the line shows it (`shownRange` of
`@poe2-toolkit/ggpk`) into `displayMin` and `displayMax`. On 1.0.0.5.3,
1 297 of 28 185 rolls show other numbers than their raw ones, and 13 510 show
none at all (a stat with no line, a flag the line words without a number);
every ranged roll of an item affix reads as its line's `(low-high)`. `ModRoll.unit` has the
handlers as one division (`shownUnits`), and gives the same two ends out of the raw ones. Where a
range's ends are worded apart (-30 to 30: "reduced" at one end, "increased"
at the other, 49 rolls of uniques), the text keeps the high end's line, and
both ends are read through it: -30 to 30, the sign kept.

**Ranged text.** The description files render one number, not a range. The
extractor renders the block twice, once with every `min` and once with every
`max`, and merges the two lines: a number that differs becomes `(min-max)`. Two
details come from how the files are written:

- Variants are keyed by value ranges, and a zero end has no variant of its own
  (`1|#` and `#|-1` leave 0 out). A range `[0, 2]` would pick a different
  template at its zero end, so a zero end borrows the other end for selecting
  the variant only. `(0-2)` then reads as `+(0-2) Charm Slots`.
- A value-dependent variant can change the wording across a range ("reduced" at
  one end, "increased" at the other). If the two lines do not share a template,
  the max line is kept whole.

## Essences

An essence puts its mod on an item by item class, not by spawn tag, so the
mods only an essence gives have no positive spawn weight anywhere. The gate is
`EssenceMods`, one row per essence and target category:

| Column | Meaning |
|---|---|
| `Essence` | the essence (`Essences` row); not read |
| `TargetItemCategory` | `EssenceTargetItemCategories` row: the item classes this row is for |
| `Mod` | `Mods` row the essence puts on the item, or null |
| `OutcomeMods` | `Mods` rows the essence puts one of on the item (a tier of each defence, each attribute) |
| `DisplayMod` | `Mods` row the essence's own tooltip shows for the outcomes (`EssenceDisplayAttributes1`); never on an item, not read |

`EssenceTargetItemCategories.ItemClasses` lists `ItemClasses` rows, named by
their `Id` (`Gloves`, `Body Armour`, `One Hand Sword`). The extractor gives
every mod a row names in `Mod` or `OutcomeMods` the classes of that row's
category, each class once, as `essenceItemClasses`. Some rows have a
`DisplayMod` and no `Mod`. Of the mods that get classes some have no positive spawn
weight (only an essence gives them,
`EssenceLocalRuneAndSoulCoreEffect1` on `Gloves` and `Boots`). The others
also roll naturally: an essence's outcome tiers (`Strength2`).

## Liquid Emotions

A Liquid Emotion "Removes a random modifier and Augments a Rare Basic Jewel with a
new guaranteed Crafted modifier" (`CurrencyItems.Description`), an Ancient one a
Time-Lost jewel. `LiquidEmotionOutcomes` has a row for each, with the prefix or the
suffix it puts on each jewel:

| Column | Meaning |
|---|---|
| `BaseItemType` | the emotion; not read |
| `RubyPrefix`, `RubySuffix`, ... `DiamondSuffix` | `Mods` row it puts on that jewel, or null |
| `RadiusJewel` | 1 for an Ancient one: the jewels are the Time-Lost ones |

The jewels are the columns' names, so no key links them to `BaseItemTypes`; the names
are those of its rows (a test holds them to it). Most of the mods roll naturally too;
the `CraftedJewel*` ones and the three `JewelRadiusInc...To...` weigh 0 everywhere.

## Bloodforged mods

Domain 30 holds the mods "of Blood", ids `Conquerors*`: suffixes of level 65, each with
spawn weights of 1 on the tags it goes on and 0 on `default` (a few have 0 on all: no item
takes those). Four `ImplicitTags` name whose they are (`conquerors_karui_mod`, `_ezomyte_`,
`_maraketh_`, `_vampire_`). No table links them to what puts them on; the texts do:

- `CurrencyItems`: a Bloodvial "Applies a Bloodmark in place of a suffix modifier of your
  choice", Komaki's on a weapon, Eldra's on armour, Rithva's on an amulet or a ring,
  Sevira's on an amulet or a belt: the items the four tags' mods weigh on;
- `KeywordPopups` `Bloodmark`: it behaves as a Forgemark "but transform into exclusive
  Bloodforged Modifiers when the item is Reforged. An item may only have a single Bloodmark";
- `KeywordPopups` `Forgemark`: it transforms into a Fractured Modifier; an item that has one
  already takes no Forgemark, but any number of them before it is reforged.

Checked on 298 builds of players (Path of Building's export, 1.0 to 1.0.1): 103 items have
such a mod marked fractured. Each has one, each on a base its spawn weights let it on, all
rare, of item level 78 and above.

## Spawn level

`Mods.SpawnLevel_Override` is above 0 on 303 rows of 1.0.0.5.3, and there it, not
`Level`, is what the item level is held to:

| Mods | `Level` | `SpawnLevel_Override` |
|---|---|---|
| 206 desecrated affixes (domain 28, `AbyssMod*`) | 65 | 1 |
| 8 armour suffixes (`EvasionGrantsDeflection1`, `2`, `ArmourAppliesToElementalDamage1`, `2`, `EnergyShieldRechargeRate1`, `2`, `FasterStartOfEnergyShieldRecharge1`, `2`) | 1, 16 | 30 |
| 89 affixes of domain 40 (`AssassinCoin*`) | 1 | 65 to 79 |

Checked in the game both ways (1.0.0.5.3): a Morning Star of item level 47 has
`AbyssMod1HMaceAmanamuPrefixDamageAgainstFullyArmourBrokenEnemies`, and trade has
no body armour of item level 29 or less with a deflection affix. Path of Building
does not read the column.

## The bones

`AbyssBenchTicketTypes`, one row per Abyssal bone:

| Column | Meaning |
|---|---|
| `BaseItemType` | the bone (`BaseItemTypes` row) |
| `UsableOnItemClasses` | `ItemClasses` rows it desecrates |
| `MaximumItemLevel` | the highest item level: 64 on the Gnawed bones, 0 for none |
| `MinimumModLevel` | the lowest mod level: 40 on the Ancient bones, 0 for none |
| `Tag` | `Tags` row the item is read with: `breach_desecration` on the Altered Collarbone, null on the others |

The 36 desecrated `GenesisTree*` affixes weigh above 0 on `breach_desecration`
only, so the Altered Collarbone alone gives them. Their first entries keep each to
an amulet, a ring or a belt (`ring` 0, `belt` 0, `breach_desecration` 1).

Each has a twin, `GenesisTree*Crafted`, in the `Item` domain: the affix an item
grown on the Genesis Tree comes with. All of its spawn weights are 0, and no
table links it to an item; beside `default` it names one tag, `ring`, `amulet` or
`belt`, the one its desecrated twin does not rule out. Those are the items the
tree grows (`BrequelFruitRewardTypes.Description`: "Can grow into a Belt on the
Genesis Tree").

## Granted skills

`ModGrantedSkills` links a mod to the skill gem it grants, one row each:

| Column | Meaning |
|---|---|
| `Mod` | `Mods` row that grants the skill |
| `Skill` | `SkillGems` row of the skill |

A `SkillGems` row is named as an item's "Grants Skill" line names it, the same
join item-extractor reads a base's skills through (ggpk's `gemSkills`):
`BaseItemType` to `BaseItemTypes.Id`, gem-extractor's
key; the first of `GemEffects` to its `GrantedEffect`, to
`GrantedEffects.ActiveSkill`, to `ActiveSkills.DisplayedName` (the name, which
is not always the gem's: `Metadata/Items/Gem/SkillGemCrossbowRequiem` is the gem "Requiem" and the
skill "Compose Requiem") and `Icon_DDSFile`; the gem's levels are the
`ItemCurrentLevel` of the `ItemExperiencePerLevel` rows of its `ItemExperienceType`.

Each row is a mod of its own: unique mods of the `Item` domain, a few desecrated
prefixes, `Sentinel` suffixes. Most unique ones
write no line: their only stat is `dummy_stat_display_nothing`, or they have
none (`UniqueGrantsHeraldOfAsh1`, `UniqueGrantsCastOnBlock1`), so the "Grants
Skill" line is all the game shows of them. A few have a line of their own
beside it (`UniqueMoltenShowerSkill1`: "Hits with this Weapon have 5% chance to
Trigger Molten Shower per 25 Strength").

Not every skill a unique grants is here: Grasp of Undeath's Mana Drain and
Shattered Moon's Arohongui's Bloodmoon are linked to no mod in any table, so an
app's definition names them (item-core's `UniqueModLine.skill`).

## Domain and GenerationType

Both are enum columns. `dat-schema` names the values; the decoded JSON stores
the 1-based position in that list. So `Domain` 1 is the first name, `Item`.

What the data supports in 1.0.0.2:

| `Domain` | Seen in the data |
|---|---|
| 1 | equipment: `Strength1`, `LocalIncreasedPhysicalDamagePercent8`, uniques' rolls, implicits |
| 2 | flasks and charms: `FlaskChargesAddedIncreasePercent1`, `CharmGuardWhileActive4` |
| 3 | monsters: `MonsterVaalFlameBlastDaemon` |
| 4 | chests: `LabyrinthChestTier0` |
| 5 | areas and strongboxes: `StrongboxChestIncreasedRarityImplicit1` |

| `GenerationType` | Seen in the data |
|---|---|
| 1 | prefixes (`IncreasedLife1`, "Hale") |
| 2 | suffixes (`Strength1`, "of the Brute") |
| 3 | everything else that is not a rollable affix, see the pitfall below |
| 5 | corruption mods (`CorruptionIntelligence1`) |

The item-affix pool is `Domain` 1 with `GenerationType` 1 or 2, some 2 700
rows. The other domains (up to 40) and generation types are mostly map, monster,
league and leftover content. Domain 1 also holds over 6 000 rows of type 3 and the
corruption mods of type 5.

The extractor maps these through two name tables copied from dat-schema
(`MOD_DOMAINS` of `@poe2-toolkit/ggpk`, `MOD_GENERATION_TYPES` in
`src/buildMods.ts`), which a test holds to the schema. A number with no
name (a gap in the list, or past its end) is output as the digit string
(`"6"`, `"40"`).

**Most names are PoE1's.** dat-schema keeps one list for both games, and PoE2's
rows do not follow it. Join and compare by the number (`domainId`). On 1.0.0.5.3:

| `Domain` | Name | PoE2's rows | Fits |
|---|---|---|---|
| 1 to 5 | `Item`, `Flask`, `Monster`, `Chest`, `Area` | as named | yes |
| 6 | none | waystones, `Map*` | |
| 8 | none | relics, `Sanctum*` | |
| 11 | `Atlas` | jewels, `AccuracyAndCritsJewel` | no |
| 21 | `Affliction Jewel` | `SynthesisMap*` | no |
| 24 | `Heist Trinket` | Heist equipment, `HeistAgilityExperienceGain1_` | no |
| 25 | `Watchstone` | `HeistTrinket*` | no |
| 28 | `Unveiled` | the desecrated mods, `AbyssMod*` | in part: revealed at the Well of Souls |
| 30 | `Sentinel` | the Bloodforged mods, `Conquerors*` | no |
| 31 | `Memory Line` | `ExpeditionRelic*` | no |
| 34 | `Tincture` | `MemoryLine*` | no |
| 36 | `Necropolis Monster` | tablets, `Tower*` | no |
| 37 | `Idol` | `Ultimatum*` | no |
| 38 | `Graft` | `VaultKeyReliquarySet*` | no |

The schema has since named 39 to 44 and the generation types 33 and 37. They are
PoE1's names too, so they stay numbers here: 39 (`DEEPWATER_CHART`) holds the
Incursion arms and legs, 40 (`DEEPWATER_BORDER`) `Assassin*`, 41 (`MERCENARY`) is
the domain of bases no mod rolls on, and generation type 33
(`AZMERI_EMPOWERED_MONSTER`) holds `InstilledMapDelirium*`.

## Groups, families and tiers

Two different groupings, both on `Mods`:

| Column | Table | Meaning |
|---|---|---|
| `ModType` | `ModType` (`Name`) | the ladder: all tiers of one modifier. Always set in 1.0.0.2, 7 244 distinct values used |
| `Families` | `ModFamily` (`Id`) | exclusion: two mods that share a family cannot both roll on one item. 3 739 distinct values used |

They often carry the same name: in 8 575 of the 18 697 mods the ladder's name
is also one of the mod's family ids (`LocalPhysicalDamagePercent` is both). They
do not have to: `LocalBaseArmourAndEvasionRating1` is in the ladder
`LocalBaseArmourAndEvasionRating` and the family `BaseLocalDefences`, so every
base-defence mod excludes the others.

A worked example, following one real mod through the tables:

```mermaid
flowchart LR
    mod["Mods<br/>LocalIncreasedPhysicalDamagePercent8"]
    type["ModType 268<br/>LocalPhysicalDamagePercent"]
    fam["ModFamily 96<br/>LocalPhysicalDamagePercent"]
    stat["Stats 27<br/>local_physical_damage_+%"]

    mod -- ModType --> type
    mod -- Families --> fam
    mod -- Stat1 --> stat
```

The row has `Level` 82, `Domain` 1, `GenerationType` 1, `Stat1Value` `[170, 179]`.

**Tiers are not a column.** The game has no tier field; the extractor ranks
mods. Within one `(ModType, Domain, GenerationType)` it sorts by `Level`
ascending (ties by `Id`) and numbers from 1. `ModType` row 268 holds 54 mods:
8 item prefixes (levels 1, 8, 16, 33, 46, 60, 75, 82, so `...Percent8` is tier
8), 45 type-3 rows (the fixed rolls of uniques) and 1 corruption row. Ranking
the whole group would count those too, which is why the domain and type are part
of the key. In 1.0.0.2 there are 8 722 such groups, the largest with 93 mods,
and 2 106 of them contain mods of equal level.

**The game counts the other way, and per item.** Its advanced tooltip (Alt)
shows T1 for the best: the place by `Level`, highest first, among the mods of
the same `(ModType, Domain, GenerationType)` whose spawn weights let them roll
on that item (`gameTier`). "+11(10-14) to maximum Mana" (`IncreasedMana1`) is
T11 on a wand, where eleven mana prefixes roll, though it is `tier` 1. The
item's own domain is not asked: a desecrated mod (domain 28, `Unveiled`) sits
on an `Item` item and is T1 of its own one-rung ladder, as the game shows
"Desecrated Suffix Modifier (Tier: 1)". Checked against the game's Ctrl+Alt+C
text of a wand, a body armour, two rings, a belt and a helmet.

**The affix limits are the `Rarity` table's.** `MaxPrefix` and `MaxSuffix`: a
magic item carries at most 1 prefix and 1 suffix, a rare 3 and 3. The table has one
row per rarity for every item class, and no other table found says that a rare jewel
carries 2 and 2 (item-core's `affixLimits` does). `MinMods` and
`MaxMods`: a magic item is made with 1 or 2 mods, a rare with 4 to 6; no table
found gives the odds of each. The extractor does not read the table: a browser needs the
numbers without it, so they are constants (`AFFIX_LIMITS`, `MOD_COUNTS`) that a test
holds to it (`scripts/golden-fixtures/setup.mjs` decodes it for that).

**A mod's chance is no column.** Two mods sharing a `ModFamily`
never roll together. The chance of a mod is its spawn weight on the item over
the sum of the weights of every mod that can still go on it (`spawnWeight`,
`addableMods`).

## Spawn weights

`SpawnWeight_Tags` and `SpawnWeight_Values` are parallel lists of equal length (in
every row). Each tag is a `Tags` row, each value a weight. They are an ordered
rule list, not a map:

| Real example | Tags, in order | Weights |
|---|---|---|
| `LocalIncreasedPhysicalDamagePercent8` | `weapon`, `default` | 1, 0 |
| `LocalBaseArmourAndEvasionRating1` | `str_dex_armour`, `str_dex_int_armour`, `default` | 1, 1, 0 |
| `AbyssModArmourJewelleryUlamanSuffixLightningChaosResistance` | `armour`, `belt`, `ring`, `amulet`, `default`, `ulaman_mod` | 1, 1, 1, 1, 0, 1 |

The game walks the list in order. The first entry whose tag the item carries
decides: weight above 0 lets the mod roll, weight 0 blocks it. Tag `default`
(`Tags` row 0) is carried by every item, so a trailing `default` with 0 means
"only on the tags listed above" and with a positive number means "anywhere
unless blocked earlier".

How the data looks in 1.0.0.2:

- Over half of the mods have an empty list. These are uniques' fixed rolls, implicits and
  other mods that are never rolled from a pool.
- Most of the others end with `default`. Some have `default` somewhere before the
  end, with more tags after it (the Abyss suffix above ends with `ulaman_mod`).
  Keep the list order as it is; never sort it or turn it into a map.
- Some end with `default` and a positive weight: they roll on any item of the domain
  that no tag before it rules out.
- A few have tags and no `default` at all.

Items carry tags too (`BaseItemTypes.Tags`, read by the item extractor), in the
same `Tags.Id` vocabulary, which is what joins mods to items. The extractor
resolves every tag to its `Tags.Id` and skips a list entry whose tag row has no
id.

## A mod's tags

`Mods.ImplicitTags` lists the mod's own tags as `Tags` rows: what the game shows
beside a mod (a crafting bench, the advanced tooltip's tag line) and what poe2db
lists after each mod. They are not the spawn tags. `IncreasedLife5` has
`resource` and `life`; `AddedFireDamage1` has `elemental_damage`, `damage`,
`elemental`, `fire` and `attack`.

Only 24 of the 1 364 `Tags` rows set `DisplayString` (patch 1.0.0.5.2): Armour,
Gem, Caster, Fire, Cold, Lightning, Chaos, Physical, Life, Elemental, Attack,
Minion, Aura, Mana, Speed, Critical, Evasion, Energy Shield, Damage,
Resistance, Attribute, Ailment, Curse, Charm. The others (`resource`,
`elemental_damage`, `fire_resistance`, 69 of those mods name) are the game's own
grouping and have no name, so the game shows nothing for them. The extractor
names each tag by its `DisplayString` and leaves out one without: `Mod.tags` is
`["Life"]` for `IncreasedLife5` and `["Damage", "Elemental", "Fire", "Attack"]`
for `AddedFireDamage1`. Over half of the mods have at least one. `Mod.tagIds`
has them all by `Tags.Id`: a Catalyst's kind of quality names the mods it raises by
one (item-extractor's DATA.md), and the Defence one by `defences`, which has no
name. On 1.0.1.2.2, 30 of the 1 088 mods with it have none of `armour`, `evasion`
and `energy_shield`.

One tag tells where a mod comes from: `mutatedunique_vaal`, on every modifier a Vaal Cultivation Orb puts on a
unique (`UniqueMutatedVaal*`, and `HandWrapsUniqueMutatedVaal*`, what they are on Fists of Stone). Three
named alike have it not: `UniqueMutatedVaalHiddenNonStat` and `...HiddenNonStat1`, which show no line, and
`UniqueMutatedGlobalCorruptedSpellSkillLevel1`, not seen in the game. The table
`Incursion2MutatedUniqueModsClient` is about the other side: its one row, `OriginalMods`, lists modifiers of the
Vaal uniques as they drop (Soul Tether's four are there), by its name and content those an orb can replace. No
table found joins a new modifier to the one it replaces, or to a unique, so the extractor does not read it.

## Mods that raise other mods

A few stats raise the values of the item's other mods: "(20-30)% increased Explicit
Resistance Modifier magnitudes" is `heist_enchantment_resistance_mod_effect_+%`. What
each raises is a row of `ModEffectStats`:

| Column | Meaning |
|---|---|
| `Stat` | row in `Stats`: the stat that raises, by its value in percent |
| `Tags` | rows in `Tags`: it raises a mod with one of them in `Mods.ImplicitTags`; every mod where the list is empty |
| `ApplyToImplicit`, `ApplyToExplicit` | whether it raises the implicits, the explicits |
| `Multiplier` | dat-schema's name, no multiplier: 1 on the stat that raises the prefixes, 2 on the one of the suffixes, as in `Mods.GenerationType`; 35 on every other |

The join is `Mods.StatN` = `ModEffectStats.Stat`. The same table holds the Catalysts'
kinds of quality (`AlternateQualityTypes`, item-extractor's DATA.md; the `JewelleryQuality*` mods
have their stats, fixed at 1, and write no line), and two
stats that raise nothing (`item_generation_cannot_roll_*`, both `ApplyTo` columns
false). `Stats.IsScalable` is false on every stat of the table, so none raises itself or another.
What the value of `Multiplier` means is read from the ids of the two stats
(`local_non_unique_item_explicit_prefix_mod_magnitudes_+%`) and was not seen in the game.

No column says how two of them combine or how the result is rounded. Six rings of the
game do (1.0.1.2.2): the percents add up, a Catalyst's among them, and the value is
rounded down. +36% to Fire Resistance at 20% of quality and 21% of the mod shows +50%.
Only the resistances were seen.

## Stat text

Mods use `data/statdescriptions/stat_descriptions.csd` only: the extractor reads
that one path as UTF-16 and builds a stat index with `buildStatIndex`, then
renders with `renderBlock`. The format and its handlers are covered in
[`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).

`statsMarkup` is the same render with the `markup` option, the game's keyword
links (`[Armour|Armour]`) kept. `descriptions` are the blocks of that one file
that describe a stat some mod rolls, as `pickStatDescriptions` picks them: the
block each stat resolves to, every line as the file writes it.

**Values that stand for a name.** A line's handler names the lookup, and the table is another one:

| Handler | Table | The value | The name |
|---|---|---|---|
| `mages_legacy_index` | `UniqueMagesLegacy` | the row, the first 1 | `DisplayText` |
| `passive_keystone_index` | `PassiveKeystoneList` | the row, the first 1 | `DisplayText` |
| `lesser_affinity`, `medium_affinity`, `greater_affinity` | `Affinities` | `Key` within its `AffinityTier` (`AffinityTiers.Id`: `Lesser`, `Medium`, `Greater`) | `Id` |
| `specific_skill` | `SkillGemsForUniqueStat` | `Index` | the name of the gem's `BaseItemTypes` |

No column links a handler to its table: the counts and the trade site's numbered options do, every
one of them the same number and name (1.0.1.2.2). But two: the site says "Tamed Companion" and
"Summon Spectre" where the gems are "Companion: {0}" and "Spectre: {0}". What the game writes there
was not seen; `names` has "Companion" and "Spectre".

## Pitfalls

- **Enum names past the first few are not trustworthy.** The name lists come
  from dat-schema and several do not match the content of 1.0.0.2. Domain 28 is
  named `Unveiled`, but its rows are the desecrated pool: the prefixes and
  suffixes desecration rolls on equipment (`AbyssModQuiverUlamanPrefix...`),
  jewels and waystones (`MapAbyssalOverrun`, spawn tag `map`), and the mods of
  the abyss unique jewels (`UniqueHeart...`, `HistoricAbyssJewel...`,
  generation type 3). `AbyssBenchTicketTypes` lists the Abyssal bones and the
  item classes each desecrates: weapons, armour, jewellery, `Jewel`
  (Preserved Cranium) and `Map` (Preserved Vertebrae). The extractor marks
  domain 28 `desecrated` (470 mods on 1.0.0.5.3), so nothing has to branch on
  the name. A desecrated affix goes on an item of domain 1, gated by its spawn
  weights. Domain 11 is named `Atlas`, but holds
  `JewelAccuracy` ("Accurate") and jewel uniques. Domain 24 is named `Heist
  Trinket`, but starts with `HeistNPCGenericAlertLevelImplicit1`. Domains 6 (2 263
  rows, `MapDroppedItemQuantityIncrease1`), 8 (167, `SanctumMaximumLife1`), 39
  and 40 have no name at all. Only domains 1 to 5 were checked against content.
  Do not branch on the other names.
- **Enchantments are in two places.** The 119 mods a corruption puts on gear and
  jewels are `GenerationType` 5 (`Corrupted`); their 190 upgraded versions
  (`CorruptionUpgrade...`) are 3, and no table links the two (1.0.1.2.2). The
  notables an amulet is instilled with are the mods `GrantedPassive` to
  `GrantedPassive4`, `GenerationType` 3, stats `mod_granted_passive_hash` to `_4`:
  the value, a `PassiveSkillGraphId`, is the item's.
- **`GenerationType` 3 ("Unique") is a catch-all.** Over half of its rows
  are in domain 1: uniques' rolls (`Unique...`) and some 400 ids that say `Implicit`
  (`QuiverImplicitPhysicalDamage1`), plus other implicits that do not name
  themselves. The rest are map, monster and league mods
  (`MapInvasionMonsterPacks`). The label is not a reliable "is a unique's mod".
- **Gaps in the enum.** Domain 6 and 8, and generation type 33, have no name in
  the lists, so they come out as `"6"`, `"8"` and `"33"`. Domains 39 and 40
  are past the end of the list and also come out as numbers.
- **Domain comes from the item too.** `BaseItemTypes.ModDomain` uses the same
  numbers, and most base items have 41, which is not a domain any mod has. The
  item extractor outputs `null` for them. Join on domain first, then tags, and
  on the number (`domainId`, item-extractor's `modDomainId`): a name does not
  join an unnamed domain, which is `"6"` here and `null` on the item. Domain 6
  holds the waystones' affixes: every affix of six waystones from trade (tier 1
  to 15, 34 lines) is a domain 6 prefix or suffix, its value in the mod's range
  (1.0.0.5.3). Domain 8 holds the relics' (`Urn Relic`, `Vase Relic`, ...).
- **Prefix and suffix is not the whole affix story.** Domain 1 type 1 and 2 hold
  some 2 700 rows, but a rollable pool still needs the spawn gate: a mod with an
  empty spawn list or all-zero weights is never rolled.
- **Fists of Stone.** The modifiers a Martial Artist's gloves turn into are rows of
  their own, 628 on 1.0.1.2.2, of level 1 and with every weight 0. No table links
  one to the ordinary modifier it takes the place of: its `Id` is `HandWraps` and
  the ordinary one's, without the underscores some of those end with
  (`LocalIncreasedEvasionRating7_`). 617 pair so; of the rest 3 are the implicits of
  the two bases and 8 are uniques'.
- **Values without a stat.** 104 slots hold a value with no stat. Reading values
  by `StatNValue` alone would invent rolls.
- **Renamed columns.** dat-schema renamed `Mods.IsEssenceOnlyModifier` to
  `IsUnscalable` in 1.0. The extractor never read it, and it was dropped from
  the export config; a config that names the old column fails with "doesn't
  have a column named ...".
- **Ids versus indexes.** `Mods.Id`, `ModFamily.Id`, `Tags.Id` and `Stats.Id`
  are the stable names. Every foreign key is a row index, and a row's index
  changes whenever rows are inserted before it.

## How this was verified

- Row counts, slot counts, family and spawn list shapes, and the tier example
  (`ModType` 268) were counted from the decoded `Mods`, `ModType`, `ModFamily`,
  `Stats` and `Tags` JSON of 1.0.0.2.
- The mod joins above (`LocalIncreasedPhysicalDamagePercent8`,
  `LocalBaseArmourAndEvasionRating1`, the Abyss suffix) were followed index by
  index through those tables and compared with the extractor's own
  `mods.json`.
- The domain and generation type observations come from reading sample mod ids
  for every value that occurs, not from a documented enum.
- The essence join, the desecrated domain and the shown numbers were counted on
  the decoded tables of 1.0.0.5.3. The shown ranges of the item and flask
  affixes were compared with the numbers of their lines, and with what
  exile2exile read back out of the text before: the 39 of 3 156 affixes that
  differ are lines whose numbers do not stand in the order of the rolls, or a
  stat with no line.
