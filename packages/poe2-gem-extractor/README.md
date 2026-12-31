# @poe2-toolkit/gem-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/gem-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/gem-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=gems)**: the Gems sheet shows what this package produces, with the code that gets it.

Builds **Path of Exile 2 gem** data and icons from the official GGPK /
patch server, in a flat shape a build front-end can consume.

It mirrors [`@poe2-toolkit/tree-extractor`](../poe2-tree-extractor): source-agnostic,
built on a [`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning formatted data
rather than writing into the package.

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/gem-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

The library **returns formatted data**. It performs no I/O of its own beyond what
the source serves, and it never writes to disk.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractGems } from '@poe2-toolkit/gem-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, icons } = await extractGems(source);
```

> `currentPatch()` asks the patch server which version is live. The CDN serves
> only that one, so a pinned version 404s as soon as GGG ships an update.

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractGems(source)` resolves to a `GemBundle` - the gem `data` plus decoded
`icons`:

```ts
interface GemBundle {
  data: GemData;         // gems, requirements, scaling; tooltipArt, kalguuranSupportLimits, grantedSkillSockets
  icons: GemIconsResult; // decoded icon PNGs + hover art + a pack/skip report
}
```

The two steps are exported separately too: `buildGems(source)` for the data and
`buildGemIcons(source, data)` for the PNGs (data without `tooltipArt`, as from
an older version's files, falls back to `GEM_TOOLTIP_ART`). The ported helpers
`gemStatRequirement` and `stripBbcode` are exported for reuse, and so are
`supportRequirement` and `SUPPORT_ATTRIBUTE_POINTS`, which give
`supportRequirement` (below) from a gem's weights, `GEM_TOOLTIP_ART`, the sprite names in `data.tooltipArt`, and
`skillDisplayOrder`, which resolves a gem's `GrantedEffectDisplayOrder` into
`displayOrder`, and `flavourLines`, which turns the game's flavour text into
`flavourText`. `canSupport`, `withSupportTypes` and `typeExpressionMatches`
answer which skills a support can support, from `skillTypes` and `supportRule`
(below).

```ts
import { canSupport, withSupportTypes } from '@poe2-toolkit/gem-extractor';

const exposure = data.gems['Metadata/Items/Gem/SupportGemStripAway'].supportRule!;    // Potent Exposure
const mark = data.gems['Metadata/Items/Gem/SkillGemFreezingMark'].skillTypes!;

canSupport(exposure, mark);                                      // false
// Charged Mark, socketed in Freezing Mark, grants a triggered Hit of its own:
const trigger = data.scaling['Metadata/Items/Gems/SupportGemChargedMark'].grantedSkills.find((skill) => skill.skillTypes)!;
canSupport(exposure, trigger.skillTypes!);                       // true

// The types the skill's other supports add count too:
canSupport(exposure, withSupportTypes(mark, socketedSupports.map((gem) => gem.supportRule!)));
```

`supportPanel(rule, skills)` splits a player's skills the way the game's
support tooltip lists them since 1.0.0.4.3, "Supportable Skills" and
"Unsupportable Skills": a skill is supportable when it, or a further skill it
has (its gem's, or one a socketed support grants), passes `canSupport`, and
only then are those further skills named under it. Its result is
`@poe2-toolkit/tooltip-core`'s `supportPanel` input. `panelSkill(data, gemKey,
supportKeys)` reads one of the player's skill gems, with the supports socketed in
it, the way `supportPanel` takes it: its types, the further skills it and its
supports grant (Charged Mark's trigger) and its supports' rules:

```ts
import { panelSkill, supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';

const skills = build.map(({ gem, supports }) => panelSkill(data, gem, supports)!);
supportPanel(data.gems['Metadata/Items/Gem/SupportGemStripAway'].supportRule!, skills);
```

These functions are also
exported alone from `@poe2-toolkit/gem-extractor/skill-types`, with nothing
node-only behind them, for a page.

`supportBrackets` gives the number the game prints in brackets after a
support's requirement, "+5 Dex (10)": the points of that attribute every
socketed support takes together, this one included; a gem that is not
socketed (one in the inventory) counts as if it were. Checked in the game:
with two Dex supports socketed both show 10 and one in the inventory 15; with
a third socketed all show 15. The character's socketed supports are the app's
to know, one entry per socket over all its skills:

```ts
import { supportBrackets } from '@poe2-toolkit/gem-extractor/support-requirement';

const socketed = build.flatMap(({ supports }) => supports.map((key) => data.gems[key]!));
supportBrackets(data.gems['Metadata/Items/Gems/SupportGemMomentum'], socketed, { isSocketed: false }); // { dex: 20 } with three Dex supports socketed, for tooltip-core
```

It, `supportRequirement` and `SUPPORT_ATTRIBUTE_POINTS` are also exported
alone from `@poe2-toolkit/gem-extractor/support-requirement`, for a page.

Field-level docs live on the exported types themselves - `Gem`, `GemReq`,
`GemFamily`, `WeaponRequirement`, `SkillTypes`, `SupportRule`, `GemLevel`, `GemRequirement`, `GemScaling`,
`GrantedSkill`, `GemLevelScaling`, `GemTooltipArt`, `GemIconsResult` - so your editor
shows each field's meaning on hover and they ship in the `.d.ts`. The rest of
this section is the shape and the rules that the types alone don't tell you.

### `data`: the gems (`GemData`)

`GemData` has three maps, `gems`, `requirements` and `scaling`, all keyed by the **game's id of the gem's item**,
the cell `BaseItemTypes.Id` as it is (`Metadata/Items/Gems/SkillGemIceNova`). It is the unique
identifier of a gem, the one Path of Building looks a gem up by; every package that names a gem
takes it. Beside them it has `tooltipArt`,
`kalguuranSupportLimits` and `grantedSkillSockets`, described below.

`data.gems` maps that key to a `Gem`. An active gem and a support gem, some
of their fields:

```json
"Metadata/Items/Gems/SkillGemIceNova": {
  "itemId": "Metadata/Items/Gems/SkillGemIceNova",
  "hash": 2105283778,
  "name": "Ice Nova",
  "kind": "active",
  "type": "active",
  "color": "b",
  "tags": ["Spell", "AoE", "Cold", "Duration", "Nova", "Repeatable"],
  "description": "Conjure a wave of ice in all directions, Knocking Back enemies based on how close they are to you...",
  "req": { "str": 0, "dex": 0, "int": 100, "level": 1 },
  "icon": "Art/2DArt/SkillIcons/SorceressIceNova.dds",
  "itemArt": "Art/2DItems/Gems/New/IceNovaSkillGem.dds"
}

"Metadata/Items/Gems/SupportGemFireInfusion": {
  "itemId": "Metadata/Items/Gems/SupportGemFireInfusion",
  "name": "Fire Attunement",
  "kind": "support",
  "type": "support",
  "color": "r",
  "tags": ["Support", "Fire"],
  "req": { "str": 100, "dex": 0, "int": 0, "level": 1 },
  "icon": "Art/2DArt/SkillIcons/Support/AddedFireDamageSupport.dds",
  "itemArt": "Art/2DItems/Gems/New/NewSupport/AddedFireDamageSupportGem.dds",
  "supportRequirement": { "str": 5, "dex": 0, "int": 0 }
}
```

`data.requirements` maps the same key to a `GemRequirement` - the per-level
attribute/level curve, keyed by gem level:

```json
"Metadata/Items/Gems/SkillGemIceNova": {
  "name": "Ice Nova",
  "levels": {
    "1": { "requiredLevel": 1, "str": 0, "dex": 0, "int": 0 },
    "2": { "requiredLevel": 3, "str": 0, "dex": 0, "int": 9 },
    "3": { "requiredLevel": 6, "str": 0, "dex": 0, "int": 14 }
  }
}
```

The rules the shape alone doesn't tell you:

- **`hash` is the game's number of the gem's item**, `BaseItemTypes.HASH32`. It is given for
  information only: the id is the identifier, and nothing is keyed or linked by the
  number.
- **`itemId` is the gem's key again**, `BaseItemTypes.Id` as the table has it, for an entry
  read without it. Never put an id together from a gem's name: most gems are under `Metadata/Items/Gems/` or `Metadata/Items/Gem/`, and
  a few under `Metadata/items/Gems/`, with a lower-case `i`.
- **A gem named after its monster has a `nameTemplate`.** The game names three
  gems with a slot it fills per gem instance: `"Spectre: {0}"`,
  `"Companion: {0}"`, `"Soul Crystal: {0}"`. For those `name` is the part
  without the slot (`"Spectre"`) and `nameTemplate` is the game's string, so
  you can put the monster in yourself. No other gem has the field.
  `@poe2-toolkit/item-extractor` keys items by the game's own item name, so
  look such a gem's item up by `nameTemplate ?? name`.
- **`skillName` is the skill's name as an item that grants it names it**, on
  its "Grants Skill" line: `ActiveSkills.DisplayedName` of the gem's first
  effect. Most are the gem's `name`; some are not ("Skeletal Warrior Minion"
  for the gem "Skeletal Warrior", "Compose Requiem" for "Requiem"). Null for a
  support. tooltip-core's `gems` reads it, for a skill a unique's definition
  names.
- **`type` is `active`, `support` or `meta`**, as the game names it
  (`SkillGems.GemType`; a meta gem's item class is "Meta Skill Gem"). **`kind`** is
  the same with a meta gem as `spirit`, the name it had first: read `type`. Neither
  says a gem is persistent: its tags do. **`color` is `r` (str), `g` (dex), `b`
  (int) or `w` (any)**.
- **`req` on a `Gem` is percent-of-attribute weights plus a minimum character
  `level`.** Support gems and zero-weight attributes require nothing, so a
  support gem's per-level curve values are all `0` (see the requirement formula
  in [How it works](#how-it-works)).
- **`requirements` omits a gem with no per-level row.** In 1.0 every gem has
  one: a support has a single level-1 row, so its curve is one entry of zeros.
- **Icons come from different tables by kind.** Active and spirit gems take their
  icon from the active skill; supports take theirs from `SupportGems.Icon`. In
  1.0, 39 supports have no icon (`icon: null`): 5 have no `SupportGems` row and
  34 have an empty `Icon`.
- **`itemArt` is the gem as an item**: the texture of its base item
  (`BaseItemTypes.ItemVisualIdentity` -> `ItemVisualIdentity.DDSFile`), a DDS
  path under `Art/2DItems/Gems/`, `null` when the base item has none. Every gem
  has one in 1.0, including the 39 with no `icon`, so `icon ?? itemArt` gives an
  image for every gem. `icon` stays the skill icon.
- **`socketArt` is what a lineage support shows in a socket of the skills
  window**, in place of its `icon`: `backing`, drawn first, and `item`, two
  UIImages sprite names (`SupportGems.VisualIdentity` ->
  `SupportGemSocketedVisualIdentity`). Every lineage support has it, no other
  gem: `null`. Two backings name an image the game does not have, so
  `buildGemIcons` counts them missing (see [DATA.md](DATA.md#art)): draw the item
  alone there.
- **`maxSupportSockets` is the most supports a skill takes**, 5 for a skill and
  a meta gem, 0 for a support: the item template's `Sockets { socket_info }`
  (ggpk's `templateMaxSockets`). A skill an item or an ascendancy grants has
  fewer till its level is 20: `data.grantedSkillSockets`.
- **`description` is `null` when the source text is empty**, otherwise the
  skill / support text with bbcode stripped and trimmed (the game ends some
  texts in a space; Path of Building keeps it).
- **`hoverImage` is `SkillGems.UI_Image`, raw as the table holds it, `null` when
  absent.** The reference form follows the patch: a DDS path
  (`Art/Textures/.../GemHoverImageIceNova.dds`) up to 4.5.4, a UIImages sprite
  name (`Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova`,
  no extension) from 4.5.5 on. `buildGemIcons` decodes both and keys the PNG by
  this value plus `.png` either way, so appending `.png` keeps working if GGG
  switches form again.
  Only active/spirit (skill) gems carry one - **no support gem has hover art in
  the game**, confirmed, so `null` there is the correct, permanent state, not a
  gap. Among active/spirit gems, coverage is genuinely sparse: in 1.0.0.1 there
  are **641 released active and spirit gems, and only 99 of them have `UI_Image`
  set** - checked individually, not a duplicate-row or monster-variant artifact.
  The art for the other 542 simply isn't in the data.
  This is the game's own data, not a bug in this extractor - a consumer should
  treat a missing `hoverImage` as "no background art for this gem (yet)," not as
  an extraction failure, and should expect this to fill in over future patches.
  The game paints `tooltipArt.hoverFallback` behind those gems (below).
- **`maxQuality` is the most quality a gem takes uncorrupted**, 20 for a skill and a
  meta gem and 0 for a support, from its item template (`Quality { max_quality }`).
  gem-core's `gemLimits` has what corruption adds.
- **`maxLevel` is the level a gem reaches without `+level` bonuses**: the
  highest `ItemExperiencePerLevel.ItemCurrentLevel` of the gem's level
  progression (20 for a skill gem in 1.0), and 1 for every support, whose
  progression the data gets wrong. A gem of one fixed level has that one
  (Pinnacle of Power 20, Cast on Death 14), and `minLevel` too, which is there
  only where the lowest level is not 1. Path of Building counts the rows
  instead, and has 1 for those. The
  per-level data in `requirements` and `scaling` runs past it (to 40).
- **`lineage` marks a lineage support** (`SupportGems.IsLineage`), whose
  tooltip takes `tooltipArt.titleLineage`. Use it rather than the `Lineage` tag,
  which three lineage supports lack.
- **`tier` is the lowest level of an uncut gem that makes the gem**, 5 for Arc
  (poe2db shows it as "Tier: 5"; the game's tooltip does not): the column
  Path of Building reads as `Tier`, which dat-schema names
  `SkillGems.CraftingLevel` (its own `Tier` column is another, 0 to 3). It
  matches Path of Building for every gem it has. `null` for a gem with none;
  Path of Building does not show it on a lineage gem, which has none in 1.0.
- **`flavourText` is a support's flavour text** (`SupportGems.FlavourText`),
  shown at the foot of its tooltip: the game's lines, each trimmed, joined by
  `\n`. Every lineage support has one, and so does Ahuana's Aid, which
  poe2db shows though Path of Building takes only a lineage gem's. `null` for
  a gem with none.
- **`supportRequirement` is what a support takes of the character's support
  gem capacity**, the row "Support Requirements: +5 Int" in its tooltip: 5
  points of each attribute its `req` weighs, whatever the weight (Greatwolf's
  Bane weighs 50% Strength and takes 5). The capacity is the character's: one
  support per 5 points of an attribute, counted over every socketed support.
  No table holds the 5; the game states it in
  `ClientStrings.SupportGemCountInfoPopup` ("You can socket one Support Gem per
  5 points in the corresponding Attribute"), and it is
  `SUPPORT_ATTRIBUTE_POINTS`. Path of Building does not model it. `null` for a
  skill gem and for a support that weighs no attribute (lineage supports such
  as Seraph's Heart, the Kalguuran ones), which shows no such row. The number
  the game prints in brackets after it, "+5 Int (10)", depends on the
  character, so it is not on the gem: `supportBrackets` (below) gives it.
- **`origins` are the ways a player gets the gem**, in `GEM_ORIGINS` order:
  `uncut` (cut from an uncut gem), `lineage` (a dropped lineage support),
  `passive` (a passive grants it), `itemMod` (a mod grants it, a unique's
  among them), `itemBase` (an item base has it of its own,
  or by its implicit: a Parrying Dagger's Parry, a spear's Spear Throw), `weapon` (a
  weapon's default attack), `remnant` (crafted from Remnants) and `fromGem`
  (made from another gem: Spectre from Bind Spectre). Empty for a gem the game
  no longer gives (Bleed I, Ballistics), though a character may still hold
  one, or one a route the tables do not hold gives. No column marks a gem as
  obtainable: each route is one table. A support with no route is not in the
  uncut support gem's list, checked in the game. Path of Building's gem list is
  no yardstick: it keeps retired gems so old builds load. A gem picker that
  offers what a player can get filters on `origins.length > 0`; the extractor
  drops nothing.
- **`ascendancies` are the ascendancies whose passives grant the skill**,
  `{ id: 'Witch2', name: 'Blood Mage' }` for Exsanguinate, the `id` as
  tree-extractor's `ascendancyId`. `origins` only says a passive does: here an app
  sees whether a character's own ascendancy gives a skill an item can give as well.
  Empty for a gem no ascendancy grants; an unreleased ascendancy is left out. It
  does not say the passive is on the tree: the Knight's three squire commands
  (Rapid Reposition, Bolstered Bulwark, Fervent Cry) have passives the tree does not
  place. What a character can get from the tree is tree-core's `ascendancySkills`.
- **`weaponPairs` tell a weapon's default attacks apart.** The game has several
  gems of one name, one per weapon set: Claw Stab for a claw (`Claw` + `Any`,
  `Unarmed` + `Claw`) and for two (`Claw` + `Claw`), Sword Slash with a free
  off hand and with a shield. Each pair is the main and the off hand's item
  class (`ItemClasses.Id`, from `CharacterMeleeSkills` through
  `WieldableClasses`); `Any` is anything in that hand, `Unarmed` an empty one.
  Empty for a gem that is no default attack.
- **`families` are a support's families** (`SupportGems.Family`), each by id and
  the name the game shows: `{ id: 'IncreasedAreaOfEffect', name: 'Increased
  Area of Effect' }`. Supports that share a family do not stack on one skill:
  only one applies, and Path of Building keeps the one socketed later. A skill
  gem has none (`[]`); 8 supports have two.
- **`skillTypes` and `supportRule` decide which skills a support supports.**
  A skill (a skill gem, or a further skill that is not a support) has
  `skillTypes`: its `types` and its minions' `minionTypes`, named by
  `ActiveSkillType.Id` ("Attack", "Hit"), and `cannotBeSupported`. A support
  (a support gem, or a granted support) has `supportRule`: the types it
  `requires` and `excludes`, the ones it `adds` to the skill (and `addsMinion`
  to its minions), `gemsOnly` and `ignoreMinionTypes`. The other field is
  `null`. `requires` and `excludes` keep the game's form, a postfix expression
  with `AND`, `OR` and `NOT` (`["Cooldown", "SupportedByDurationThree", "NOT",
  "AND", ...]`), so read them with `typeExpressionMatches` or `canSupport`, not
  as plain sets. The match is Path of Building's
  `calcLib.canGrantedEffectSupportActiveSkill`, and the data matches its export
  for every skill it has. The game shows the result since 1.0.0.4 as the
  "Supportable Skills" panel of a support's tooltip. Two things it lists come
  from beyond one gem: a skill the gem grants (Wind Dancer's Gale Force) is
  checked on its own, and so is a skill a socketed support grants (Charged
  Mark's triggered skill, which has no name); and the types a socketed support
  `adds` can let another support apply, which `withSupportTypes` works out in
  any order. Which skills the player has is the consumer's to know.
- **`weaponRequirement` is what the skill needs to be used**, shown as
  "Requires: ...": the requirement's id, its item classes (`ItemClasses.Id`)
  and `text`, the game's own wording where the requirement has one ("Any Melee
  Martial Weapon"), otherwise the classes' category names ("One Hand Mace, Two
  Hand Mace"). `null` for a skill any weapon can use. Every class the data lists
  is kept; Path of Building drops the ones its own map lacks (wands, staves,
  shields, traps).
- **Every text the player reads also comes with the game's keyword links**, in
  a field of its own beside it, only where the text carries one: `tagsMarkup`
  (`[Spell]`), `descriptionMarkup` (`[Hit|Hits]`), `weaponRequirement.textMarkup`
  (`[Mace|One Hand Mace]`), and in `scaling` a stat line's `markup`,
  `range.statsMarkup`, a further set's `statsMarkup` and `qualityRangeMarkup`.
  The plain field stays as it was. `@poe2-toolkit/tooltip-core` reads the links
  to underline a word and open its popup (`KeywordPopups`).

`data.kalguuranSupportLimits` is how many Kalguuran supports a character may have
socketed, `{ level, count }` from each character level on (1 from level 1, 6 from
level 80; `KalguuranSupportGemLimitPerLevel`). They are the supports whose
`origins` have `remnant`, and they take none of the support gem capacity.
[`@poe2-toolkit/gem-core`](../poe2-gem-core) counts them.

`data.grantedSkillSockets` is how many support sockets a skill an item or an
ascendancy grants has, `{ level, count }` from each level of the skill on (2 from
level 1, 3 from 10, 4 from 15, 5 from 20; `GrantedSkillSocketNumbers`). A
Jeweller's Orb adds none to such a skill, so `maxSupportSockets` is only the most it
reaches. [`@poe2-toolkit/gem-core`](../poe2-gem-core)'s `grantedSocketCount` reads it.

`data.tooltipArt` is the art the game draws every gem tooltip with, as
UIImages sprite names: the title bar (`title`, `titleLineage`), the background
for a gem with no `hoverImage` (`hoverFallback`), the band behind every other
stat line (`statLineBg`), the section line (`separator`) and the icon's frame
(`iconFrame`). No table points to any of it, so the names are fixed
(`GEM_TOOLTIP_ART`), the set Path of Building's gem tooltip uses.
`buildGemIcons` decodes them with the rest, so a missing one shows in the
report.

`data.scaling` maps the same key to a `GemScaling` - the resolved tooltip
scaling per gem level, plus quality bonus lines. Some of its fields, without the
levels between (each line also has its `markup`, the keyword links kept):

```json
"Metadata/Items/Gems/SkillGemArc": {
  "name": "Arc",
  "levels": [
    {
      "level": 1, "cost": 8, "castTime": 1.1, "cooldown": null, "reservation": null,
      "spellCritChance": 9, "attackCritChance": 0,
      "stats": [
        { "text": "Deals 1 to 20 Lightning Damage", "min": 1, "max": 20 },
        { "text": "Chains 6 additional times when Lightning Infused", "min": 6, "max": 6 },
        { "text": "100% more damage when Lightning Infused", "min": 100, "max": 100 },
        { "text": "Chains 5 times", "min": 5, "max": 5 },
        { "text": "50% increased Magnitude of Shock inflicted", "min": 50, "max": 50 }
      ]
    },
    { "level": 20, "cost": 81, "castTime": 1.1, "spellCritChance": 9,
      "stats": [
        { "text": "Deals 31 to 585 Lightning Damage", "min": 31, "max": 585 },
        { "text": "Chains 9 times", "min": 9, "max": 9 }
      ] }
  ],
  "qualityStats": [
    { "text": "Chains +2 times", "min": 0, "max": 2 }
  ]
}
```

The tooltip lines are built the way Path of Building builds its gem tooltip, and
were checked against it level for level, stat set for stat set, on a live
extract. `scaling` hands back per-level numbers rather than a pre-rendered range
string, so a level-scaling slider has real numbers to work with.

The rules the shape alone doesn't tell you:

- **`levels` has one entry per `GemLevel` the source defines** - typically 1-40
  for a levelling active/spirit gem, but often just one for a support gem with
  flat (non-scaling) bonuses.
- **`castTime` prefers the per-level `AttackTime`** (for attack skills, which can
  vary with weapon speed) **and falls back to the flat `GrantedEffects.CastTime`**
  (for spells, which don't scale by level) when `AttackTime` is `0`.
- **An attack's numbers against its weapon** are their own fields, as Path of
  Building reads them: `attackSpeed` is `100 + AttackSpeedMultiplier`
  ("Attack Speed: 80% of base"), `attackTime` the fixed `AttackTime` in seconds
  ("Attack Time: 0.60 sec"), `addedAttackTime` the seconds it takes beyond its weapon's
  ("Added Attack Time: +1.00s", Rolling Slam), `attackDamage` `100 + BaseMultiplier / 100` of the
  first set ("Attack Damage: 212% of base"). Each is `null` where the level has
  none. The game shows them on a gem tagged Attack. A further stat set has its
  own `attackDamage` (Forge Hammer's Fissures: 132% at level 9), or one added to the
  first set's where the game's data says so (`UseSetAttackMulti`; Vaulting Impact: 330%,
  390% against Dazed enemies at level 13).
- **`stats` sums a stat set's stats at the level and renders them together**:
  `GrantedEffectStatSetsPerLevel` `FloatStats` (with `BaseResolvedValues`) and
  `AdditionalStats` (with their values), flag stats at 1 (`AdditionalFlags`,
  `GrantedEffectStatSets.ImplicitStats`) and `ConstantStats`. A block that
  renders several stats (a damage roll) is one line; `min`/`max` are the values
  of its first and last stat.
- **Each stat set renders through its own description scope**: the skill's
  `ActiveSkills.StatDescription` file (its `statset_N` file for the set at
  position N), or `gem_stat_descriptions.csd` (`meta_gem_stat_descriptions.csd`
  for meta gems) for a support, followed by the files it includes. Lines come in
  the game's order - included files first - and a stat the scope hides
  (`no_description`) or never describes is left out.
- **`additionalStatSets`** carries the granted effect's further stat sets
  (`GrantedEffects.AdditionalStatSets`, e.g. Ice Nova's "Cold-Infused"), each
  with its label and full lines: it inherits the first set's stats, minus its
  `IgnoredStats`. Sets labelled "Hidden", or not labelled at all, are
  internal and left out, as in the game. Four skills are known where the game shows no
  inherited line under a later tab and this does: Rolling Slam, Earthshatter, Earthquake and
  Supercharged Slam ("While Dual Wielding, ...", "Detonation Time is 4 seconds"). Nothing in the data
  tells them from the 14 tabs checked that do show theirs (1.0.1.2.2).
- **`range` is the stat lines over the gem's natural level range**, from the
  first level to `maxLevel` (1 to 20 for a skill gem in 1.0), each number that
  changes as `(first-last)`: `"Deals (1-31) to (20-585) Lightning Damage"`,
  `"Gains a Stage every (1.25-0.73) seconds"`. Each stat set is built at both
  ends and rendered through `renderRange` from `@poe2-toolkit/ggpk`, the way
  Path of Building renders a skill the passive tree grants, so the numbers pair
  by stat, not by their place in the text. A 0 at one end means the game shows
  no line at that level, so a line shown at one end only keeps that end's text
  in its place: a curse's `"Curse does not apply to enemies above level 20"`
  (no limit, 0, at level 20). Further stat sets come under
  `range.additionalStatSets`. A gem with a single level in reach (every
  support) has no `range`.
- **`range` also carries the tooltip's numbers at both ends**, as Path of
  Building shows a level range: `cooldown`, `storedUses`, `reservation`,
  `attackSpeed`, `attackTime`, `addedAttackTime`, `attackDamage` and the crit chances, each
  `{ from, to }` (null where that level has none), and each further set's own
  `attackDamage`. `costs` pairs each cost type's amount at both ends by its
  place in `CostTypes` and fills the game's text: `"(8-81) Mana"` for Arc,
  one amount where the two agree. Shield Charge deals `{ from: 30, to: 94 }`
  percent of base, its Collision set `{ from: 70, to: 254 }`.
- **`tierRange` is the same range from the gem's tier**, as poe2db shows it:
  the game makes a gem from an uncut gem at the level of its tier
  (`SkillGems.CraftingLevel`), never below. Essence Drain, Tier 3: `from: 3`,
  `"(7-57) Mana"`, `"Deals (8-138) to (16-257) Chaos Damage"`. Only on a gem
  whose tier is above its first level; `range` stays from the first level.
- **`label` names a skill by its first stat set**, as `additionalStatSets[].label`
  does the further ones: `GrantedEffectLabels.Text`, else the skill's name, else
  the gem's, `"Support"` for a support (`ClientStrings.UnnamedSupportContainer`:
  Trickster's Shard has the tabs "Support" and "Fragment Self"). The game names a skill's tab in the gem tooltip by it: Freezing
  Trap's own skill is `"Throw"`, the one it grants `"Primary Explosion"` beside
  its `"Small Explosions"` set. It reads plain; a label with a keyword link
  keeps it in `labelMarkup`: Malignant Growth's `"Malignant Growth (S)"`,
  `"Malignant Growth ([Matching|S])"`.
- **A further skill's `name` reads as the player reads it.** The game words
  some with an inline image of the support's context
  (`"Accelerated Growth (<<support_context_spell>>)"`, a sprite of
  `MarkupImages` in `uisettings.xml`): `name` gives its word, `"Accelerated
  Growth (Spell)"`, and `nameMarkup` the name as written, which tooltip-core
  draws with the game's image.
- **`costs` says what a level costs, resource by resource**
  (`GrantedEffects.CostTypes` against `CostAmounts`): `{ resource: 'Mana',
  amount: 81, text: '81 Mana' }`, the amount divided by the cost type's divisor
  (a per-minute cost becomes per second) and the game's text filled in. A skill
  can pay two at once (Volcano: `"7 Mana"` and `"6 Mana per second"`). A cost of 0
  is there too, as the game shows it (Raise Shield's `"0 Mana, 0 Mana per second"`); a
  skill with no cost type has none. `text` is rounded as the game rounds it, a 32-bit
  float to one decimal, an exact half to the even digit (24.85 is `"24.9"`, 30.05
  is `"30"`, 29.25 is `"29.2"`), `amount` to two. `cost` stays the first raw amount. `reservation` is a
  flat Spirit reservation. `costMultiplier` and `reservationMultiplier` are a
  support's multipliers in percent, `null` at 100.
- **The quality bonus is given at every level** (`levels[].qualityStats` and
  `levels[].qualityRange`), and once for the gem (`qualityStats`,
  `qualityRange`): those of the level `range` ends at, the gem's natural max.
  `qualityRange` is the bonus from 0 to 20 quality as Path of Building shows
  it, `"Chains +(0-2) times"` (quality 0 is a real value, so the range reads
  low to high). `qualityStats` are resolved at 20 quality (the normal cap),
  each bonus kept whole as the game's integer stat holds it; `min` is always
  `0`. Support gems carry none, and the alternate quality (`AltStats`, only
  active with Gemling) is left out.
- **The bonus at any other quality comes from `qualityBonuses`**, the same bonus as
  data, once per skill: the stats it adds, in thousandths per percent, the values the skill
  has of them itself and the description block that words them. `qualityLines` works
  it out, with no game files, so a page can:

  ```ts
  import { readFileSync } from 'node:fs';
  import { qualityLines } from '@poe2-toolkit/gem-extractor/quality';

  const scaling = JSON.parse(readFileSync('./public/gems/gem_scaling.json', 'utf8'));

  // Arc at level 17 with 20% quality
  qualityLines(scaling['Metadata/Items/Gems/SkillGemArc'].qualityBonuses, 17, 20);
  // [{ set: 0, bonus: ['Chains +2(0-2) times'], own: ['[Chain|Chains] 8 times'], total: ['[Chain|Chains] 10 times'] }]
  ```

  `bonusLines` and `bonusRange` of the same entry word a bonus alone, at a quality and
  from 0 to `RANGE_QUALITY` (20), the range the game writes whatever a corrupted gem has.

  `bonus` is what the game's advanced view (Alt) shows, its range always the one to 20
  quality; `total` is what the skill shows without it, in place of the lines in `own`, or
  as a line more where `own` is empty. A bonus keeps its integer part: 23 quality of
  -0.05 Combo each is -1. The lines keep the game's keyword links (`stripBbcode`). Checked
  against the game (1.0.1.2.2). A bonus is
  added to every stat set the game's row names (`ApplyToStatSets`), to all of them where
  it names none, and is there once for each (`set`): Gas Arrow's is on its Arrow and
  Gas Cloud and not on its Explosion. The lines of `qualityRange` are of one set.
- **A quality line is the one the game picks for the bonus alone**, the other
  stats of its description block at 0. GGG words many bonuses that way on
  purpose: Detonate Dead's `"+(0-0.4) metres to explosion radius"`, where the
  skill's own line reads `"Explosion radius is ..."`, as poe2db shows it.
  Where the picked line still shows another stat of the skill, that stat has
  its value at the level: Arctic Armour's `"Gains a Stage every 0.73 seconds,
  up to a maximum of (0-1) Stages"` at level 20, `"every 1.25 seconds"` at
  level 1. Path of Building prints 0 there (#35). No gem is handled by name:
  the description files decide.
- **A line of `qualityRange` renders through the first stat set its bonus applies to**
  (`ApplyToStatSets`, the first set when empty). When that set's file does not
  describe the stat, the gem's other shown sets are tried in order (never a
  `Hidden` one): Blade Vortex's
  `+(0-2) Hits before disintegrating` is worded only in its Blades set. Path of
  Building adds the bonus to every set, so its 20-quality tooltip shows the
  line there, but its 0-20 range drops it. A stat a file hides
  (`no_description`) stays hidden, and one no file of the gem describes gives
  no line.
- **`grantedSkills` are the further skills the gem grants**
  (`GemEffects.AdditionalGrantedEffects`): Arcane Parry's Arcane Wave, Pounce's
  Predator's Mark. Each has its `GrantedEffects.Id`, name, description and
  `weaponRequirement`, and the same `levels`, `range`, `qualityStats` and
  `qualityRange` as the main skill, built the same way. A granted support (one
  the gem applies to its own skills) has `support: true` and no name: the game
  shows its lines with no heading. `[]` for most gems.
- **`displayOrder` is the order the game lists the skills in**: `0` is the main
  skill, `k` is `grantedSkills[k - 1]`. It resolves
  `GemEffects.GrantedEffectDisplayOrder` as Path of Building does, the listed
  skills first and the rest after them, every skill once: Black Powder Blitz is
  `[1, 0]`. A gem with no order of its own has `[0, 1, ...]`.
- **`storedUses` is how many uses of its cooldown a skill stores**
  (`GrantedEffectsPerLevel.StoredUses`): the grenades store 3. The game shows
  it after the cooldown when above 1, "Cooldown Time: 5 sec (3 uses)". `null`
  where the level has none.
- **`data.scaling` omits a gem whose `GrantedEffects` row has no `StatSet`.**
  On a live extract every real gem resolved one, so in practice this only
  matters for malformed rows.


### `icons`: the decoded PNGs (`GemIconsResult`)

`icons.icons` is PNG bytes keyed by output path - the tooltip art and each gem's
`icon`, `itemArt`, `hoverImage` and `socketArt` reference plus `.png` (a DDS path has its
extension swapped, a sprite name simply gains one), which the CLI writes as
files under `icons/`. References are deduplicated, so it's one PNG per distinct
reference across all gems. A sprite name is decoded through the UIImages index,
so the PNG carries the sub-rect the client draws rather than the whole backing
sheet. `iconFile(reference)` from `@poe2-toolkit/ggpk` (or its browser-safe
subpath `@poe2-toolkit/ggpk/icon-file`) turns a reference into its key, so a
consumer never copies the rule. `icons.report` counts what happened: `packed`
decoded successfully, `missing` could not be served, resolved or decoded
(skipped, never substituted from a vendored asset), and `missingRefs` names them.
Two are expected: the sockets' backings of Vruun's Aftermath and Olroth's Hubris,
which the game's table names and the patch does not have (DATA.md).

## CLI: write the bundle to disk

```sh
poe2-gem-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/gems
```

All four flags are required. It writes `gems.json`, `gem_requirements.json`,
`gem_scaling.json`, `gem_tooltip_art.json` (`data.tooltipArt`),
`kalguuran_support_limits.json` (`data.kalguuranSupportLimits`),
`granted_skill_sockets.json` (`data.grantedSkillSockets`), and the icon
PNG tree under `icons/`. Output is PNG + JSON;
converting to WebP for the web is a separate publish step left to you.

`--patch latest` asks the patch server for the version it serves now, the
only one the CDN still has; `--tables` must be decoded from that same patch,
with `poe2-export-tables` from `@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/gem-extractor \
  --tables ./tables/English \
  --cache ./.cache
```


## How it works

Where each piece of data lives in the game files, what the columns mean and how
they join is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-gem-extractor/DATA.md).

- **Data** joins the relational `SkillGems` -> `GemEffects` -> `GrantedEffects`
  -> `ActiveSkills` chain into one flat record per gem. Support gems take their
  icon from `SupportGems` and their text from `GemEffects.SupportText`; active
  gems take theirs from `ActiveSkills`. Gems GGG itself names as unreleased are
  dropped: `[DNT ...]`, "Coming Soon", "Playtest ..." and "Removed Skill".
- **The per-level requirement curve** is in no table: the formula is Path of Building's
  `calcLib.getGemStatRequirement` (CalcTools.lua), and its numbers are the game's (1.0.1.2.2) for
  every split a gem an uncut gem makes has, 100%, 50 and 50, 75 and 25 (tooltip-extractor's
  `test/gameTooltips.test.ts`):
  support gems and zero-percent attributes require nothing, and a result under 8
  rounds to 0. The required character level comes from the gem's level
  progression (`SkillGems.ItemExperienceType` -> `ItemExperiencePerLevel.Level`),
  or from the skill's own level (`GrantedEffectsPerLevel.ActorLevel`) where that
  has 0 (Pinnacle of Power 60, most lineage supports 65), and never drops below the level before, as in PoB's skill export.
- **The tooltip scaling** joins a second chain rooted at `GrantedEffects.StatSet`
  and `AdditionalStatSets`: `GrantedEffectStatSets` for the level-independent
  part and `GrantedEffectStatSetsPerLevel` for the per-`GemLevel` values, plus
  `GrantedEffectQualityStats` for quality bonuses. Stat text is rendered via
  `@poe2-toolkit/ggpk`'s `buildStatIndex`/`renderBlock` through each set's
  description scope, the include chain read with `csdInclude`.
- **Further granted skills** go through the same scaling as the main skill
  (`skillScaling.ts`), one per `GemEffects.AdditionalGrantedEffects` row.
  **Weapon requirements** join `ActiveSkills.WeaponRequirements` ->
  `ActiveSkillWeaponRequirement` -> `WieldableClasses` -> `ItemClasses` ->
  `ItemClassCategories`, with `ClientStrings` for the game's own wording.
- **Skill types and support rules** come from `ActiveSkills.ActiveSkillTypes`
  and `GrantedEffects.AllowedActiveSkillTypes` and its neighbours, each type an
  `ActiveSkillType` row named by its `Id`.
- **Icons and hover art** are kept as their raw GGPK DDS paths in the data and
  decoded to PNG by `buildGemIcons`. A path the source cannot serve is skipped
  and reported, never pulled from a vendored asset.

### Tables and columns this needs

`GrantedEffectStatSets`, `GrantedEffectStatSetsPerLevel`,
`GrantedEffectQualityStats`, `GrantedEffectLabels`, `ItemExperiencePerLevel`,
`ItemVisualIdentity`, `CostTypes`, `Stats`, `SupportGemFamily`, `SupportGemSocketedVisualIdentity`, `KalguuranSupportGemLimitPerLevel`, `GrantedSkillSocketNumbers`,
`ActiveSkillWeaponRequirement`, `WieldableClasses`, `ItemClasses`,
`ItemClassCategories`, `Ascendancy`, `ClientStrings`, `FlavourText`, `ActiveSkillType`, `PassiveSkills`,
`ModGrantedSkills`, `ItemInherentSkills`, `CharacterSkillDisplayMods`, `CharacterMeleeSkills` and `Expedition2Recipes` are required - a source whose
`tablesDir` lacks one will throw reading the missing table file. Beyond the
gem build's own columns this reads
`GrantedEffects.Id`/`CastTime`/`IsSupport`/`AdditionalStatSets`/`CostTypes`,
`GrantedEffectsPerLevel.CostMultiplier`/`ReservationMultiplier`/`AttackSpeedMultiplier`/`AdditionalAttackTime`,
`CostTypes.Id`/`FormatText`/`Divisor`,
`ActiveSkills.StatDescription`/`WeaponRequirements`,
`GemEffects.AdditionalGrantedEffects`/`GrantedEffectDisplayOrder`,
`SupportGems.Family`, `SupportGemFamily.Id`/`Text`,
`ActiveSkillWeaponRequirement.Id`/`WieldableClasses`/`String`,
`WieldableClasses.ItemClass`, `ItemClasses.Id`/`ItemClassCategory`,
`ItemClassCategories.Text`, `ClientStrings.Text`,
`GrantedEffectsPerLevel.StoredUses`, `SkillGems.CraftingLevel`,
`SupportGems.FlavourText`, `FlavourText.Text`,
`ActiveSkills.ActiveSkillTypes`/`MinionActiveSkillTypes`,
`GrantedEffects.AllowedActiveSkillTypes`/`ExcludedActiveSkillTypes`/`AddedActiveSkillTypes`/`AddedMinionActiveSkillTypes`/`SupportsGemsOnly`/`IgnoreMinionTypes`/`CannotBeSupported`,
`ActiveSkillType.Id`,
`GemTags.Id`, `SkillGems.ItemExperienceType`,
`GrantedEffectStatSets.Label`/`ImplicitStats`/`IgnoredStats`/`UseSetAttackMulti`,
`GrantedEffectStatSetsPerLevel.AdditionalFlags`/`BaseMultiplier` and
`GrantedEffectQualityStats.ApplyToStatSets`, for `origins`
`SkillGems.CraftingTypes`/`BaseSkillGem`, `PassiveSkills.GrantedSkill`,
`ModGrantedSkills.Skill`, `ItemInherentSkills.SkillsGranted`, `CharacterSkillDisplayMods.SkillGem`,
`CharacterMeleeSkills.MainHand`/`OffHand`/`SkillGems` and `Expedition2Recipes.Reward` (a table decoded
without one of these throws: a missing column would read as no route), for `ascendancies` `PassiveSkills.Ascendancy` and
`Ascendancy.Id`/`Name`/`Disabled`, and for `itemArt`
`BaseItemTypes.ItemVisualIdentity` and `ItemVisualIdentity.DDSFile`, for `socketArt`
`SupportGems.VisualIdentity` and `SupportGemSocketedVisualIdentity.BackingIcon`/`ItemIcon`, and for
`maxSupportSockets` and `maxQuality` `BaseItemTypes.InheritsFrom` with the item templates it names
(`Metadata/Items/Gems/*.it`), and
`KalguuranSupportGemLimitPerLevel.Level`/`SupportCount` and
`GrantedSkillSocketNumbers.Level`/`Sockets`. The
description files are read from the source as the scopes name them.
`GGPK_COLUMNS` lists these tables with the columns the extractor reads: give
it to `@poe2-toolkit/ggpk`'s `exportTables`.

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
