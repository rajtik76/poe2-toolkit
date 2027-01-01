# Changelog

All notable changes to `@poe2-toolkit/gem-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Deprecated

- The entries `/quality`, `/skill-types` and `/support-requirement` (#189): import from `@poe2-toolkit/gem-core`, where the code
  now is, by the same names. They still give what they did and go in the next major version. The main entry is unchanged.

### Fixed

- A time in a stat line rounded to hundredths keeps a zero at its end, "1.10 seconds", as the game writes it (#157).

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `gems`, `requirements` and `scaling` have each gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Added

- `Gem.hash`: the game's number of the gem's item, `BaseItemTypes.HASH32`, for information: nothing is
  keyed or linked by it (#182). Decode the tables again before extracting.

### Fixed

- The PNGs have the game's colours where they are half transparent, which were too dark (#144). Extract the art again.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Added

- `Gem.itemId`: the whole `BaseItemTypes.Id` of the gem's item, "Metadata/Items/Gem/SkillGemParry".
  The key is its last segment alone, and the folder does not follow from it. Path of Building looks
  a gem up by the whole id.

## [5.5.0] - 2026-12-27

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.4.0] - 2026-12-27

### Added

- `qualityBonuses` of every skill (#106): its quality bonus as data, kept once for all levels
  and qualities. `qualityLines(bonuses, level, quality)`, exported alone from
  `@poe2-toolkit/gem-extractor/quality` for a page, words it at the quality of a gem: the
  bonus with its range ("Chains +2(0-2) times"), the skill's own lines it adds to ("Chains 8
  times") and what the skill shows instead ("Chains 10 times").
- `Gem.maxQuality` (#106): the most quality it takes uncorrupted, 20 for a skill gem and 0 for
  a support.
- `addedAttackTime`, "Added Attack Time: +1.00s" (#107), on a level and over the range. It reads
  one more column, `GrantedEffectsPerLevel.AdditionalAttackTime`: decode the tables again.

### Fixed

- `costs` has the costs of 0, as the game shows them (#107): "0 Mana, 0 Mana per second". Their
  `text` is rounded to one decimal, as the game's: "27.8 Mana per second", not "27.78", an exact
  half to the even digit (29.25 is "29.2").
- A stat set shows no line its description file hides (#107).
- A later stat set's attack damage adds to the first one's where the game's data says so
  (#107): Vaulting Impact against Dazed enemies deals 390% at level 13, not none. It reads one
  more column, `GrantedEffectStatSets.UseSetAttackMulti`: decode the tables again.
- `qualityLines` words a bonus by its value at the quality, 0 too, as the game (#118): "Fires
  tendrils at up to +0(0-1) Targets", not "Target".
- Tables decoded without those two columns are refused, not read as if no gem had them.
- A later stat set with one row for all levels has it at each of them, and one without a label
  is left out, as in the game (#107).
- `maxLevel` of the eight gems of one fixed level is that level, not 1: Pinnacle of Power 20,
  Cast on Death 14. They have it as `minLevel` too, which other gems do not have.
- `requirements` where the level progression says 0: the skill's own level, 60 for Pinnacle of
  Power and 65 for most lineage supports, as in the game, not 1.
- `label` of a support without one of its own is "Support", as the game names its tab, not the
  gem's name (Trickster's Shard: "Support | Fragment Self").

## [5.3.0] - 2026-12-26

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.2.0] - 2026-12-25

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.1.0] - 2026-12-23

### Added

- `GemData.grantedSkillSockets`: how many support sockets a skill an item or an
  ascendancy grants has, by the skill's level. The CLI writes it as
  `granted_skill_sockets.json`. Reads the new table `GrantedSkillSocketNumbers`.
- `Gem.ascendancies`: the ascendancies whose passives grant the skill, `{ id, name }`
  (`GemAscendancy`), the id as tree-extractor's `ascendancyId`. Reads the new table
  `Ascendancy` and `PassiveSkills.Ascendancy`.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [2.14.0] - 2026-12-22

### Added

- `Gem.socketArt` (#72): the art a lineage support shows in a socket of the skills
  window, two UIImages sprite names (`GemSocketArt`), decoded by `buildGemIcons`.
  Reads the new table `SupportGemSocketedVisualIdentity` and
  `SupportGems.VisualIdentity`.
- `Gem.maxSupportSockets` (#72): the most support gems a skill gem takes, from its
  item template. Reads `BaseItemTypes.InheritsFrom`.
- `GemData.kalguuranSupportLimits` (#72): how many Kalguuran supports a character
  may socket, by level. The CLI writes it as `kalguuran_support_limits.json`. Reads
  the new table `KalguuranSupportGemLimitPerLevel`.
- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

## [2.13.0] - 2026-12-21

### Added

- `Gem.type` (#87): `active`, `support` or `meta`, `SkillGems.GemType` as the game
  names it: a gem of `kind` `spirit` is of the item class "Meta Skill Gem". `kind`
  is unchanged.

### Fixed

- `Gem.origins` has `itemBase` for the skills a base's implicit grants (#89), from
  the new table `CharacterSkillDisplayMods`: the Parry of a Parrying Dagger and of
  the two-handed Flourished and Balanced Longsword had none, as if the game gave
  them no more. Spear Throw, Raise Shield, Shrapnel Trap and the two other Parry
  gems have it beside `weapon`.
- DATA.md: the tooltip's separator is in a table, `ItemFrameType`.

## [2.12.1] - 2026-12-21

### Changed

- README: links to the Gems sheet in the Explorer (poe2-toolkit.rajtik.com).

## [2.12.0] - 2026-12-21

### Added

- `Gem.skillName` (#79): the skill's name as an item that grants it names it
  on its "Grants Skill" line (`ActiveSkills.DisplayedName` of the gem's first
  effect): "Skeletal Warrior Minion" for the gem "Skeletal Warrior", "Compose
  Requiem" for "Requiem". Null for a support. tooltip-core names a unique's
  skill line by it.

## [2.11.2] - 2026-12-16

### Fixed

- 14 stat lines over a gem's level range showed only the last level where the
  game words the first one apart: "Limit (1-3) Volcanoes" in place of "Limit 3
  Volcanoes", "Limit (1-2) Totems", Chaos Bolt's "(1-3) Withered Debuffs",
  Vine Arrow's plants, Engage's and Disengage's Frenzy Charges (#53, through
  ggpk's `renderRange`).

### Changed

- Depends on `@poe2-toolkit/ggpk` ^1.11.0, which has the fix above.

## [2.11.1] - 2026-12-16

### Fixed

- README: the `supportBrackets` example says the character it assumes, three
  Dex supports socketed, for its `{ dex: 20 }`.

## [2.11.0] - 2026-12-15

### Added

- `GGPK_COLUMNS`: the columns the extractor reads, per table of
  `GGPK_TABLES`, to give to `@poe2-toolkit/ggpk`'s `exportTables`. Decoding
  only these, a column the extractor does not read cannot fail the export
  after a patch. A test keeps it in step with `GGPK_TABLES` and the code.

### Changed

- README: the example decodes the tables it needs with `@poe2-toolkit/ggpk`'s
  `exportTables` first, the CLI section with `poe2-export-tables`, and the
  install line has `@poe2-toolkit/patch-version`, which the example imports.
- Needs `@poe2-toolkit/ggpk` `^1.9.0`, which has `exportTables`.

## [2.10.0] - 2026-12-15

### Added

- `Gem.origins`: the ways a player gets a gem (#34), in `GEM_ORIGINS` order:
  cut from an uncut gem (`SkillGems.CraftingTypes`), a lineage support, a
  passive (`PassiveSkills.GrantedSkill`), a mod (`ModGrantedSkills`), an item
  base (`ItemInherentSkills`), a weapon's default attack
  (`CharacterMeleeSkills`), a Remnant recipe (`Expedition2Recipes`), another
  gem (`SkillGems.BaseSkillGem`). Empty for a gem the game no longer gives.
- `Gem.weaponPairs`: the weapon pairs a default attack is the attack of, main
  and off hand as `ItemClasses.Id` (`CharacterMeleeSkills`), which tell
  same-named attacks apart: Claw Stab (`Claw` + `Any`) from its dual wield
  variant (`Claw` + `Claw`).

### Changed

- `buildGems` needs five more tables and two more `SkillGems` columns. A
  caller that decodes the tables itself must add them: the tables
  `PassiveSkills` (`GrantedSkill`), `ModGrantedSkills` (`Skill`),
  `ItemInherentSkills` (`SkillsGranted`), `CharacterMeleeSkills` (`MainHand`,
  `OffHand`, `SkillGems`) and `Expedition2Recipes` (`Reward`), now in
  `GGPK_TABLES`, and `SkillGems.CraftingTypes` and `BaseSkillGem`. Without a
  table the source throws reading it; without a column `buildGems` throws,
  rather than mark every gem as one the game no longer gives.

## [2.9.0] - 2026-12-15

### Added

- `Gem.supportRequirement`: what a support takes of the character's support
  gem capacity, the tooltip row "Support Requirements: +5 Int" (#42). 5 points
  of each attribute the gem weighs, the number from the game's text
  (`ClientStrings.SupportGemCountInfoPopup`), exported as
  `SUPPORT_ATTRIBUTE_POINTS`; `null` for a skill gem and for a support that
  weighs no attribute. `supportRequirement` gives it from a gem's weights.
- `supportBrackets`: the number the game prints in brackets after a support's
  requirement, "+5 Dex (10)", from the character's socketed supports: the
  points of the attribute they all take, the gem itself included, checked in
  the game (#42). For tooltip-core's `supportBrackets`.
- `@poe2-toolkit/gem-extractor/support-requirement`: `supportBrackets`,
  `supportRequirement` and `SUPPORT_ATTRIBUTE_POINTS` alone, for a page.

## [2.8.0] - 2026-12-15

### Added

- Which skills a support can support (#44): `Gem.skillTypes` and
  `GrantedSkill.skillTypes`, a skill's types and its minions' types
  (`ActiveSkills.ActiveSkillTypes`, `MinionActiveSkillTypes`) and
  `cannotBeSupported`; `Gem.supportRule` and `GrantedSkill.supportRule`, a
  support's required, excluded and added types and its flags
  (`GrantedEffects.AllowedActiveSkillTypes` and its neighbours), named by
  `ActiveSkillType.Id`. `canSupport`, `withSupportTypes` and
  `typeExpressionMatches` evaluate them as Path of Building does. Reads the
  `ActiveSkillType` table and new columns of `ActiveSkills` and
  `GrantedEffects`.
- `supportPanel`: a player's skills split into the ones a support supports and
  the ones it does not, as the game's support tooltip lists them since
  1.0.0.4.3 (#44), ready for tooltip-core's `supportPanel` input; `panelSkill`
  reads a skill gem with its socketed supports into one of its skills.
- `@poe2-toolkit/gem-extractor/skill-types`: the skill type functions alone,
  with nothing node-only behind them, for a page.

## [2.7.0] - 2026-12-14

### Added

- The game's keyword links beside every text the player reads, each only where
  the text carries one (#40): `Gem.tagsMarkup`, `Gem.descriptionMarkup`,
  `GrantedSkill.descriptionMarkup`, `WeaponRequirement.textMarkup`,
  `GemStatLine.markup`, `GemStatRange.statsMarkup`,
  `GemRangeStatSet.statsMarkup` and `qualityRangeMarkup` on a level and a
  skill. The plain fields are unchanged. Stat lines are rendered through
  `renderBlock`'s `markup` option, so it needs `@poe2-toolkit/ggpk` `^1.8.0`.
- `SkillScaling.tierRange`: the level range from the gem's tier
  (`SkillGems.CraftingLevel`), where the game makes the gem, as poe2db shows
  it; `range` is unchanged (#40).
- `SkillScaling.label`: the label of a skill's first stat set, which names its
  tab in the game's gem tooltip (#40); `labelMarkup` keeps its keyword links.
- `GrantedSkill.nameMarkup`: a further skill's name as the game writes it, with
  its inline image mark (`<<support_context_spell>>`).

### Fixed

- `GrantedSkill.name` kept the game's inline image mark of a support's context:
  "Accelerated Growth (<<support_context_spell>>)" now reads "Accelerated
  Growth (Spell)", the mark kept in `nameMarkup` (28 skills in 1.0.0.3.3). A
  name's keyword links are read as their shown text too.

## [2.6.0] - 2026-12-13

### Added

- `Gem.maxLevel`: the level the gem reaches without `+level` bonuses, as Path
  of Building's `naturalMaxLevel` (its progression's `ItemExperiencePerLevel`
  rows, 1 for a support), 20 for a skill gem in 1.0 (#22).
- `GemScaling.range`: the stat lines from the first level to `maxLevel` as one
  range, each changing number as `(first-last)`, for the first stat set and the
  further ones, rendered as Path of Building renders a granted skill (#23). A
  line the game shows at one level only keeps that level's text. Needs
  `@poe2-toolkit/ggpk` `^1.7.0` for `renderRange`.
- `GemLevelScaling.costs`: what a level costs, resource by resource
  (`CostTypes`), each amount divided as the game divides it and with the game's
  text ("81 Mana", "6 Mana per second"); `costMultiplier` and
  `reservationMultiplier`, a support's multipliers. `reservation` is documented
  as a flat Spirit reservation (#24).
- `GemScaling.qualityRange`: the quality bonus from 0 to 20 quality,
  `"Chains +(0-2) times"`, as Path of Building shows it (#25).
- `GemScaling.grantedSkills`: the further skills a gem grants
  (`GemEffects.AdditionalGrantedEffects`), each with its id, name, description,
  weapon requirement and the same levels, range and quality as the main skill;
  `GemScaling.displayOrder`, the order the game lists them in, and
  `skillDisplayOrder`, which resolves it (#27). 263 gems grant 297 skills in
  1.0.0.3.3.
- `Gem.families`: a support's families (`SupportGemFamily`), by id and name.
  Supports that share one do not stack (#26).
- `Gem.weaponRequirement`: the weapons a skill needs, its item classes and the
  text the game shows after "Requires:" (#28). Every class the data lists is
  kept, where Path of Building drops the ones its own map lacks.
- `GemLevelScaling.attackSpeed`, `attackTime` and `attackDamage`, and
  `GemStatSet.attackDamage`: an attack's numbers against its weapon, as Path of
  Building reads them (#29). `castTime` keeps its meaning.
- Exported types `GemFamily`, `WeaponRequirement`, `GrantedSkill`,
  `SkillScaling` and `GemStatSet`.
- `Gem.tier`: the tier the tooltip shows, from the column dat-schema names
  `SkillGems.CraftingLevel` and Path of Building reads as `Tier`; it matches
  Path of Building for every gem it has (#36). The README's old doubt came
  from dat-schema's `Tier`, another column.
- `Gem.flavourText`: a support's flavour text, the game's lines trimmed (#31).
- `GemLevelScaling.storedUses`: the uses of its cooldown a skill stores (#30).
- `flavourLines`: the flavour text helper, exported.
- `GemStatRange` carries the tooltip's numbers at both ends of the range:
  `costs` with the game's text ("(8-81) Mana"), `cooldown`, `storedUses`,
  `reservation`, `attackSpeed`, `attackTime`, `attackDamage` and the crit
  chances, each `{ from, to }`, and each further set's `attackDamage` (#38).
  Types `GemRangeNumber`, `GemRangeCost` and `GemRangeStatSet` exported.
- `GemLevelScaling.qualityStats` and `qualityRange`: the quality bonus at each
  level (#35).

### Changed

- The source must now serve the `CostTypes` table and the
  `GrantedEffects.CostTypes` and `GrantedEffectsPerLevel.ReservationMultiplier`
  columns (`GGPK_TABLES` lists every table). It must also serve
  `SupportGemFamily`, `ActiveSkillWeaponRequirement`, `WieldableClasses`,
  `ItemClasses`, `ItemClassCategories` and `ClientStrings`, and the columns
  `GrantedEffects.Id`, `ActiveSkills.WeaponRequirements`,
  `GemEffects.AdditionalGrantedEffects`/`GrantedEffectDisplayOrder`,
  `GrantedEffectsPerLevel.AttackSpeedMultiplier`/`StoredUses`,
  `SkillGems.CraftingLevel`, `SupportGems.FlavourText`, the `FlavourText` table and
  `GrantedEffectStatSetsPerLevel.BaseMultiplier`.
- `Gem.description` is trimmed: 29 of the game's texts end in a space, one
  starts with one (#33).

### Fixed

- A quality bonus whose stat the set it applies to does not describe is looked
  up in the description files of the gem's other shown sets (never a `Hidden`
  one). Eight gems gain their quality
  line in `qualityStats` and `qualityRange` (Blade Vortex, Storm Lance, ...). A
  stat a file hides (`no_description`) stays hidden, and one no file of the gem
  describes stays out as before (#32).
- Blade Vortex's "Blades orbit you every 540 seconds" reads "every 0.67
  seconds", through `@poe2-toolkit/ggpk` 1.7.0's turn-rate handler (#37).
- A quality line that shares its description with a stat of the skill shows
  that stat's value, where it showed 0 as Path of Building does: Arctic
  Armour's "Gains a Stage every 0.73 seconds, up to a maximum of (0-1)
  Stages", and Self Sacrifice, Plague Bearer and Stone Ward. The game's own
  wording for a bonus alone is kept, and two bonuses one line words together
  make that one line (Pounce's Predator's Mark, which had none) (#35). `GemScaling.qualityStats` and
  `qualityRange` are those of the gem's natural max level.

## [2.5.0] - 2026-12-13

### Added

- `GemData.tooltipArt` and `GEM_TOOLTIP_ART`: the art the game draws every gem
  tooltip with (title bar, lineage title bar, the background of a gem with no
  hover image, the stat line band, the separator, the icon frame), as UIImages
  sprite names. No table points to it; the set is the one Path of Building's
  gem tooltip uses. `buildGemIcons` decodes it with the rest, and the CLI writes
  the names to `gem_tooltip_art.json` (#19). Data without `tooltipArt` (from an
  older version's files) still works: `buildGemIcons` falls back to
  `GEM_TOOLTIP_ART`.
- `Gem.lineage`: whether the gem is a lineage support (`SupportGems.IsLineage`),
  whose tooltip takes the lineage title bar. The `Lineage` tag misses three of
  them.

## [2.4.0] - 2026-12-13

### Added

- `GGPK_TABLES`: the GGPK tables the extractor reads, for a caller that decodes
  the tables itself and wants only these.
- `Gem.itemArt`: the DDS path of the gem as an item (its base item's
  `ItemVisualIdentity`), which `buildGemIcons` decodes beside the icon. Every
  gem has one, including the 39 supports whose `icon` is null (#20). `icon` is
  unchanged.

### Changed

- The source must now serve the `ItemVisualIdentity` table and the
  `BaseItemTypes.ItemVisualIdentity` column, which `itemArt` is read from. A
  source that decodes its own tables needs to add them (`GGPK_TABLES` lists
  every table); one that lacks them throws reading the missing file.

## [2.3.0] - 2026-12-13

### Added

- `Gem.nameTemplate`: the game's own name of a gem whose name has a `{0}` slot
  (`"Spectre: {0}"`), set only on those gems. The game fills the slot per gem
  instance with the bound monster, so a consumer that knows the monster can
  fill it the same way.

### Changed

- `name` of such a gem no longer carries the slot: `"Spectre: {0}"`,
  `"Companion: {0}"` and `"Soul Crystal: {0}"` are now `"Spectre"`,
  `"Companion"` and `"Soul Crystal"`, in `gems`, `requirements` and `scaling`.
  Every other name is unchanged.

## [2.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [2.1.0] - 2026-12-01

### Added

- `poe2-gem-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [2.0.3] - 2026-12-01

