# Changelog

All notable changes to `@poe2-toolkit/tree-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- The Atlas passive tree (#188): `extractTree` gives it as `atlasTree`, `buildAtlasTree(source)` alone, the CLI as
  `atlas-tree/data.json`. It has the shape of the character's tree, so tree-core's `normalizeGggTree` reads it, and the seven
  trees it is made of with their roots, points and art (`atlasTrees`). Decode the tables again: it reads
  `PassiveSkillTrees`, `AtlasPassiveSkillSubTrees`, `PassiveSkillTreeConnectionArt`, three more columns of `PassiveSkills`
  and `PassiveSkillTreeUIArt.Connection`.
- Its art: `atlasTreeGraphics`, `buildAtlasTreeGraphics(source, atlasTree)` alone, has the icons, frames, lines and parts of the
  screen as four atlases and a background per tree. The CLI writes them into `atlas-tree/`.

## [6.1.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `jewelRadii.bases` is keyed by the bases' ids, not their names (#182).
- **Breaking:** `grantedSkill` names the gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Fixed

- The PNGs have the game's colours where they are half transparent, which were too dark (#144). Extract the art again.

## [5.10.0] - 2026-12-30

### Added

- `extraAttributeOptions` of `data.json`: the options a passive adds to every attribute node, in game order, with that
  passive (the Pathfinder's Traveller's Wisdom), and an entry of each in `skillOverrides` (#131). Their icon is in
  the `skills` atlas: extract the art again with the data.
- `statValues` beside `statIds` (#93): what each stat of a passive is worth, raw, on a node, a variant pick, a
  `skillOverrides` entry, a quest reward and a jewel's passive.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `x`, `y`, `icon`, `unlockText` and `description` on the quest rewards of `data.json` (#133): the
  place on the ring around the ascendancy, the icon and the game's words on how to get one. It
  reads three more columns of `PassiveSkillQuestStaticRewards`, `UnlockText`, `Description` and
  `Icon`: decode the tables again.
- The `quest-rewards` atlas (#133): the icons in colour and in grey, the frames and the numbers the
  rewards are drawn with, and its counts in the report.

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Added

- `integerId` on every class of `data.json` and `classes.json`: the game's number of the class (Witch
  1, Warrior 6), which Path of Building uses too. It reads one more column, `Characters.IntegerId`:
  decode the tables again.

### Fixed

- `min_x`, `min_y`, `max_x` and `max_y` of `data.json` are the extent of the tree. They were `null`:
  the nodes an ascendancy shows in place of another's have no place, and were counted too. So
  tree-core's `TreeData.bounds` and tree-scene's `Scene.bounds` had none either.

## [5.5.0] - 2026-12-27

### Added

- `jewelPassives` in `data.json` (#125): the notables Undying Hate puts in place of the tree's,
  by skill id, from a new table, `AlternateTreeExtraPassiveOverridesFromJewelStats`. Decode it
  before extracting. Their icons are in the `skills` atlas, as a notable's.

## [5.4.0] - 2026-12-27

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.3.0] - 2026-12-26

### Added

- `questRewards` in `data.json`: the passives quests grant (Venom Draught,
  Head of the Winter Wolf, ...) by skill id, with their stat lines and, for a
  choice, the reward it belongs to. Path of Building exports them among a
  build's nodes; `nodes` leaves them out as before.
- `quest-rewards.json` next to `data.json`: the same list alone, a few KB.
- Reads one more table, `PassiveSkillQuestStaticRewards`. Decode it before
  extracting.

### Fixed

- A passive's name has no space at its end: seven had one ("Shuriken ", 1.0.1.2.2).

## [5.2.0] - 2026-12-25

### Added

- `jewelRadii` in `data.json` (#95): the sizes of the circles jewels draw, in
  tree coordinates, the jewel bases that have one and the art sets.
  `buildJewelRadii` builds it alone.
- The `jewel-radius` atlas next to the other three, and its counts in the report.
- Reads six more tables (`AlternateTreeArt`, `ClientStrings`, `GameConstants`, `Mods`,
  `PassiveJewelRadii`, `PassiveJewelRadiiArt`) and the column
  `BaseItemTypes.Implicit_Mods`. Decode them again before extracting.

## [5.1.0] - 2026-12-23

### Added

- `ExportNode.grantedSkill`: the skill a node grants, by its gem's key in
  gem-extractor's data (`SkillGemExsanguinate`), on a node, a class or ascendancy
  override and a variant pick (`variantEffects`, `skillOverrides`).
- `ascendancy-skills.json` next to `data.json`, and `ascendancySkills` on
  `TreeBundle`: the ascendancies' nodes that grant a skill (tree-core's
  `ascendancySkills`), a few KB, for apps that should not load the tree.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [2.6.4] - 2026-12-22

### Changed

- Depends on `@poe2-toolkit/tree-core` 4.

## [2.6.3] - 2026-12-21

### Changed

- README: links to the Tree sheet in the Explorer (poe2-toolkit.rajtik.com).

## [2.6.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/ggpk` 2.0 (#70): dat-schema names `PassiveSkills.HideConnection` and `GrantedItem` and `QuestStaticRewards.WeaponPassives` since dat-schema#273, and ggpk decodes an extract kept with an older schema with the latest.

## [2.6.1] - 2026-12-18

### Fixed

- Use the game's `PassiveTreeMainCircleBonuses` sprite for the centre frame.
  It includes the outer band of half arches and the surrounding artwork.
  Fall back to the original frame when the sprite index has no Bonuses entry.

## [2.6.0] - 2026-12-17

### Added

- `hideConnection` on a node whose line the game does not draw (the Smith of
  Kitava notables, the Duelist's weapon masteries), as GGG's export has it,
  from `PassiveSkills.HideConnection` (column 50). Needs
  `@poe2-toolkit/ggpk` ^1.12.0, which names the column so.
- `statIds` (#64): the stats behind a node's lines by id (`Stats.Id` of
  `PassiveSkills.Stats`), on a node, a class override and a variant pick,
  only when it has some. What a rule reads instead of the words: the
  keystones that let an off hand beside a two-handed weapon, the third weapon
  set, the third ring.

### Deprecated

- `applyToArmour`: the same column under a wrong name. It is set on the same
  nodes as `hideConnection`, seven of them weapon masteries, and says nothing
  of armour. Kept for its readers; read `hideConnection`.

## [2.5.1] - 2026-12-16

### Fixed

- README: the sample node is a real one of the data ("Life from Death",
  7344) instead of one the game does not have.
- `ExportNode.flavourText` is typed `string`, what the extractor writes,
  instead of `unknown`: `extractTree`'s `data` now type-checks as the input of
  tree-core's `normalizeGggTree` without a cast.

## [2.5.0] - 2026-12-15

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

## [2.4.1] - 2026-12-14

### Fixed

- The `poe2-tree-extract` command is back. 2.4.0 went out without it: npm 12
  drops a `bin` path that starts with `./` when it publishes.

## [2.4.0] - 2026-12-14

### Added

- `nameMarkup` and `statsMarkup` on a node, a `skillOverrides` entry and a
  `variantEffects` pick: the name and stat lines with the game's keyword links
  (`[Jewel] Socket`, `[Hit|Hits]`), present only when they carry one, so a
  tooltip can underline the word and open its popup (#40). `name` and `stats`
  stay the text the player reads, as before. Needs tree-core 3.6.0 and
  `@poe2-toolkit/ggpk` with `renderBlock`'s `markup` option.
- A class or ascendancy override node carries its own anointment `recipe`, as
  a node on the tree does.

## [2.3.0] - 2026-12-13

### Added

- `GGPK_TABLES`: the GGPK tables the extractor reads, for a caller that decodes
  the tables itself and wants only these.

## [2.2.0] - 2026-12-13

### Added

- `classes.json` next to `data.json`, and `classes` on `TreeBundle`: the
  playable classes with their ascendancies and portrait names (tree-core's
  `classCatalog`), a few KB, for pickers and labels that should not load the
  tree, and for servers in other languages.

### Changed

- Requires `@poe2-toolkit/tree-core` 3.4 or newer. The centre art is named
  through tree-core's naming rule (`classPortraitArt`, `ascendancyPortraitArt`,
  `HUB_RING_ART`); the file names are the same as before.

## [2.1.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [2.0.0] - 2026-12-11

Path of Exile 2 1.0.

### Changed

- **Breaking:** the tables directory must hold `PassiveSkillVariants`, and
  `PassiveSkills` must carry `VariantType`; without `PassiveSkillVariants` the
  export fails. `PassiveSkills.GrantedItem` is read when present: it is unnamed
  upstream (index 72), so name it in a schema correction as
  `scripts/golden-fixtures/run-pathofexile-dat.mjs` does.
- Quest-reward "Boon" nodes (free, with no icon) are left out, as GGG's own
  export leaves them out.
- A node granting more than one passive point reads "Grants N Passive Skill
  Points", as GGG and PoB word it.

### Added

- 1.0 variant nodes: `isMultipleChoiceVariant` and `variantEffects: [{ effect,
  stats }]` in game order, with each pick's name, icon, stats and flavour text
  in `skillOverrides`, the shape of GGG's own export. Unreleased picks are left
  out.
- "Grants Item: ..." for a node that grants an item (1.0's "Maligaro's
  Perfection").

### Fixed

- An unnamed mastery (1.0's bleeding pattern by "Rivers of Blood") is kept, as
  GGG's export keeps it.

## [1.2.0] - 2026-12-01

### Added

- `poe2-tree-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [1.1.1] - 2026-10-14

### Fixed

- A class or ascendancy override node's icon is packed in the frame variant of
  the node it replaces, so a swapped notable no longer renders as an empty frame.
- Override targets and ascendancy starts no longer pack `normal` sprites the
  renderer never asks for.
- `buildGraphics` accepts an older export without a class's `overridePairs`.

## [1.1.0] - 2026-10-14

### Added

- The export now carries the socket, multiple-choice, free-allocate, anointment
  recipe and replacing-ascendancy data PoB exports, plus the Stat6 / Stat7 and
  weapon-set points.

### Fixed

- The tree is exported the way PoB does: unreleased ascendancy nodes and empty
  groups are dropped, markup is stripped from names and stat lines are listed
  in description order.
- Overrides of nodes that are no longer on the tree are dropped.
- Requires `@poe2-toolkit/ggpk` `^1.2.0`.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.6.3 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.6.3] - 2026-07-17

### Changed

- `buildGraphics` now fetches skill-icon and mastery-effect sprites
  concurrently (via `@poe2-toolkit/ggpk`'s `mapConcurrent`) instead of one
  path at a time.
- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the minimum version required (`mapConcurrent`).

## [0.6.2] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.

### Fixed

- Corrected README prose: `maxBasicPoints`/`maxWeaponSetPoints` read as two
  independent budgets, but weapon-set points actually fold into
  `maxBasicPoints`.
- Corrected JSDoc that said "four sprite atlases" - there are three.
- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.3.0` to `^0.4.0` to
  match the actual minimum version required.

## [0.6.1] - 2026-07-16

### Fixed

- Fail loudly instead of silently continuing on undecodable centre art.

## [0.6.0] - 2026-07-02

### Changed

- Documented output contracts and added field-level JSDoc.

## [0.5.0] - 2026-06-26

### Added

- Weapon-set allocation and GGPK-derived point budgets.

### Removed

- Path of Building import support.

## [0.4.0] - 2026-06-25

### Changed

- Clarified in the docs that the `patch` argument is the current server
  version.

## [0.3.0] - 2026-06-24

### Added

- Read `PassiveSkills.UnlockedBy` and emit an `unlockConstraint` (ascendancy
  + unlocking skill ids) for clusters GGG hides until their unlocking
  passives are allocated (e.g. the Druid/Oracle "The Unseen Path" nodes).

### Changed

- **BREAKING:** dropped the baked `skills-disabled` atlas and the
  `desaturate` pass. `TreeAtlases` now carries three atlases (skills, frame,
  mastery-effect-active) instead of four; unallocated icons are tinted at
  render time instead.

## [0.2.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.2.0 release.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
