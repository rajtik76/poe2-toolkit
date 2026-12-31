# Items: where the data lives

This is a map of the Path of Exile 2 game data behind items: which tables hold
it, what the columns mean, how they join, where the icons are, and the traps
along the way. It describes the game's side of the contract; the
[README](README.md) describes what this package builds from it.

Checked against patch **1.0.0.2** (2026-12-11). Every claim below was checked
against the decoded tables of that patch and against the extractor's own output
(5 372 items). Row counts are from that patch and will drift.

Three things are not repeated here because they are documented well elsewhere:

- the container: how the patch CDN, bundles and the bundle index work, see the
  [Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
  page of the ggpk.discussion wiki;
- the column layout of every table, see
  [dat-schema](https://github.com/poe-tool-dev/dat-schema). This document says
  what the columns *mean* and how the tables connect, which dat-schema does not;
- the toolkit-wide topics (file paths and the bundle index, `.csd` stat
  descriptions, DDS decoding including the uncompressed RGBA formats item icons
  use, the sprite index) live in [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).
  Items use none of the sprite index, and of the stat text only a charm's effect
  (`utility_flask_buff_stat_descriptions.csd`, `stat_descriptions.csd`); beside that
  they need the DDS decoder.

## At a glance

```mermaid
flowchart LR
    base["<b>BaseItemTypes</b><br/>one row per base"]
    cls["<b>ItemClasses, Tags</b><br/>class id, tag ids"]
    props["<b>Per-class tables</b><br/>Armour, Shield, Weapon, Spirit, Attributes"]
    vis["<b>ItemVisualIdentity</b><br/>icon DDS, model .ao"]
    uniq["<b>UniqueStashLayout</b><br/>one row per unique art"]
    names["<b>Words, UniqueStashTypes</b><br/>name, stash slot"]
    flav["<b>FlavourText</b><br/>lore, joined by id"]
    tpl["<b>Metadata/Items/**.it</b><br/>templates: tags, sockets, slot"]

    base -- "InheritsFrom" --> tpl
    base --> cls
    base --> props
    base --> vis
    uniq --> names
    uniq --> vis
    vis -. "id, suffix dropped" .-> flav
```

Everything item-specific hangs off `BaseItemTypes`. The per-class tables point
back at it by row index. Uniques are a separate list that never touches
`BaseItemTypes`: they share only the art table with it. Foreign keys between
tables are row indexes (`_index` in the decoded JSON), not ids.

## Sources

| Source | Kind | Used for |
|---|---|---|
| `BaseItemTypes` | table | every base: name, class, tags, drop level, mod domain, visual identity |
| `ItemClasses`, `ItemClassCategories` | tables | class id (`Body Armour`, `Bow`, ...), and the name its tooltip shows |
| `Incursion2CorruptionCurrencies` | table | the classes each currency of the Vaal temple corrupts, a second time or a tablet a first |
| `Tags` | table | tag ids behind `BaseItemTypes.Tags` |
| `ItemVisualIdentity` | table | icon DDS path, model `.ao` path, art id |
| `AttributeRequirements` | table | str / dex / int to equip |
| `ArmourTypes` | table | armour, evasion, energy shield, ward |
| `ShieldTypes` | table | block |
| `WeaponTypes` | table | physical damage, crit, attack time, range, reload |
| `WieldableClasses` | table | the item classes that take both hands (`TwoWeaponSlots`) |
| `ItemSpirit` | table | spirit granted (sceptres) |
| `UniqueStashLayout` | table | the list of uniques |
| `Words` | table | unique names |
| `UniqueStashTypes` | table | the stash slot a unique lives in |
| `UniqueJewelLimits` | table | how many of a unique jewel count |
| `UniqueOrigins`, `Origin` | tables | who made a unique, and how its class is written with it |
| `FlavourText` | table | unique lore |
| `Mods`, `ModType`, `Stats` | tables | the implicit mods, the tags one adds (`Mods.Tags`), the stats of a flask |
| `Flasks`, `ComponentCharges`, `UtilityFlaskBuffs`, `BuffDefinitions` | tables | a flask's and a charm's values, charges and effect |
| `ItemInherentSkills`, `CharacterSkillDisplayMods`, `SkillGems`, `GemEffects`, `GrantedEffects`, `ActiveSkills`, `ItemExperiencePerLevel` | tables | the skills a base grants: their gem, name, icon and levels |
| `AlternateQualityTypes` | table | the Catalysts' quality types; `ItemClass` names the classes that take them: Ring, Amulet, Jewel |
| `ModEffectStats` | table | the tags of the mods each kind of quality raises |
| `Metadata/Items/**.it` | files | item templates: the kind's tags, sockets, slot, rarities, quality |
| `Art/2DItems/**.dds` | files | icons |

Tables are `Data/Balance/<Name>.datc64`; see the ggpk notes for how paths are
resolved.

## Bases: `BaseItemTypes`

| Column | Meaning |
|---|---|
| `Id` | metadata path, e.g. `Metadata/Items/Armours/BodyArmours/FourBodyStr8`; no file of its own |
| `HASH32` | the game's number of the base, as unique as the id and the same from patch to patch, where the row index moves. Given as `hash`, for information: the id is the identifier |
| `Name` | display name; empty on some rows |
| `ItemClass` | row in `ItemClasses` |
| `InheritsFrom` | the base's item template, e.g. `Metadata/Items/Armours/BodyArmours/AbstractBodyArmour`, see [Item templates](#item-templates) |
| `Width`, `Height` | size in inventory cells |
| `Tags` | list of rows in `Tags`: only the *specific* tags, see [Tags](#tags) |
| `ItemVisualIdentity` | row in `ItemVisualIdentity`; set on every row in 1.0.0.2 |
| `DropLevel` | the level the base starts dropping at |
| `ModDomain` | 1-based index into the `ModDomains` enum, see [Mod domain](#mod-domain) |
| `Implicit_Mods` | list of rows in `Mods`: the base's implicit mods, in the game's order |
| `Unmodifiable` | true on 7 rows of 1.0.1.2.2: four Sanctum floors, a map fragment and the two `Fists of Stone` |

`FlavourText` is a row in `FlavourText`: the base's own flavour text, not a unique's.
All twelve Transcendent limbs share `VaalLimbReplacements`.

A worked example, "Vaal Cuirass" (the row numbers are of 1.0.0.2):

| Table | Row | Relevant values |
|---|---|---|
| `BaseItemTypes` | 2300 | `ItemClass` 24, `Tags` [38, 1086], `ItemVisualIdentity` 15062, `DropLevel` 37, `ModDomain` 1 |
| `ItemClasses` | 24 | `Id` `Body Armour` |
| `Tags` | 38, 1086 | `str_armour`, `vaal_basetype` |
| `AttributeRequirements` | 19 | `BaseItemType` 2300, `ReqStr` 60 |
| `ArmourTypes` | 18 | `BaseItemType` 2300, `Armour` 298 |
| `ItemVisualIdentity` | 15062 | `DDSFile` `Art/2DItems/Armours/BodyArmours/Basetypes/BodyStr08.dds` |

**What the extractor keeps.** A row needs a non-empty `Name` that is not a dev
placeholder and an `ItemVisualIdentity`. Placeholders are marked in the name,
in more than one way: `[DNT]` and `[DNT-UNUSED]` (unreleased attacks such as
`[DNT-UNUSED] Axe Chop`). What is left is not just equipment: skill gems, currency, quest items and soul cores all have a visual
identity too.
Names repeat: some 200 are used by more than one row (a currency item and a
quest item both called "Silver Coin"; "Orb of Extraction" twice in
`StackableCurrency`). `Id` does not: every row left is an entry under its own.

**Charms have a class of their own.** A charm's is `UtilityFlask` (13 bases, all
`Flasks.Type` 3), a flask's `LifeFlask` or `ManaFlask`. They share the mod domain
`Flask`. dat-schema's `FlaskType` names do not fit: its 3 is `HYBRID`, its 4
`UTILITY`.

## Item classes and tags

`ItemClasses.Id` is the class: `Body Armour`, `One Hand Sword`, `Two Hand Mace`,
`Warstaff`, `Sceptre`, `TowerShield`, `Buckler`, `LifeFlask`, `UtilityFlask`,
and so on. Other columns (`Name`, `ItemClassCategory`) are plural display names
and a category row. `ItemClassFlags` lists the class's flags by the index of
the schema's `ItemClassFlags` enum (`WEAPON`, `ONE_HAND`, `MELEE`, `OFF_HAND`,
`FLASK`, `ARMOUR`, `JEWELLERY`, `CURRENCY`): a crossbow `[0]` (`WEAPON`), a
wand `[1]` (`ONE_HAND`, no `WEAPON`: it is no martial weapon), a buckler
`[3, 5]`. The extractor reads them into `classFlags`; a rune's slot that names
no class takes the classes with its flag (rune-extractor's DATA.md).
`CanBeCorrupted` says whether a class's items can be corrupted (`canBeCorrupted`).
It is false for `TowerAugmentation` (tablets), though `CurrencyItems` has the
Ancient Infuser, which corrupts one: the extractor counts tablets in by the table below.
`CanBeFractured` says it for a fractured mod (`canBeFractured`): 44 classes. The extractor reads `ItemClassCategory`: a row of
`ItemClassCategories`, whose `Text` is the singular name the item tooltip
shows, with a keyword link where the game has one (`[Quarterstaff]`,
`[Mace|One Hand Mace]`, plain `Body Armour`). It ignores `Name`. Many rows are leftovers
(`DONOTUSE1` to `DONOTUSE11`, `Crossbow Attachment REMOVE`).

`Incursion2CorruptionCurrencies` pairs a currency (`BaseItemType`) with the
classes it goes on (`ItemClasses`, rows):

| Currency | `BaseItemTypes.Id` ends in | Classes | What it does (`CurrencyItems.Description`) |
|---|---|---|---|
| Architect's Orb | `CurrencyIncursionDoubleCorrupt` | gear, `Jewel` | "Modifies a Corrupted Equipment or Jewel item" |
| Crystallised Corruption | `CurrencyIncursionDoubleCorruptGem` | `Active Skill Gem`, `Support Skill Gem`, `Meta Skill Gem` | "Modifies a Corrupted Skill Gem" |
| Ancient Infuser | `CurrencyIncursionCorruptTablet` | `TowerAugmentation` | "Modifies a Tablet unpredictably and Corrupts it" |

The two `DoubleCorrupt` ones make an item "Twice Corrupted" (`canBeTwiceCorrupted`);
a support gem is listed but cannot be corrupted a first time, so it is left out.
`ItemClasses.CanBeDoubleCorrupted` is not what says it: it is false for jewels and
skill gems, which the game's market has twice corrupted (1.0.1.2.2).

Class ids are not tidy. Shields come in five classes: `TowerShield`, `Buckler`,
`Targe`, `CrestShield` (all four have a `ShieldTypes` row) plus `Focus`
(`ArmourTypes` only).

### Implicit mods

`BaseItemTypes.Implicit_Mods` lists rows of `Mods`: a ring's physical damage,
a belt's charm slots, a quarterstaff's hidden base damage split. The extractor
keeps each as its `Mods.Id`, the key `@poe2-toolkit/mod-extractor` files the
mod under, so the lines come from there (811 bases have one or more in
1.0.0.3.3). A unique has none here: it has no base link.

A belt is the exception. The game shows every belt's charm slots among its
implicits ("Has 2 Charm Slots" on a Heavy Belt, "Has 1 Charm Slot" on a
Rawhide Belt), but only four belts list a charm slot mod
(`BeltImplicitCharmSlots1`, Stalking Belt and three more); the others' rows,
their `.it` files on the CDN and every table checked hold no count. The count
rolls on the item. The extractor adds `BeltImplicitCharmSlots3` (1 to 3) to a
belt without a mod of `ModType` `CharmSlots`, as Path of Building does
(`Export/Scripts/bases.lua`), last, after the belt's own, as the game lists
them.

### Flasks and charms

`Flasks` has a row per flask and charm base (`BaseItemType`, a row index):
`Type` 1 life, 2 mana, 3 charm; `LifePerUse`, `ManaPerUse`; `RecoveryTime`,
the recovery time or a charm's duration in tenths of a second (`RecoveryTime2`
is the same on every row); `UtilityBuff`, a charm's rows of
`UtilityFlaskBuffs`. `ComponentCharges` joins by `BaseItemTypesKey`, the base's
`Id` as a string, not a row index: `PerCharge` (charges a use takes) and
`MaxCharges`. A charm's effect is `UtilityFlaskBuffs.BuffDefinition` ->
`BuffDefinitions.GrantedStats`, valued by `UtilityFlaskBuffs.StatValues`, and
its `GrantedFlags` at 1, written through
`utility_flask_buff_stat_descriptions.csd`, which includes
`stat_descriptions.csd`: "Grants Immunity to Freeze" (the common file words it
"Immune to Freeze"; the game's charm tooltip shows the first), "+25% to Fire
Resistance". `BuffDefinitions.Description` is not the
tooltip's line. What sets a charm off ("Used when you become Frozen") is its
implicit mod. Lesser Life Flask: 50 life, 3 seconds, 10 of 60 charges; Ruby
Charm: 4 seconds, 20 of 40 charges, +25% to Fire Resistance.

### Granted skills

`ItemInherentSkills` (`BaseItemType`, `SkillsGranted` -> `SkillGems`): the
skills of sceptres, staves, wands, trap tools and three amulets, which list
many and grant one. The name a tooltip shows is the gem's first effect's
active skill: `SkillGems.GemEffects[0]` -> `GemEffects.GrantedEffect` ->
`GrantedEffects.ActiveSkill` -> `ActiveSkills.DisplayedName` ("Skeletal Warrior
Minion"; the gem's own name is "Skeletal Warrior"), its icon
`ActiveSkills.Icon_DDSFile`. The gem's levels are the `ItemCurrentLevel` of its
`ItemExperiencePerLevel` rows. The level an item grants it at is in no table, and the item's level alone
does not give it: of two Screamcatchers of item level 67 one has Unleash at 14, the other at
15, and one of item level 79 has Unleash at 17 beside Eternal Screams at 18 (seen in the game,
1.0.1.2.2, 65 to 79 giving 14 to 18). Each skill of an item has its own. A shield's, a buckler's,
a sword's, a spear's and a trap's skill ("Grants Skill: Raise Shield") is an
implicit mod without stats (`BaseItemTypes.Implicit_Mods`), linked to its
skill by `CharacterSkillDisplayMods` (`Mod` -> `Mods`, `SkillGem` -> `SkillGems`,
`OffHandOnly`, which dat-schema names since poe-tool-dev/dat-schema#272). Seven
rows on patch 1.0.0.3.3: Raise Shield (shields), Parry (bucklers; one hand
swords and the parrying dagger off hand only; two longswords), Spear Throw
(spears) and Shrapnel Trap (traps, which have an `ItemInherentSkills` skill
too).

### Tags

`BaseItemTypes.Tags` holds only the tags *specific* to the base: `str_armour`,
`vaal_basetype`, `physical_implicit_skill`. Average 0.85 tags per base, and no
base lists `default`. The generic tags (`armour`, `body_armour`, `weapon`,
`bow`, `onehand`, ...) are not on the base. They sit in its item templates
(`Base { tag }`, see [Item templates](#item-templates)), the same place Path of
Building's export reads them from. So a Vaal Cuirass ends up with `armour`,
`body_armour`, `default`, `str_armour`, `vaal_basetype`: three from its
templates (`AbstractArmour`, `AbstractBodyArmour`, `Item`), two from the row.

An implicit mod can add tags too: `Mods.Tags` of Grasping Mail's "Can roll Ring
Modifiers" is `ring` (with `genesis_tree_caster` and `genesis_tree_minion`), and
the base rolls ring mods by it. The extractor adds the tags of a base's implicit
mods.

Until item-extractor 1.5 the kind's tags came from a hand list by item class. It
named a `Shield` class that PoE2 does not have, so tower shields, targes and crest
shields lacked `armour` and `shield`, and trap tools lacked `weapon`, `ranged` and
`two_hand_weapon`.

### Item templates

`InheritsFrom` names the base's template, a text file under `Metadata/Items/`
with `.it` appended. The file is UTF-16LE behind a byte order mark, and the bundle
index holds it like any other file. A template `extends` another, up to
`Metadata/Items/Item` (`extends "nothing"`):

```
version 3
abstract
extends "Metadata/Items/Armours/AbstractArmour"

Base
{
	tag = "body_armour"
}

Mods
{
	inventory_type = "BodyArmour"
}

Sockets
{
	socket_info = "1:5:100 2:5:100"
}
```

Each block is a component, and components merge down the chain: a field the
child sets replaces the parent's, a field it repeats (`tag`, `enable_rarity`)
adds to them, and an empty block (`Sockets {}` of `AbstractShield`) keeps the
parent's. A `client` block says how the item is drawn and is skipped. The fields
the extractor reads:

| Component and field | Output | Notes |
|---|---|---|
| `Base { tag, remove_tag }` | `tags` | `remove_tag` drops one: a fishing rod is no `weapon` |
| `Sockets { socket_info }` | `maxSockets`, `socketCap` | `sockets:item level:weight` entries; `9999` never rolls. Armour `1:5:100`, body armour and two-hand weapons `1:5:100 2:5:100`, rings and amulets `0:1:1 1:9999:100 ...` |
| `Mods { inventory_type }` | `inventoryType` | `Weapon`, `Offhand`, `Helm`, `BodyArmour`, `Gloves`, `Boots`, `Belt`, `Amulet`, `Ring`, `Flask`: `Inventories.Id` without its number |
| `Mods { enable_rarity, disable_rarity }` | `rarities` | `Equipment` enables all four; `AbstractFlask` disables `rare` |
| `Quality { max_quality }` | `maxQuality` | none on rings, amulets, jewels, belts, quivers |

poe2db shows the same `Sockets.socket_info` on its base pages (`1:5:100` on a
tower shield, a buckler, a focus and greaves).

The hidden socket of jewellery that gains bonuses from socketed items as though
it was other gear is in no template (a Grasping Ring's chain is any ring's, `0`
sockets): its implicit (`BaseItemTypes.Implicit_Mods`, a row of `Mods`) names a
`local_item_benefit_socketable_as_if_*` stat in `Mods.Stat1` to `Stat6`
(`Stats.Id`), and such jewellery has one socket (a Corona Amulet in the game, 1.0.1.2.2). `socketCap` and `qualityCap` add what no table holds: the Exceptional
base's socket, the corruption outcomes and the Vaal Infuser (see the README).

A Bejewelled base (`KeywordPopups` 1088: "Bejewelled items have one or more
Jewel Sockets and cannot gain Augment Sockets") has the implicit
`SwordImplicitBejewelledDummyStat1`, stat `dummy_display_stat_bejewelled_base`:
Twilight Longsword, Ornate Longsword, Primordial Blade and the row
`FourTwoHandSword17` of Montante. No table, template or Path of Building data
holds how many jewel sockets it has. The game shows one beside one augment
socket, no more on trade (1.0.0.5.3): `jewelSockets` 1, `maxSockets` the
template's 2 less it, `socketCap` no more.

Rings, amulets and jewels have no `Quality` block, yet the game gives them
quality: `AlternateQualityTypes` rows 0-12 (`JewelleryQuality*`, the Catalysts)
list `ItemClass` Ring and Amulet, rows 13-25 (`CurrencyJewelQuality*`, the Refined
Catalysts) Jewel. A base of such a class without its own `Quality` takes the
default maximum, 20 (`KeywordPopups` "MaximumQuality": "The default maximum
Quality 20%"). Its `qualityCap` is 30 on a ring or an amulet (class flag
`JEWELLERY`): `CurrencyItems` "Vaal Catalysing Infuser", "Improves the quality of
a ring or amulet, exceeding maximum quality by up to 10%". No infuser names a
jewel. Belts have no row: no quality.

What a kind raises is a join: `AlternateQualityTypes.ModEffectStat` is a row of
`ModEffectStats`, whose `Tags` are the tags a mod must have one of
(`Mods.ImplicitTags`) and whose `ApplyToImplicit` and `ApplyToExplicit` say on which
mods; both are set for all thirteen effects the 26 kinds share. Path of Building
keeps the tags by hand (`catalystTags`, `Classes/Item.lua`) and gives Defence
`defences`, `armour`, `evasion` and `energyshield`; the table has `defences` alone.
What no column says is the rounding.

| `AlternateQualityTypes` column | Meaning |
|---|---|
| `Description` | the quality's line, "Quality (Mana Modifiers)" |
| `Item` | row in `BaseItemTypes`: the Catalyst |
| `ItemClass` | rows in `ItemClasses` that take it |
| `ModEffectStat` | row in `ModEffectStats` |

Two blocks the extractor does not read: `Base { x_size, y_size }` repeats
`BaseItemTypes.Width` and `Height`, and `Base { description_text }` names the
`ClientStrings` row tooltip-core already uses.

The same tag ids are what the mod tables' spawn weights match against, see the
README's "Joining items to mods".

### Mod domain

`BaseItemTypes.ModDomain` is a 1-based index into the `ModDomains` enum (the
enum is not a table; dat-schema lists its values). `Item` is 1, `Flask` is 2.
On more than half of the rows (currency, gems, quest items) the column holds a value
the enum list does not name, 41. The extractor maps those to `null`: such a base has
no `modDomain`.

`modDomainId` keeps the number, which `Mods.Domain` matches: the join to
mod-extractor is by number, as some domains have no name:

| `ModDomain` | Bases | Their mods (`Mods.Domain`) |
| --- | --- | --- |
| 6 (unnamed) | waystones, Expedition Logbook, the Invitations | `Map*`: a waystone's affixes, checked in the game |
| 8 (unnamed) | Urn Relic, Vase Relic, ... | `Sanctum*` |
| 39 (unnamed) | Guarding Arm, Combat Arm, ... | `Incursion*` |
| 40 (unnamed) | Prospero's Coin | `AssassinCoin*` |
| 41 (unnamed in our list; dat-schema now names it `MERCENARY`) | currency, gems, Keyblade, Ethereal Blade | none |

dat-schema's names fit PoE2 up to about 10 and drift above it (11, its
`ATLAS`, holds the jewels; 36, `NECROPOLIS_MONSTER`, the tablets): the number
is what joins. mod-extractor's
[DATA.md](../poe2-mod-extractor/DATA.md#domain-and-generationtype) lists which fit.

## Per-class property tables

Five tables hold the numbers that depend on the class. All of them have a
`BaseItemType` column, a row index into `BaseItemTypes`, at most one row per
base (no duplicates in 1.0.0.2), and none has a null key.

| Table | Rows | Columns read | Which bases |
|---|---|---|---|
| `AttributeRequirements` | 1 788 | `ReqStr`, `ReqDex`, `ReqInt` | armour, shields, weapons, ... |
| `ArmourTypes` | 1 284 | `Armour`, `Evasion`, `EnergyShield`, `Ward` | body armour, helmets, gloves, boots, and every shield and focus |
| `ShieldTypes` | 203 | `Block` | `TowerShield` 60, `Buckler` 51, `Targe` 47, `CrestShield` 45 |
| `WeaponTypes` | 456 | `DamageMin`, `DamageMax`, `CritChance`, `Speed`, `RangeMax`, `ReloadTime` | melee, bows, crossbows, `TrapTool`, `Talisman`, one `FishingRod` |
| `ItemSpirit` | 16 | `SpiritGranted` | sceptres only |

What the columns mean:

- `CritChance` is crit chance times 100: `500` is 5.00 %.
- `Speed` is the attack time in milliseconds. Attacks per second is
  `1000 / Speed`.
- `ReloadTime` is in milliseconds and non-zero only on crossbows.
- `DamageMin` / `DamageMax` are the base's physical damage. Elemental and chaos
  come from mods.
- `RangeMax` is the melee strike range.
- Wands, sceptres and staves have no `WeaponTypes` row: caster weapons carry no
  base attack stats.

A shield sits in both `ArmourTypes` and `ShieldTypes`. "Leather Buckler" has
`Evasion` 10 in the first and `Block` 20 in the second; the two rows join on
the same `BaseItemType`. A base in neither table has no defences at all, which
is different from a row with zeroes.

The `WeaponTypes` schema has two variants in dat-schema, one for PoE1 and one
for PoE2. The columns above are the PoE2 ones.

### Two-handedness

`WieldableClasses.TwoWeaponSlots` marks the item classes that take both hands, 11
on 1.0.0.5.3: `Two Hand Sword`, `Two Hand Axe`, `Two Hand Mace`, `Bow`,
`Crossbow`, `Staff`, `Warstaff`, `Talisman`, `TrapTool`, `FishingRod` and `Thrown
Two Hand Axe` (no base). A unique has no class: its stash category and its drop
model say it (see [Uniques](#uniques)). The generic tags `twohand` and
`two_hand_weapon` come from the class too (see [Tags](#tags)).

## Uniques

Uniques are the awkward part. The game has no table that says "Kaom's Heart is a
Vaal Cuirass": the base a unique rolls on is decided when the item drops. What
the data holds is a list of uniques with a name, an art, and a stash slot.

```mermaid
flowchart LR
    layout["UniqueStashLayout"]
    words["Words<br/>Text = id, Text2 = name"]
    types["UniqueStashTypes<br/>Id = stash slot"]
    vis["ItemVisualIdentity<br/>DDSFile, AOFile"]

    layout -- WordsKey --> words
    layout -- UniqueStashTypesKey --> types
    layout -- ItemVisualIdentityKey --> vis
```

| `UniqueStashLayout` column | Meaning |
|---|---|
| `WordsKey` | row in `Words`; its `Text` is the unique's id, `Text2` the name the game shows (`name`), `HASH32` the game's number (`hash`, for information) |
| `ItemVisualIdentityKey` | row in `ItemVisualIdentity`; the icon, and the key to the flavour text |
| `UniqueStashTypesKey` | row in `UniqueStashTypes`; the stash slot |
| `ShowIfEmptyStandard`, `ShowIfEmptyChallengeLeague` | whether the unique stash tab shows the slot while it is empty, in Standard and in the league (`showIfEmpty`) |
| `RenamedVersion`, `BaseVersion` | row of `UniqueStashLayout`: a renamed unique and the one it was renamed from. Null in every row of 1.0.0.5.3; not read |
| `IsAlternateArt` | false in every row of 1.0.0.5.3; not read |
| `OverrideWidth`, `OverrideHeight` | 0 in every row of 1.0.0.5.3; not read |

`UniqueJewelLimits` joins by the name too: its `JewelName` is the `Words` row
`WordsKey` names, its `Limit` the count (`limit`). Unnatural Instinct has a row and
no slot in `UniqueStashLayout`. Heroic Tragedy and Undying Hate have none: their
shared limit is the text `HistoricJewelLimit` of `ClientStrings`, "1 Historic", for
any jewel with the stat `local_is_alternate_tree_jewel`.

`UniqueOrigins` joins the same way: `Unique` is the `Words` row, `Origin` a row of
`Origin`, whose `Format` ("Kalguuran {0}") writes the class line. Seen on Adonia's
Ego ("Ezomyte Wand") and Heroic Tragedy ("Kalguuran Jewel"); Undying Hate, From
Nothing and Controlled Metamorphosis have no row, and "Jewel" alone.

"Kaom's Heart" as an example: layout row 9 → `Words` 67 (`Kaom's Heart`),
`UniqueStashTypes` 15 (`Body Armour`), `ItemVisualIdentity` 15482
(`FourUniqueBodyStr14`, `.../BodyArmours/Uniques/KaomsHeart.dds`).

`UniqueStashTypes.Id` is the closest thing to a class a unique has. It is a
different vocabulary from `ItemClasses.Id`: 34 values, e.g. `Sword` and
`SwordTwoHand` (against `One Hand Sword` and `Two Hand Sword`), `Focii`,
`Trap`, `Flask`, `Charm`, `Jewel`. The output uses 25 distinct categories, with
`Flask` refined as described below. This is why the extractor gives a unique a `category` instead of an
`itemClass`, and why `req`, `armour`, `weapon`, `spirit`, `dropLevel` and `tags`
are empty for uniques: they all live on the base type.

**A base's gear category is a hand list.** `gearCategory` puts a base in the same
vocabulary: no table links `ItemClasses` to `UniqueStashTypes` (PoE2's
`ItemClasses` has no `TradeMarketCategory` column, and tags do not do it: a
wand has no `weapon` tag, a crest shield no `armour` one). The
extractor maps each gear class to its stash category (`GEAR_CATEGORY_BY_CLASS`:
`One Hand Sword` and `Two Hand Sword` to `Sword` (the stash files two-handed
uniques under `Sword`, `Mace` and `Axe`: no unique is a `SwordTwoHand`, a
`MaceTwoHand` or an `AxeTwoHand`, though the table has them), `Focus` to
`Focii`, the shields to `Shield`, `TrapTool` to `Trap`, `LifeFlask` and
`ManaFlask` to the uniques' refined `Life Flask` and `Mana Flask`,
`UtilityFlask` to `Charm`), as exile2exile and Path of Building keep such a
list; a class absent from it is not gear. The Transcendent limbs have no stash
category, so `IncursionArm` and `IncursionLeg` map to their class's own name
(`ItemClasses.Name`: `Transcendent Arm`, `Transcendent Leg`). The keyword key of
`ItemClassCategories.Text` (`[Sword|One Hand Sword]`) or its plain text is the
stash category for 27 of the 36 classes, but not for the shields, `Focus`,
`Warstaff` (`[Quarterstaff]`) and the flasks (`[Flask]`): read from there, the list
would shrink to its exceptions, so it stays whole.

**Drop models identify two-handed uniques.** In the shared `Sword`, `Axe` and
`Mace` stash categories, the corresponding `TwoHandSwords`, `TwoHandAxes` or
`TwoHandMaces` directory in `ItemVisualIdentity.AOFile` sets `twoHanded`. For
example, Brain Rattler's model is under `TwoHandWeapons/TwoHandMaces/` and
its stash category is `Mace`.

**Flasks leak a base.** The stash lumps every unique flask under `Flask`, but a
unique flask reuses the model of an ordinary flask, and the `ItemVisualIdentity`
row's `AOFile` names it: `Metadata/Items/Flasks/Basetypes/FlaskLife7Drop.ao`.
Matching `FlaskLife` or `FlaskMana` in that path splits the seven unique flasks
into 3 life and 4 mana. Other uniques have a bespoke `.ao` (`.../Uniques/KaomsHeart/KaomsHeartDrop.ao`)
that names no base.

**The model is a hint of the base, not a link.** 11 of the 12 unique charms have the
model of one base alone, each the base Path of Building gives the unique (Ngamahu's
Chosen, a Ruby Charm); Amethyst and Cleansing Charm share one. Of the seven unique
flasks six do, and two of them agree with it, three do not (Blood of the Warrior has a
Giant Life Flask's model and is a Gargantuan one) and one it does not list.
Rings, amulets, belts and jewels share a model among many bases. Loreweave has the
visual identity of Ornate Ringmail, of Ancient Mail and of their Runemastered
variants. The extractor gives no base from it.

**One name, several rows.** `UniqueStashLayout` has more rows than names. A unique with several art variants has one row per variant:

| Name | Rows | Art ids |
|---|---|---|
| Grip of Kulemak | 5 | `FourUniqueRing33_a` to `_e` |
| Guiding Palm | 3 | `FourUniqueSceptre6a__`, `6b`, `6c` |
| Grand Spectrum | 3 | `FourUniqueJewel1`, `2`, `3_` (three different jewel bases) |

The first row of each name makes the unique, its icon the unique's `icon`;
every row, the first too, is a variant (`variants`), with its art and its
stash flags. The art ids above name the files: `GrandSpectrum_Ruby.dds`,
`_Emerald`, `_Sapphire`; `GuidingPalmFire.dds`, `Cold`, `Lightning`;
`TokenOfPassage01.dds` to `05`.

**Hidden slots.** `ShowIfEmptyStandard` and `ShowIfEmptyChallengeLeague` say
whether the stash tab shows a slot while it is empty. On 1.0.1.2.2, 18 rows
are hidden in Standard and 11 in the league: Forbidden Gaze, The Wailing Wall,
Merit of Service, Molten Tenet, Wylund's Stake, The Fallen Formation, The
Deepest Tower, Echo of Kalandra and Silver Wolves Heirloom in both, and Guiding Palm's Cold and Lightning rows; Belmund's
Bane, Belmund's Bandolier, Reins of the Lord, Cradle of Blood, Penance, Sable
Edge and Pale Sovereign's Demand in Standard only. That a hidden slot means a
unique that no longer drops is a guess the data does not make, so the field is
named after the columns (`showIfEmpty`).

### Flavour text

A base names its row (`BaseItemTypes.FlavourText`); nothing links a unique to its
own. It joins by *id*: the `ItemVisualIdentity.Id` of the unique's art (`FourUniqueBodyStr14`)
equals a `FlavourText.Id`. Two wrinkles:

- Some ids carry a `_` suffix: `FourUniqueRing33_a` against `FourUniqueRing33`.
  Both sides are cut at the first underscore before comparing. That is the same
  join Path of Building uses. Some normalised ids occur more than once;
  the first row wins.
- The text uses CRLF line breaks. They are explicit
  line breaks, so the extractor splits on them and trims each line.

The table also holds ids that no unique uses (`KeybladeText`, quest fragments
like `AtziriFragment1_1`). Every output unique but Tabula Rasa and
Caged Mammoth has flavour text (1.0.1.2.2).

### The id and the name

`Words` has two names for a unique. `Text2` is the one the game shows; `Text`
is older or inner, the same since 0.5.5.4.2 while the game renamed the unique.
Path of Building names its uniques by `Text2` (its `Export/Scripts/flavourText.lua`:
"We use Text2 because Words.Text has "The Immortan" instead of "The Road
Warrior""). The extractor keys a unique by `Text`, the text
identifier of its row, and gives `Text2` as `name`. They differ for 12 of the 509 uniques on 1.0.0.5.3:

| `Text` (the id) | `Text2` (`name`) |
|---|---|
| The Immortan | The Road Warrior |
| Kingsguard | The Biting Gale |
| Husk of Dreams | Reverie |
| The Dancing Mirage | Vow of Naoma |
| Horns of Bynden | Horns of Brynden |
| Aerisvane's Wings | Pledge of Absolution |
| Brynabas | Byrnabas |
| Infernoclasp | Molten Tenet |
| Sekhema's Resolve Fire | Safrin's Resolve |
| Sekhema's Resolve Cold | Eshtera's Path |
| Sekhema's Resolve Lightning | Zaida's Longevity |
| Splinter of Loratta | Splinter of Lorrata |

No unique has an empty `Text2`, and no two share a `Text`, a `Text2` or a `HASH32`.
The look (`ItemVisualIdentity.Id`, a variant's `id`) is no identifier: Guiding Palm of
the Heart, of the Eye and of the Mind have the looks of Guiding Palm's variants. A `Words` table decoded
without the column stops the build (decode it again), and so does a unique
whose `Text2` is empty, naming its row.

### Shared names

Names are not unique: three uniques share theirs with a skill gem (`Requiem`,
`Briarpatch`, `Idle Hands`), and bases share theirs with other bases. The ids do not
clash: a base's is a path (`Metadata/Items/...`), a unique's a name.

## Icons

Both bases and uniques reach their icon through `ItemVisualIdentity.DDSFile`, a
direct DDS path under `Art/2DItems/`. Of the 5 372 output items there are 3 352
distinct icons: variants and bases share art.

| Directory under `Art/2DItems/` | Holds |
|---|---|
| `Armours`, `Weapons`, `Offhand` | gear; bases under `.../Basetypes/`, uniques under `.../Uniques/` |
| `Amulets`, `Rings`, `Belts`, `Quivers` | jewellery and accessories |
| `Flasks` | flasks (3-frame sheet, see below) |
| `Charms` | charms |
| `Jewels`, `Gems`, `Currency`, `Maps`, `Relics`, `QuestItems`, `Divination`, `Crafting`, `Effects` | everything else |

DDS decoding itself, including the uncompressed RGBA formats these icons use,
is covered in [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).

**Flask icons are a sheet.** A path under `/2DItems/Flasks/` is a horizontal
strip of three equal frames: the glass and cap (frame 0), a middle frame, and
the coloured liquid fill (frame 2). Compositing frame 2 over frame 0 gives the
icon seen in game. Charms and everything else are a single frame. The only
guard that separates a flask from a charm is the path, and the only guard that
makes a re-run a no-op is that the width is greater than the height.

The `ItemVisualIdentity.AOFile` column points to the drop model. Its path
identifies the base of a unique flask and the handedness of a unique sword,
axe or mace (see [Uniques](#uniques)).

## Pitfalls

- **An icon may not exist.** On 1.0.1.2.2 the art of Silver Wolves Heirloom
  (`.../OneHandSwords/Uniques/DomhansDespair.dds`) is not in the bundle index at
  all: the table row points at a path GGG did not ship. It shows up as `missing`
  in the icon report, not as an error.
- **A name is not an identity.** Uniques with several art rows collapse to one,
  some uniques share a name with a skill gem, and some 200 base names are used by
  more than one row. Nothing in the data says which row is "the" item. Their
  ids tell them apart: each is an entry of its own, and where gear bases of a
  name and item class differ (other implicits, granted skills, tags, defences
  or art), each lists the ids of all of them in `baseVariants`.
- **Uniques have no base.** `req`, `armour`, `weapon`, `spirit`, `dropLevel` and
  `tags` on a unique are empty because the game does not store them, not because
  the item has none. Treat them as unknown.
- **`ItemVisualIdentity` is not equipment-only.** A visual identity does not
  mean "wearable". Filter on the class if you want gear.
- **Mod domain is partly unmapped.** A `ModDomain` of 41 has no name here
  (dat-schema's `MERCENARY` is PoE1's): no mod is of it, and it is simply set on
  rows the extractor treats as having no domain.
- **Charms look like flasks.** Same mod domain, same generic tags; the class
  (`UtilityFlask`) tells them apart.
- **Row indexes shift.** Every `BaseItemType` and every `...Key` is a row index.
  Inserting a row in `BaseItemTypes` renumbers everything after it. Never store
  an index across patches, store the `Id`.
- **Renamed columns and rows that grew.** A table can grow wider than
  dat-schema describes after a patch until dat-schema catches up. See
  [Tables](../poe2-ggpk/DATA.md#tables) in the shared basics.
- **Placeholders are marked more than one way.** Filtering on `[DNT]` alone
  lets the `[DNT-UNUSED]` bases through; match the `[DNT` prefix.

## How this was verified

- Every table's row count and column set read from the decoded JSON for 1.0.0.2.
- "Vaal Cuirass" (base) and "Kaom's Heart" (unique) followed through every join
  above, ending at the DDS path.
- The extractor's own output (`.golden-fixtures/data/items.json`) compared with
  the tables: 4 863 normal items and 509 unique ones; 7 unique flasks, split 3
  life and 4 mana; the three name clashes; the 25 populated stash categories;
  508 of 509 uniques with flavour text.
- Per-class coverage of `ArmourTypes`, `ShieldTypes`, `WeaponTypes` and
  `ItemSpirit` counted by joining each table's `BaseItemType` to
  `BaseItemTypes.ItemClass`; no table has a duplicate or null key.
- The base tag lists were validated 1:1 against Path of Building's own base
  tags for every base (an optional test in the package).
