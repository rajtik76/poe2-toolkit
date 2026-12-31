# Gems: where the data lives

This is a map of the Path of Exile 2 game data behind skill, support and meta
gems: which tables and files hold it, what the columns mean, how they join,
where the art is, and the traps along the way. It describes the game's side of
the contract; the [README](README.md) describes what this package builds from
it.

Checked against patch **1.0.0.2** (2026-12-11) by following real gems through
every join in the decoded tables (see
[How this was verified](#how-this-was-verified)). Row counts below are from that
patch and will drift.

Three things are not repeated here because they are documented elsewhere:

- the container: how the patch CDN, bundles and the bundle index work, see the
  [Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
  page of the ggpk.discussion wiki;
- the column layout of every table, see
  [dat-schema](https://github.com/poe-tool-dev/dat-schema). This document says
  what the columns *mean* and how the tables connect, which dat-schema does not;
- the topics every extractor shares (file paths and the bundle index, the `.csd`
  stat description format with its `include` and fallback chain, DDS decoding,
  the `art/uiimages1.txt` sprite index), see [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md).
  Below, only what is specific to gems is said about them.

## At a glance

```mermaid
flowchart LR
    gem["<b>SkillGems</b><br/>one row per gem item"]
    item["<b>BaseItemTypes</b><br/>name and id"]
    effect["<b>GemEffects, GrantedEffects</b><br/>what the gem does"]
    text["<b>ActiveSkills, SupportGems</b><br/>text and icon"]
    levels["<b>Per-level tables</b><br/>cost, stats, requirements"]
    desc["<b>Stat text</b><br/>Stats + .csd files"]
    art["<b>Art</b><br/>skill icon, hover image"]

    gem --> item
    gem --> effect
    effect --> text
    effect --> levels
    levels --> desc
    text --> art
    gem --> art
```

A gem is not one row. The item the player holds is a `SkillGems` row; what it
does lives in `GrantedEffects` (reached through `GemEffects`); the name comes
from the item, the description and icon from `ActiveSkills` (or, for a support,
from `GemEffects` and `SupportGems`), and everything that depends on the gem
level from three more tables. Foreign keys between tables are row indexes, not
ids. The extractor keys its output by
`BaseItemTypes.Id` (`Metadata/Items/Gems/SkillGemIceNova`), whole, as Path of Building does. The
folder (`Metadata/Items/Gems/`, `Metadata/Items/Gem/`, `Metadata/items/Gems/`) differs from gem to
gem, so no part of the id stands for it.

## Sources

| Source | Kind | Used for |
|---|---|---|
| `SkillGems` | table | one row per gem item: kind, colour, attribute weights, level, hover art |
| `BaseItemTypes` | table | the gem's `Id` (the output key and `itemId`) and `Name` |
| `GemEffects` | table | the gem's effect, tags, support description |
| `GemTags` | table | tag ids and display names |
| `GrantedEffects` | table | the skill or support behind a gem: cast time, stat sets |
| `ActiveSkills` | table | skill name, description, icon, stat description file |
| `SupportGems` | table | a support gem's icon, lineage flag and families |
| `SupportGemSocketedVisualIdentity` | table | the art a lineage support shows in a socket |
| `Metadata/Items/Gems/*.it` | files | the gems' item templates: how many supports a skill takes |
| `KalguuranSupportGemLimitPerLevel` | table | how many Kalguuran supports a character may socket, by level |
| `GrantedSkillSocketNumbers` | table | how many support sockets a granted skill has, by the skill's level |
| `FlavourText` | table | a support's flavour text, by `SupportGems.FlavourText` |
| `SupportGemFamily` | table | support families: id and the name the game shows |
| `ActiveSkillWeaponRequirement` | table | the weapons a skill needs: classes, and the game's text for some |
| `WieldableClasses` | table | a weapon class, pointing at its item class |
| `ItemClasses`, `ItemClassCategories` | tables | an item class's id and the category name a requirement shows |
| `ClientStrings` | table | the game's own text of a weapon requirement ("Any Melee Martial Weapon") |
| `GrantedEffectsPerLevel` | table | cost, attack time, cooldown, reservation per gem level |
| `GrantedEffectStatSets` | table | a stat set's constant stats, flags, label |
| `GrantedEffectStatSetsPerLevel` | table | a stat set's values per gem level, crit chances |
| `GrantedEffectQualityStats` | table | quality bonuses |
| `GrantedEffectLabels` | table | names of the extra stat sets ("Cold-Infused") |
| `ItemExperiencePerLevel` | table | gem level to required character level |
| `Stats` | table | stat ids behind every stat column |
| `Data/StatDescriptions/specific_skill_stat_descriptions/...` | `.csd` text | a skill's own stat wording |
| `Data/StatDescriptions/skill_stat_descriptions.csd` | `.csd` text | the shared skill file the specific ones include |
| `Data/StatDescriptions/gem_stat_descriptions.csd`, `meta_gem_stat_descriptions.csd` | `.csd` text | stat wording for supports and for meta gems |
| `art/uiimages1.txt` | text | UI sprite name to DDS file and rectangle (hover art) |
| `PassiveSkills` | table | `GrantedSkill`: a skill a passive grants, see [How a player gets a gem](#how-a-player-gets-a-gem); `Ascendancy`: whose passive it is |
| `Ascendancy` | table | the id and name of the ascendancy that grants a skill |
| `ModGrantedSkills` | table | a mod and the skill it grants |
| `ItemInherentSkills` | table | an item base and the skills it has of its own |
| `CharacterSkillDisplayMods` | table | a base's implicit and the skill it grants |
| `CharacterMeleeSkills` | table | a weapon pair and its default attacks |
| `Expedition2Recipes` | table | a Kalguuran Remnant recipe and its reward |

Tables are `Data/Balance/<Name>.datc64`. The exact columns the extractor reads
are its `GGPK_COLUMNS`.

## The join chain: from item to effect

```mermaid
flowchart LR
    gem["SkillGems"]
    item["BaseItemTypes"]
    effect["GemEffects"]
    granted["GrantedEffects"]
    active["ActiveSkills"]

    gem -- BaseItemType --> item
    gem -- "GemEffects[0]" --> effect
    effect -- GrantedEffect --> granted
    granted -- ActiveSkill --> active
```

`SkillGems` columns:

| Column | Meaning |
|---|---|
| `BaseItemType` | the gem item; its `Id` is `Metadata/Items/Gems/SkillGemIceNova`, its `Name` the display name |
| `GemType` | `0` active, `1` support, `2` meta (dat-schema's `GemTypes`). Counts: 697, 739, 56 |
| `GemColour` | `1` red (Strength), `2` green (Dexterity), `3` blue (Intelligence), `4` white (any) |
| `StrengthRequirementPercent`, `DexterityRequirementPercent`, `IntelligenceRequirementPercent` | the gem's attribute weights, as a percentage (Arc: 0, 0, 100) |
| `MinLevelReq` | lowest character level at the first gem level (Arc: 15). A separate number from the per-level curve below |
| `GemEffects` | list of `GemEffects` rows. Every row holds exactly one, so the extractor reads the first |
| `ItemExperienceType` | which `ItemExperiencePerLevel` ladder the gem levels on, see [Requirements](#requirements-and-the-level-curve) |
| `UI_Image` | hover background art, see [Art](#art) |
| `CraftingLevel` | the gem's tier, the lowest level of an uncut gem that makes it (5 for Arc; poe2db's tooltip shows it, the game's does not), which Path of Building reads as `Tier`: dat-schema's name for the column is off. 0 for none |
| `Tier` | `0` to `3`: dat-schema's name, but not the gem's tier (Path of Building reads it as `SupportTier`). Not used |

`GemEffects`, the columns that matter:

| Column | Meaning |
|---|---|
| `GrantedEffect` | the `GrantedEffects` row |
| `GemTags` | list of `GemTags` rows, e.g. Arc: `intelligence`, `grants_active_skill`, `spell`, `projectile`, `lightning`, `chaining`, `repeatable` |
| `SupportText` | a support gem's description. Empty on active gems |
| `BaseItemType` | row in `BaseItemTypes`: the gem's item, whose `Id` is the gem's identifier (`itemId`) and whose number `HASH32` is given as `hash`, for information |
| `Name`, `SupportName` | `Name` is empty on every row in 1.0.0.2, `SupportName` on all but 3 (Burning Inscription, Bone Shrapnel Explosion, Bone Spire). The name is `BaseItemTypes.Name`, not these |

`GemTags.Name` carries GGG markup (`[AoESkill|AoE]`, `[Chain|Chaining]`); a few
tags have an empty name and a few have a plain one without brackets (`Cast`,
`Vaal`). Stripping the markup and dropping empty names is what leaves Arc with
five visible tags.

`GrantedEffects`:

| Column | Meaning |
|---|---|
| `IsSupport` | true for a support effect. Agrees with `GemType == 1` on every live gem |
| `ActiveSkill` | the `ActiveSkills` row; null on a support |
| `CastTime` | milliseconds, used for spells |
| `StatSet` | the first `GrantedEffectStatSets` row |
| `AdditionalStatSets` | further stat sets (Ice Nova has two: a hidden "on Frostbolt" one and "Cold-Infused") |

`ActiveSkills`:

| Column | Meaning |
|---|---|
| `DisplayedName`, `Description` | the skill's name and text (with markup). A gem's own name still comes from `BaseItemTypes` |
| `Icon_DDSFile` | the skill icon, a direct DDS path |
| `StatDescription` | the `.csd` file that words this skill's stats |
| `GrantedEffect` | a string id pointing back to `GrantedEffects.Id`. The extractor goes the other way, through `GrantedEffects.ActiveSkill` |

`ActiveSkills` has some 1 400 rows while over 9 000 `GrantedEffects` rows point at
one, so the two tables are far from one to one; always enter through
the gem.

**What counts as a released gem.** `SkillGems` also holds content that never
shipped. The extractor drops a row whose item `Name` matches `[DNT`, is
`Coming Soon` or `Removed Skill`, or starts with `Playtest `. In 1.0.0.2 that is
143 of 1 492 rows (94 `[DNT...]`, 45 `Coming Soon`, 3 `Playtest`, 1
`Removed Skill`), leaving **1 349**: 592 active, 708 support, 49 spirit. Their
last id segments are unique, so keying by it loses nothing today.

**Support text versus active text.** A support's description is
`GemEffects.SupportText`; an active or spirit gem's is
`ActiveSkills.Description`. 15 live gems have none and come out with a null
description (for example "Spinning Inferno", "Cast on Death", "Chance to
Freeze"). 29 texts end in a space and one starts with one; the extractor trims
them (Path of Building keeps the space in its data).

**Meta gems.** `GemType 2` is the meta gems (Cast on Critical, Cast on Shock,
Blasphemy): all 56 are of the item class `Meta Skill Gem`, and no other gem is.
Their tags include `meta` (`GemTags.Id`) on 52 of them. `type` gives them as
`meta`, `kind` as `spirit`, its first name for them. They are not the persistent
gems: 46 of them have the tag `persistent`, as 165 active gems do. A meta gem's
effect is not a support (`IsSupport` false) and it has an `ActiveSkill` like any
active gem, so it renders through `ActiveSkills.StatDescription`.

## Per-level data

Three tables vary by gem level. They key on different things, which is the
main trap here.

```mermaid
flowchart LR
    granted["GrantedEffects"]
    perlevel["GrantedEffectsPerLevel<br/>cost, cooldown, reservation, attack time"]
    set["GrantedEffectStatSets<br/>constants, flags, label"]
    setlevel["GrantedEffectStatSetsPerLevel<br/>values, crit chances"]

    perlevel -- GrantedEffect --> granted
    granted -- "StatSet,<br/>AdditionalStatSets" --> set
    setlevel -- StatSet --> set
```

`GrantedEffectsPerLevel` is keyed by the **granted effect** and holds the
resource side:

| Column | Meaning |
|---|---|
| `GrantedEffect`, `Level` | the effect row and the gem level (1 to 40 for 644 live gems, one row for 696) |
| `CostAmounts` | the costs, one per entry of `GrantedEffects.CostTypes`, in the same order (Arc: 8 Mana at level 1, 494 at level 40) |
| `CostMultiplier`, `ReservationMultiplier` | a support's multipliers in percent, 100 for none (Acceleration: cost 120) |
| `AttackTime` | milliseconds. Nonzero for attack skills, 0 for spells |
| `AdditionalAttackTime` | milliseconds an attack takes beyond its weapon's, 0 for none (Rolling Slam 1000). dat-schema leaves it unnamed; ggpk names it, after Path of Building |
| `AttackSpeedMultiplier` | an attack's speed against its weapon, in percent over 100: -20 is 80% of base, 0 for none |
| `Cooldown` | milliseconds, 0 for none |
| `StoredUses` | how many uses of its cooldown a skill stores, 0 for none. 24 live gems store more than one (the grenades 3) |
| `Reservation` | a flat Spirit reservation, 0 for none. A percentage (a Companion's) comes from the bound monster, not from here |
| `ActorLevel` | a float (Arc level 2 is 3.452), not the character level a player needs, which the experience ladder gives. Used, rounded down, only where the ladder has none (Pinnacle of Power 60) |

What each cost is paid in comes from `GrantedEffects.CostTypes`, a list into
`CostTypes`: its `Id` (`Mana`, `Life`, `Rage`, `ManaPercent`,
`ManaPerMinute`, ...), the game's `FormatText` (`{0} Mana`,
`{0} Mana per second`) and a `Divisor` the amount is divided by (60 for a
per-minute cost, which the text shows per second). 14 skills in 1.0.0.2 pay two
resources at once (Volcano: Mana and Mana per second). The game shows
every cost type a skill lists, 0 too: Raise Shield's "0 Mana, 0 Mana per second".

`GrantedEffectStatSetsPerLevel` is keyed by the **stat set** and the column
`GemLevel`:

| Column | Meaning |
|---|---|
| `StatSet`, `GemLevel` | the set row and the gem level |
| `SpellCritChance`, `AttackCritChance` | hundredths of a percent (Ice Nova level 1: `1200`, shown as 12) |
| `FloatStats` + `BaseResolvedValues` | stat rows and their values at this level, paired by position. Arc level 1: `spell_minimum_base_lightning_damage` and `..._maximum_...` with 1 and 20 |
| `AdditionalStats` + `AdditionalStatsValues` | more stat rows and values, same pairing (Arc: `number_of_chains`, 5) |
| `AdditionalFlags` | stats that are on at this level, value 1 |
| `BaseMultiplier` | an attack's damage against its weapon, in hundredths of a percent over 100%: 11200 is 212% of base, 0 for none |

`GrantedEffectStatSets` holds what does not change with level:

| Column | Meaning |
|---|---|
| `ConstantStats` + `ConstantStatsValues` | fixed stats and values (Arc: `shock_effect_+%`, 50) |
| `ImplicitStats` | flag stats that always hold, value 1 (Arc: `base_is_projectile`, `is_source_of_chaining_lightning_damage`, ...) |
| `IgnoredStats` | on a later set: first-set stats it does not inherit. In the game (1.0.1.2.2) the later tabs of Rolling Slam, Earthshatter, Earthquake and Supercharged Slam show none of the inherited lines, those of ten other skills do, other Slams (Forge Hammer, Vaulting Impact, Furious Slam) among them: no column found, unnamed ones too, tells them apart |
| `Label` | a `GrantedEffectLabels` row, null on a plain first set |

`GrantedEffectLabels.Text` names an extra set ("Cold-Infused"); a label whose
`Id` is `Hidden` marks an internal set that the tooltip skips.

To get a gem's stat lines at a level, the extractor builds one stat id to value
map per set: per-level float and additional stats, then flags at 1 (only if not
already set), then constants. A later set starts from the first set's stats and
removes its `IgnoredStats`, as Path of Building does. The map is then rendered
through the set's description scope. Lines come out in description-file order,
not in column order.

The `FloatStatsValues`, `StatInterpolations` and `InterpolationBases` columns of
`GrantedEffectStatSetsPerLevel` are not read; `BaseResolvedValues` already holds
the resolved numbers.

### Cast time

`GrantedEffects.CastTime` is a flat value for spells; `AttackTime` per level
overrides it when nonzero. Both are milliseconds.

### Attack data

An attack's tooltip shows how it scales its weapon. Path of Building reads four
columns for it (`Export/Scripts/skills.lua`) and shows them on a gem tagged
`attack` (`Classes/GemTooltip.lua`):

| Field | Column | Shown as |
|---|---|---|
| `attackSpeed` | `GrantedEffectsPerLevel.AttackSpeedMultiplier` | "Attack Speed: (100 + value)% of base" |
| `attackTime` | `GrantedEffectsPerLevel.AttackTime` | "Attack Time: value / 1000 sec" |
| `addedAttackTime` | `GrantedEffectsPerLevel.AdditionalAttackTime` | "Added Attack Time: +(value / 1000)s" |
| `attackDamage` | `GrantedEffectStatSetsPerLevel.BaseMultiplier` | "Attack Damage: (100 + value / 100)% of base" |

In 1.0.0.3.3, 5 963 of 50 012 per-level rows have an attack speed, 804 an
attack time and 22 458 of 60 229 stat-set rows a base multiplier. Leap Slam at
level 9: `BaseMultiplier` 11200, 212% of base; Shield Charge at level 9: 55%,
an attack time of 0.6 s, and its Collision set 131%.

Over a level range Path of Building shows each of these as `(first-last)`
(`valueOrRange` in `Classes/GemTooltip.lua`, with cooldown, stored uses,
Spirit reservation, crit chance and costs), and the extractor gives them on
`range`, each from the first level and the last.

A later stat set has a `BaseMultiplier` of its own.
`GrantedEffectStatSets.UseSetAttackMulti` says how it counts: on, it is the set's
whole attack damage (Forge Hammer at level 13: 410% with its Impact, 155% with its
Fissures); off, it adds to the first set's (Vaulting Impact at level 13: 23000, 330%,
and 6000 more for its Vs Dazed, 390%; Charged Slash's Readied Spin, 144% and 188%). Both
as in the game (1.0.1.2.2). Path of Building's comment says the same, its code and poe2db
show the set's own value either way.

A later set may have fewer rows than the skill has levels: one of level 1 holds for all
of them (Vs Dazed again, Falling Thunder's Projectile).

A later set with no label is no tab in the game (Earthrend's second), and is left out as a
`Hidden` one is.

## Stat text: which `.csd` file a gem uses

Stat ids come from the `Stats` table (`Stats.Id`); their English wording comes
from `.csd` files, parsed and rendered by `@poe2-toolkit/ggpk` (see
[`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md) for the format and the include
chain). What is specific to gems is *which file*:

| Gem | Scope for stat set `k` |
|---|---|
| active or spirit | `ActiveSkills.StatDescription`, with `statset_0` in the path replaced by `statset_k` |
| support | `Data/StatDescriptions/gem_stat_descriptions.csd` |
| support effect carrying the `meta` tag | `Data/StatDescriptions/meta_gem_stat_descriptions.csd` (no live gem takes this branch in 1.0.0.2) |

`ActiveSkills.StatDescription` points at a skill-specific file in most cases
(`.../specific_skill_stat_descriptions/firebolt.csd`) and at the shared
`skill_stat_descriptions.csd` otherwise.
Skills with several stat sets give a `.../ice_nova/statset_0.csd` path, and the
sibling files `statset_1.csd`, `statset_2.csd` hold the wording of the other
sets. 103 of the 641 live active and spirit gems use a `statset_0` path. If the
numbered file does not exist, the extractor falls back to the path as written.

A scope is a chain: the file, then the files it includes (the include and
fallback rules are in the shared document). Lines come out in the game's
order, included files first. A stat that the chain never describes, or one it
marks `no_description`, produces no line, which is how internal stats stay out
of the tooltip. A set labelled `Hidden` is skipped in the output but still
counts when numbering `statset_k`.

## Quality

`GrantedEffectQualityStats` has at most one row per granted effect.

| Column | Meaning |
|---|---|
| `GrantedEffect` | the effect |
| `Stats` + `StatsValuesPermille` | bonus stats and their value **per 1 quality, in thousandths** (Arc: `number_of_chains`, 100) |
| `ApplyToStatSets` | which sets the bonus belongs to; empty means every set (`qualityRange` writes it once, by the first set that describes it) |
| `AltStats`, `AltStatValuesPermille`, `AltApplyToStatSets` | the alternate quality (Gemling). Not read |

The most a gem takes is its item template's `Quality { max_quality }`: 20
(`abstractskillgem.it`), 0 on a support (`supportskillgem.it`). A corrupted gem reaches 23,
which no table says.

At quality 20 the bonus is `trunc(permille × 20 / 1000)`: Arc gets 2 chains
(`100 × 20 / 1000`), Ice Nova's `1000` gives 20 (% more damage against chilled
enemies). Each bonus stat is rendered on its own with the quality flag set, in
the scope of the first set it applies to. Supports have no quality bonus in
the extractor even if a row exists.

That scope does not always describe the stat. In 1.0.0.2, 33 skill gems have a
bonus their first set's file never words:

| Where the wording is | Gems | Example |
|---|---|---|
| another set's `statset_N` file | 8 | Blade Vortex: `blade_vortex_maximum_number_of_hits_per_blade` only in `statset_1.csd` (the Blades set) |
| only the file of a skill the gem grants (`GemEffects.AdditionalGrantedEffects`) | 1 | Arcane Parry: the mana leech only in `arcane_parry_explosion.csd` |
| nowhere, or hidden by `no_description` | 24 | `dummy_stat_display_nothing` on most; Molten Crash hides `base_skill_effect_duration` |

The extractor tries the applied sets first, then the gem's other sets in order,
leaving out sets labelled `Hidden` (not on the tooltip), and takes the first
scope that knows the stat, even one that hides it. The
eight gain their line; it is the one poe2db shows in that set, and Path of
Building, which adds a quality bonus to every set's stats
(`calcLib.buildSkillInstanceStats`), shows it there at 20 quality. Its 0-20
range (`GemTooltip.lua`, `addQualityRangeInfo`) looks only at the first set
and drops it. Arcane Parry's bonus stays out: Path of Building gives the
granted explosion no quality, and poe2db shows the bonus as a bare stat id.

A bonus's line is the one its description block gives for the bonus alone, the
block's other stats at 0, which is how GGG writes many quality lines: Detonate
Dead's block lists its radius with a flag,
`quality_display_active_skill_base_area_of_effect_radius_is_gem`, and words the
radius `"{0:+d} metres to explosion radius"` when the flag is 0, `"Explosion
radius is {0} metres"` when it is set (49 skills have such a wording, poe2db
shows it). A few blocks have no line for the bonus alone and still show the
other stat: Arctic Armour's `"Gains a Stage every {0} seconds, up to a maximum
of {1} Stages"` pairs the seconds of the skill's level with the stages quality
adds. There the extractor fills the other stat with its value at the level
(four skills in 1.0.0.3.3: Arctic Armour, Self Sacrifice, Plague Bearer, Stone
Ward); Path of Building renders the bonus alone and prints 0. So the quality
lines are given per level, and the gem's own are those of its natural max
level. `blockStats` from `@poe2-toolkit/ggpk` gives the block's other stats,
and `renderBlock`'s `selectBy` keeps the game's pick while the values are
filled.

## Further granted skills

A gem can grant more than its main skill: `GemEffects.AdditionalGrantedEffects`
lists further `GrantedEffects` rows. In 1.0.0.3.3, 263 gems grant 297 of them:
Arcane Parry its Arcane Wave, Pounce a support it applies to itself, Predator's
Mark and Summon Wolf. Each is a granted effect like the main one, with its own
stat sets, per-level rows and quality, so the extractor scales it the same way.
A granted support (45 of the 297) has no `ActiveSkill`: no name, no description, and
its stats render through `gem_stat_descriptions.csd`.

`GemEffects.GrantedEffectDisplayOrder` (set on some 40 rows, of gems that list their
skills in another order than they come) is the order the game lists the
skills in, as indexes into the main skill (0) followed by the further ones.
Path of Building (`Modules/Data.lua`) takes the listed skills first and the
rest after them in order: Black Powder Blitz lists `[1]`, its Black Powder Blitz
skill before the reservation buff that is the main effect; Pounce lists
`[0, 2, 3]`, so its support comes last. The extractor resolves it the same way
into `displayOrder`, every skill once.

Path of Building adds two fixes of its own: the Barbs supports grant a skill no
table links, and a "Command" skill's name is replaced. Both are hand-kept, so
the extractor has neither.

## Support families

`SupportGems.Family` is a list into `SupportGemFamily` (`Id`, and `Text`, the
name the game shows). In 1.0.0.3.3, 700 of 708 live supports have at least one
family and 8 have two (Expand: Seal and Increased Area of Effect). No skill gem
has one.

Supports of one family do not stack on a skill: the game applies one. Path of
Building (`Modules/CalcSetup.lua`, `addBestSupport`) treats two supports as
rivals when they share any family and keeps the one socketed later. Its tooltip
shows the families' names as "Category: ...".

## Support sockets

How many supports a skill gem takes is in no table: it is in the gem's item
template, the text file `BaseItemTypes.InheritsFrom` names (see item-extractor's
[Item templates](../poe2-item-extractor/DATA.md#item-templates)). Gems have
three:

| Template under `Metadata/Items/Gems/` | `Sockets { socket_info }` |
|---|---|
| `ActiveSkillGem`, `MetaSkillGem` | `2:0:100 3:5:30 4:30:5 5:50:1 6:9999:1` |
| `SupportSkillGem` | none |

An entry is `sockets:level:weight`, and level `9999` never rolls, so a skill has
2 to 5 support sockets.

### What a character may socket

The limits are in the game's texts, but for one table:

| Rule | Where the game says it |
|---|---|
| no two supports of one category in a skill | `KeywordPopups.SupportGemCategory`, `SupportGems.Family` |
| one copy of a lineage support over all skills | `KeywordPopups.LineageSupports`; the stat `lineage_support_gem_limit_+` adds more, "in different skills" |
| 5 points of an attribute per support | `ClientStrings.SupportGemCountInfoPopup`, see [requirements](#requirements-and-the-level-curve) |
| a separate limit of Kalguuran supports | `KalguuranSupportGemLimitPerLevel` (`Level`, `SupportCount`): 1 from level 1, 2 from 17, 3 from 33, 4 from 45, 5 from 65, 6 from 80; `KeywordPopups.KalguuranSupportGemLimit` words the same |

No column says a support is Kalguuran. The seven are the ones crafted from
Remnants (`Expedition2Recipes`), and the unnamed `SupportGems` column 1 is 0 on
just those among the live supports.

### Support sockets of a granted skill

A Jeweller's Orb sets a skill gem to 3, 4 or 5 sockets. It does nothing to a skill an
item or an ascendancy grants: "Item and Ascendancy Skill socket number only increases
with item or player level" (`ClientStrings.ItemErrorJewellersOrbInGrantedSkills`). The
numbers are `GrantedSkillSocketNumbers` (`Level`, `Sockets`): 2 from level 1, 3 from 10,
4 from 15, 5 from 20.

No column says whose `Level` it is. For an ascendancy's skill it is the skill's: in the game
Exsanguinate and Life Remnants of a level 33 character are level 9 and have 2 sockets, where
the character's level would give 5; of a level 55 character level 13 and 3 sockets, also with
three levels more from bonuses. For an item's it is the highest the item allows: Unleash and
Eternal Screams of a staff that says "(Max Level 18)" have 4 on the same level 55 character,
who has them at 13.

No table says which level an ascendancy's skill has either. Path of Building takes the
highest one whose required level (`ItemExperiencePerLevel`) the character has, and the
same two characters agree: 9 needs level 31, 10 needs 36, 13 needs 52, 14 needs 58. An item's skill has the
level its "Grants Skill" line says.

## Skill types and support rules

Which skills a support can support is decided by skill types. `ActiveSkillType`
is a list of them (320 rows in 1.0.0.3.3, named by `Id`: `Attack`, `Hit`,
`Projectile`), and three of its rows are operators, `AND`, `OR` and `NOT`.

A skill's types are `ActiveSkills.ActiveSkillTypes`, and the types of the
minions it makes `ActiveSkills.MinionActiveSkillTypes` (69 skills). A support's
rule is on its `GrantedEffects` row:

| Column | What it is |
| --- | --- |
| `AllowedActiveSkillTypes` | the types the skill needs (747 of 785 supports; 203 use operators) |
| `ExcludedActiveSkillTypes` | the types that rule a skill out (319; 69 use operators) |
| `AddedActiveSkillTypes` | types the support gives the skill (157) |
| `AddedMinionActiveSkillTypes` | types it gives the skill's minions (1) |
| `SupportsGemsOnly` | no skill an item grants (none in 1.0.0.3.3) |
| `IgnoreMinionTypes` | the needed types are read on the skill alone (196) |
| `CannotBeSupported` | on a skill: no support applies (18 granted effects) |

The two type lists are postfix expressions: a type pushes whether the skill has
it, `AND` and `OR` combine the last two values, `NOT` turns the last one over,
and the rule holds when any value left holds. Plain types side by side mean any
of them. Prolonged Duration III excludes `Cooldown, SupportedByDurationThree,
NOT, AND, UsedByProxy, ...`: a skill with a cooldown it did not add itself, or
one used by a proxy, and so on. Path of Building evaluates them this way in
`calcLib.doesTypeExpressionMatch` and checks a support in
`calcLib.canGrantedEffectSupportActiveSkill` (`Modules/CalcTools.lua`): not a
skill that cannot be supported, not an excluded one (its own types only), then
the needed types on the skill and its minions unless `IgnoreMinionTypes`. Its
export (`Export/Scripts/skills.lua`) reads the same columns, as
`requireSkillTypes`, `excludeSkillTypes` and `addSkillTypes`.

Two things widen the check beyond one gem's row, and the game's panel shows
both (1.0.0.4.3, Potent Exposure): a further skill the gem grants is checked on
its own (Wind Dancer is not supported, its Gale Force is), and so is a skill a
socketed support grants (Charged Mark grants a triggered Spell Hit with an
empty `DisplayedName`, which lists Freezing Mark as supportable through it).
The types a socketed support adds can let another support apply; Path of
Building retries the supports until none is left that applies
(`Modules/CalcActiveSkill.lua`), so their order does not matter.

## Weapon requirements

`ActiveSkills.WeaponRequirements` points at an `ActiveSkillWeaponRequirement`
row (64 in 1.0.0.3.3). Its `WieldableClasses` lists `WieldableClasses` rows,
each pointing at an `ItemClasses` row: the item classes the skill works with.
Some rows also point at a `ClientStrings` row, the game's own wording ("Any Melee
[MartialWeapon|Martial Weapon]").

The text after "Requires:" is that wording where there is one, otherwise the
category names of the classes (`ItemClasses.ItemClassCategory` ->
`ItemClassCategories.Text`, "[Mace|One Hand Mace]"), joined: "One Hand Mace,
Two Hand Mace". A few classes have no category (`Nothing`, the thrown axes and
shield, `Any`), and are left out of the text.

Path of Building keeps a map of its own (`weaponClassMap` in
`Export/Scripts/skills.lua`) from item class to its weapon types and drops every
class not in it: wands, staves, sceptres, foci, quivers, shields and traps. The
extractor keeps every class the data lists, so 277 gems carry a requirement where
Path of Building has 249.

## How a player gets a gem

No column says a gem can be obtained. Each way to get one is its own table,
and a gem none of them reaches is one the game no longer gives. Counts from
patch 1.0.0.3.3:

| Route (`Gem.origins`) | Where | Joins to the gem by |
|---|---|---|
| `uncut` | `SkillGems.CraftingTypes` non-empty | the row itself |
| `lineage` | `SupportGems.IsLineage` | `SupportGems.SkillGem` |
| `passive` | `PassiveSkills.GrantedSkill` | a `SkillGems` row |
| `itemMod` | `ModGrantedSkills`: `Mod`, `Skill` | `Skill`, a `SkillGems` row |
| `itemBase` | `ItemInherentSkills`: `BaseItemType`, `SkillsGranted` | `SkillsGranted`, `SkillGems` rows |
| `itemBase` | `CharacterSkillDisplayMods`: `Mod`, an implicit of bases, and `SkillGem` | `SkillGem`, a `SkillGems` row: Parry on a Parrying Dagger, Flourished and Balanced Longsword, Raise Shield on shields, Spear Throw on spears |
| `weapon` | `CharacterMeleeSkills`: `MainHand`, `OffHand`, `SkillGems` | `SkillGems` |
| `remnant` | `Expedition2Recipes.Reward` (324 recipes, 51 give a gem) | the reward's `BaseItemTypes` row = `SkillGems.BaseItemType` |
| `fromGem` | `SkillGems.BaseSkillGem` | the row itself: "Spectre: {0}" points at Bind Spectre |

`Gem.ascendancies` follows `PassiveSkills.Ascendancy` of the granting passive to
`Ascendancy` (`Id`, `Name`). In 1.0.0.5.3 every passive that grants a skill is an
ascendancy's, and no skill has two released ones. Rows with `Disabled` or a
"[DNT-UNUSED] ..." name are ascendancies the game has not released. A variant
(`BaseAscendancy`: Abyssal Lich of Lich) has the skills of its own passives only; the
passives it shares with its base grant none in this patch. Three of the Knight's
passives are in the table but not in the tree's graph: Engagement Training (40226),
Defensive Training (40002) and Mastery Training (29718), which grant the squire's commands.

`CharacterMeleeSkills` holds a weapon pair per row: `MainHand` and `OffHand`
are `WieldableClasses` rows, each pointing at an `ItemClasses` row, where `Any`
(anything in that hand) and `Unarmed` (an empty one) are rows of their own.
One attack has one gem per weapon set, and only the pairs tell them apart:
`Metadata/Items/Gem/SkillGemPlayerDefaultClaw` is `Claw` + `Any` and `Unarmed` + `Claw`,
`Metadata/Items/Gem/SkillGemPlayerDefaultClawClaw` is `Claw` + `Claw`; `...1HSword` takes a free
off hand (`One Hand Sword` + `Unarmed`), `...SwordShield` anything else
(`One Hand Sword` + `Any`). `Gem.weaponPairs` lists them.

`Mods.GrantedEffectsPerLevel` also points at skills, but reaches only 12; the
skills unique items grant come through `ModGrantedSkills`.

**Retired gems.** 1.0 retired a number of supports (poe2db: "Bleed I, II,
III, and IV: Can no longer be obtained", the same for Armour Break and
Upwelling) and renamed the old Fire, Cold and Lightning Penetration
"Elemental Penetration" beside the new gem of that name. All of them keep
their `SkillGems` row with an empty `CraftingTypes`. Checked against the uncut
support gem's list in the game: Elemental Penetration
(`Metadata/Items/Gems/SupportGemElementalPenetration`, `CraftingTypes` [7]) is in it; Ballistics,
Ancestral Aid, Daze and the old penetration gems (`CraftingTypes` empty) are
not. A character may still hold one from before (Ballistics was socketed on
the character checked).

**Path of Building is no yardstick here.** Its `Data/Gems.lua` keeps retired
gems so old builds load: 90 of its 1 247 gems have no route, nearly all of them
supports with an empty `CraftingTypes`. Eleven skill and meta gems among them
are unexplained (Shield Throw,
Grenade, Cast on Melee Kill and Stun, Dead Ringer, ...): retired, or a route
not found yet.

## Requirements and the level curve

Two different things are called a requirement.

**Attribute weights** are static: `SkillGems.*RequirementPercent`. A gem is
"100% Intelligence" or a mix.

**The curve** gives, per gem level, the character level a player needs and the
attribute points that implies:

```mermaid
flowchart LR
    gem["SkillGems<br/>ItemExperienceType"]
    exp["ItemExperiencePerLevel<br/>ItemCurrentLevel to Level"]
    perlevel["GrantedEffectsPerLevel<br/>Level"]

    gem -- ItemExperienceType --> exp
    perlevel -- "Level = ItemCurrentLevel" --> exp
```

| Column | Meaning |
|---|---|
| `ItemExperienceType` | a ladder id (0 to 47) |
| `ItemCurrentLevel` | the gem level, from 1 |
| `Level` | the character level needed for it |

The ladder most gems use is type `0`, of 20 rows: gem levels
1 to 20 need character levels `0, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52,
58, 64, 66, 72, 78, 84, 90`. Type `17` (most supports)
has one row with `Level` 0, so those gems have no level requirement from it.
The other ladders are short (1 to 10 rows) and serve a handful of gems each;
types 1 to 30 hold `Level` 0 throughout, types 32 to 45 one row each with
`Level` 3 up to 64.

A ladder's levels are its rows' `ItemCurrentLevel`, not their count: types 31 to 46 are
`FixedLevel1` to `FixedLevel20` (`ItemExperienceTypes.Id`), one row each, of that level. On
1.0.1.2.2 eight gems are on one above 1 (Cast on Melee Kill, Cast on Melee Stun and Hydra
Familiar 8, Cast when Stunned, Cast when Damage Taken and Cast while Channelling 11, Cast on
Death 14, Pinnacle of Power 20), and `GrantedEffectsPerLevel` has that level alone for the skill
of each (Hydra Familiar's stat set has its one row at level 1). Path of
Building's `naturalMaxLevel` counts the rows and gives them 1.

Where the ladder has `Level` 0, the skill's own level is what it requires:
`GrantedEffectsPerLevel.ActorLevel`, rounded down. It is 1 at level 1, and 60 for Pinnacle of
Power, whose tooltip has "Requires: Level 60" in the game (1.0.1.2.2). A support requires it
too: 65 for 78 lineage supports, 25 for two (Kurgal's Leash, Kulemak's Dominion), 1 for the
rest. `SkillGems.MinLevelReq` is not what the game shows: it has 1 for Zarokh's Revolt and
Innocence's Ambition, which require 65 in the game, 65 for 13 lineage supports the game shows
no level on (Seraph's Heart, Trickster's Shard, Uhtred's Rite, Olroth's Hubris), and 5 for
Momentum, which has none. poe2db shows it. Up to gem level 15 the ladder's `Level` is `ActorLevel`
rounded down too, above it is lower (90 for 97.7 at 20), so a ladder that has a level goes
first.

The extractor walks a gem's `GrantedEffectsPerLevel` rows in level order and
looks each up in its ladder. Three consequences:

- a gem level the ladder does not list (Arc has 40 levels, the ladder 20) gets
  0, and the running maximum keeps the previous value, so Arc stays at
  character level 90 from gem level 20 to 40;
- the result never drops below 1 (`Level` 0 for gem level 1);
- `SkillGems.MinLevelReq` (Arc: 15) is a different number and is not part of
  this curve, a support's neither.

The attribute points per level come from Path of Building's formula, not from
a table:

```
requirement = round((5 + (characterLevel - 3) * 1.7) * (percent / 100) ^ 0.9) + 4
result      = requirement < 8 ? 0 : requirement
```

with 0 for a support and for a 0% attribute. Arc at gem level 20 (character
level 90, 100% Intelligence) needs 157 Intelligence. The formula exists in
Path of Building's `calcLib.getGemStatRequirement` and nowhere in the game
tables.

**A support's requirement** is neither of these. A support takes points of the
character's support gem capacity, one support per 5 points of an attribute
over every socketed support. Its tooltip shows the row as "Support
Requirements: +5 Int". The attribute is the one the weights name; the 5 is in
no table, only in the game's text:

| `ClientStrings` row | Text |
|---|---|
| `SupportGemRequirementsLabel` | `[SupportGemRequirements\|Support Requirements]: ` |
| `SupportGemCountInfoPopup` | "The number of Support Gems of each Attribute you can use. You can socket one Support Gem per 5 points in the corresponding Attribute." |
| `SupportGemCountString` | "Support Gem Capacity:\n{0}, {1}, {2}" |

`KeywordPopups.SupportGemRequirements` says "generally at a value of five".
Every support with a weight takes 5, a 50% weight too (Greatwolf's Bane shows
"+5 Str" on poe2db). One with no weight shows no row: lineage supports such
as Seraph's Heart and the Kalguuran ones. The unnamed `SupportGems` column 1
holds 50 on most rows and 0 on a few (the Kalguuran supports and "Coming Soon"
slots), but Seraph's Heart has 50 and no row, so it is not the source. Two
supports weigh two attributes, Enervation and Chance to Freeze, both without a
`SupportGems` row; the game shows neither. Path of Building does not model the
requirement.

## Art

| What | Where it comes from |
|---|---|
| active and spirit gem icon | `ActiveSkills.Icon_DDSFile`, a direct DDS path (`Art/2DArt/SkillIcons/SorceressArc.dds`) |
| support gem icon | `SupportGems.Icon` via `SupportGems.SkillGem` = the `SkillGems` row index |
| hover background | `SkillGems.UI_Image`, a sprite name |
| gem item texture | `ItemVisualIdentity.DDSFile` via `BaseItemTypes.ItemVisualIdentity` |
| lineage support in a socket | `SupportGemSocketedVisualIdentity.BackingIcon` and `ItemIcon` via `SupportGems.VisualIdentity`, sprite names |

```mermaid
flowchart LR
    gem["SkillGems"]
    asi["ActiveSkills.Icon_DDSFile"]
    sup["SupportGems.Icon"]
    ui["SkillGems.UI_Image"]
    index["art/uiimages1.txt"]
    base["BaseItemTypes"]
    ivi["ItemVisualIdentity.DDSFile"]

    gem -- "active, spirit" --> asi
    gem -- "support, SkillGem" --> sup
    gem --> ui
    ui -- sprite name --> index
    gem -- BaseItemType --> base
    base -- ItemVisualIdentity --> ivi
```

**The icon is the skill's, not the item's.** What a build planner shows is the
skill icon from `ActiveSkills`, or for a support the icon in `SupportGems`. The
art of the gem item itself (the `ItemVisualIdentity` of its base item) is
returned apart, as `itemArt`: every live gem has one, a DDS path under
`Art/2DItems/Gems/`, and it is the only image of the 39 supports below. The
skill icons almost all sit under `Art/2DArt/SkillIcons/` (supports under
`.../SkillIcons/Support/`). Exceptions in 1.0.0.2: four skills use a buff
icon under `Art/2DArt/BuffIcons/` (Consecrate, Beetle Swarm, Batwing Brume,
Engulf in Darkness), and one lineage support (Oisín's Oath) a gem item texture
under `Art/2DItems/Gems/`.

**`SupportGems` is not complete.** A few live supports have no row (Enervation,
Chance to Freeze, Invocation, Spreading Frost, Infusion), and some rows have an
empty `Icon`. Those gems come out with a null `icon`, all of them supports.

**`UI_Image` is a sprite name** in 1.0.0.2, e.g.
`Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageArc` with no
extension. It is resolved through `art/uiimages1.txt` to a DDS and a rectangle
(see [`../poe2-ggpk/DATA.md`](../poe2-ggpk/DATA.md)). Older patches stored a DDS
path here, and the extractor accepts both by looking at the extension. 99 of
1 349 live gems have one, none of them supports.

**A lineage support shows its own art in a socket** of the skills window.
`SupportGems.VisualIdentity` is a row of `SupportGemSocketedVisualIdentity`:
`BackingIcon`, drawn behind, and `ItemIcon`, both sprite names under
`Art/2DArt/UIImages/InGame/SkillPanel/Lineage/`. In 1.0.0.5.3, 100 of the 102
`IsLineage` rows have one; the two without are unreleased (`[DNT]` Tangmazu
Lineage and Viridi's Fang), so every live lineage support does.

Three of the names have a mistake of the game's in 1.0.0.5.3. Innocence's Ambition
has a doubled slash (`Lineage//InnocencesAmbitionBacking`), which the extractor
puts right. Two backings name a sprite the index does not have, so they stay as
the table writes them and have no image: `VruunsWarhornBacking` of Vruun's
Aftermath (the index has `VruunsAftermathBacking`) and `OlrothsHubrisBacking` of
Olroth's Hubris (the index has `OlrothsHubrisBackingpng`).

**The tooltip's own art is in no table but for its separator.** That is
`ItemFrameType` row `Gem`, column `Separator` (tooltip-extractor reads the table; a
test holds the name here to it). The client draws the rest for every gem, so
nothing points to it; it is found by name in `art/uiimages1.txt`, next to the
per-gem hover images. The extractor returns the set Path of Building's gem
tooltip draws (`Classes/Tooltip.lua`, `Classes/GemTooltip.lua`):

| Sprite under `Art/2DArt/UIImages/InGame/` | What it is |
|---|---|
| `SmartHover/GemHoverTitle` | the title bar behind the gem's name |
| `SmartHover/GemHoverTitleUnique` | the same for a lineage gem |
| `SmartHover/GemHoverImage/GemHoverImageEmpty` | the background of a gem with no `UI_Image` |
| `SmartHover/GemHoverModBg` | the band behind every other stat line |
| `ItemsSeparatorGem` | the line between sections |
| `SkillPanel/SkillPanelSkillIconFrame` | the frame around the icon |

A lineage gem is one whose `SupportGems.IsLineage` is set, which is also what
Path of Building reads (it further asks for a flavour text, which every live
lineage gem has). The `Lineage` gem tag is not a reliable stand-in: three live
lineage supports lack it (Zarokh's Revolt, Bhatair's Vengeance, Lundara's Gale).

A support's flavour text is `SupportGems.FlavourText`, a row of `FlavourText`
whose `Text` breaks its lines with `\r\n`. Path of Building splits it into
lines and trims each (`cleanAndSplit` in `Export/Scripts/skills.lua`), and so
does the extractor, joining them with `\n`. In 1.0.0.3.3 all 93 live lineage
supports have one, and one support more, Ahuana's Aid, which poe2db shows with
its flavour text though it is no lineage gem.

## Pitfalls

- **The name is not in the effect.** `GemEffects.Name` is empty on every row
  and `SupportName` on all but three; use `BaseItemTypes.Name`. `ActiveSkills.DisplayedName` is
  usually the same but belongs to the skill, not the item.
- **Three names are templates.** `BaseItemTypes.Name` of `Metadata/Items/Gems/SkillGemSummonSpectre`,
  `Metadata/Items/Gems/SkillGemSummonBeast` and `Metadata/Items/Gems/SkillGemSoulCrystal` is `Spectre: {0}`,
  `Companion: {0}` and `Soul Crystal: {0}`. The game fills `{0}` with the monster
  bound to that gem instance, which no table holds, and
  `ActiveSkills.DisplayedName` has the same slot (twice with a trailing space).
  The extractor puts the name without the slot in `name` and the raw string in
  `nameTemplate`; Path of Building keeps the template as the gem's name.
- **Three different level keys.** `GrantedEffectsPerLevel` uses `Level` and a
  granted-effect row; `GrantedEffectStatSetsPerLevel` uses `GemLevel` and a
  stat-set row. `GrantedEffects.StatSet` is a row index of its own, not the
  effect's index (Arc is effect 60 with stat set 68). Mixing them up reads valid
  rows of the wrong gem.
- **Two per-level tables, two level lists.** Arc has 40 rows in both, but the
  extractor drives the level list from the stat-set table and reads cost and
  timing from `GrantedEffectsPerLevel` by matching `Level`; a level missing there
  gives a null cost.
- **Supports still have a curve row.** Every live gem has at least one
  `GrantedEffectsPerLevel` row (696 gems have exactly one), so the output has a
  requirement entry for every gem in 1.0.0.2.
- **`ActorLevel` is not the requirement.** In `GrantedEffectsPerLevel` it is a
  float (Arc level 2: 3.452), not the character level, which the experience ladder
  gives. It stands in only where the ladder has none.
- **Meta gems are not supports.** `GemType 2`, `IsSupport` false.
- **Stat order lies.** The order of `FloatStats` is not the order of the
  tooltip. Render through the description file and use its order.
- **Hover art form changed once.** DDS path in older patches, sprite name now.
  Do not assume either.
- **Column renames.** 1.0 renamed `GrantedEffectsPerLevel.EffectOnPlayer` to
  `ReservationMultiplier`. A table can also grow wider than dat-schema
  describes after a patch until dat-schema catches up; see
  [Tables](../poe2-ggpk/DATA.md#tables) in the shared basics.
- **The tier is not `SkillGems.Tier`.** A gem's tier is the
  column dat-schema calls `CraftingLevel`, which Path of Building's own table
  spec (`Export/spec.lua`) names `Tier`; dat-schema's `Tier` is the column Path
  of Building calls `SupportTier`, 0 to 3. On 1.0.0.3.3 `CraftingLevel` matches
  Path of Building's tier for all 1 248 gems it exports (Arc 5, Blade Vortex
  11). The `UncutGemTiers` ladder describes the currency item, not a gem.

## How this was verified

- The sections on attack data, further granted skills, support families and
  weapon requirements were checked on the 1.0.0.3.3 tables, against Path of
  Building's skill data (upstream dev 868135a) and, where the two could differ,
  poe2db.

- Every claim above was checked against the decoded 1.0.0.2 tables (row counts,
  column values, joins), following real gems through the chain: Arc and Ice
  Nova for active skills with quality and extra stat sets, Fire Attunement for
  a support.
- The extractor's own output on 1.0.0.2 (1 349 gems, 1 349 requirement curves,
  1 349 scaling entries, 160 with additional stat sets, 475 with quality
  bonuses) was compared with the tables above. The package's comparison with
  Path of Building's gem tooltips, level for level, is described in its README
  and was not repeated for this document.
- The requirement formula is ported from Path of Building's
  `calcLib.getGemStatRequirement`; the level curve follows its skill export.