### Changed

- The `gemStatRequirement` doc comment says the formula matches PoB's
  `calcLib.getGemStatRequirement` rather than being ported from it.

## [2.0.2] - 2026-11-30

### Fixed

- A stat description file that includes itself, directly or through others, no
  longer hangs the build.

## [2.0.1] - 2026-10-14

### Fixed

- Gem tooltips are built the way PoB builds them: each stat set's stats render
  together through its own description scope, further stat sets are included,
  the required level comes from the gem's level progression, quality bonuses
  stay whole and are left off supports, and gems GGG names as unreleased are
  dropped.
- Quality bonus and stat table lines render.
- Requires `@poe2-toolkit/ggpk` `^1.2.0`.

## [2.0.0] - 2026-09-05

### Changed

- **Breaking:** hover art now decodes from both forms `SkillGems.UI_Image`
  takes: a DDS path, or the UIImages sprite name it switched to in patch 4.5.5.
  The PNG is keyed by the reference plus `.png` either way, so appending `.png`
  to `hoverImage` stays the rule if GGG switches form again. Until now a
  sprite-name reference decoded to nothing and the art was silently absent.
- **Breaking:** `buildGemIcons` takes a `GemIconSource` (`DdsSource` plus
  `uiSprite`) instead of a bare `DdsSource`. Any `@poe2-toolkit/ggpk` source
  satisfies it, and `extractGems` was already typed that way.
- `hoverImage` is documented as the raw `UI_Image` reference in whichever form
  the patch holds, rather than specifically a DDS path.
- Pinned `@poe2-toolkit/ggpk` to `^1.1.0` for `decodeSpriteIcons` and the
  sprite-index race fix that makes concurrent sprite decoding usable.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.6.2 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.6.2] - 2026-07-17

### Changed

- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the current minimum version.

## [0.6.1] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.

## [0.6.0] - 2026-07-14

### Added

- Tooltip scaling and hover art for gems.

## [0.5.0] - 2026-07-02

### Fixed

- Pinned `@poe2-toolkit/ggpk` to `^0.4.0` so the uncompressed DX10 icon
  decoder is actually pulled in (`^0.3.0` excluded it).

## [0.4.1] - 2026-07-02

### Changed

- Documented output contracts and added field-level JSDoc.

## [0.4.0] - 2026-06-27

### Added

- Gem data and icon extraction.

## [0.3.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.3.0 release.

## [0.2.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.2.0 release.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
