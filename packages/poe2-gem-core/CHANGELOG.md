# Changelog

All notable changes to `@poe2-toolkit/gem-core` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Added

- `fixedLevel(gem)`: the level of a gem that has one alone (Pinnacle of Power, 20) (#152).
- The rules of gems, until now entries of `@poe2-toolkit/gem-extractor` (#189), unchanged and by the same names: which skills a
  support supports (`canSupport`, `supportPanel`, `panelSkill`, `withSupportTypes`, `typeExpressionMatches`), what it takes of a
  character (`supportRequirement`, `supportBrackets`, `SUPPORT_ATTRIBUTE_POINTS`) and a quality bonus at any quality
  (`qualityLines`, `bonusLines`, `bonusRange`, `RANGE_QUALITY`), with their types.

### Changed

- It depends on `@poe2-toolkit/stat-descriptions` in place of `@poe2-toolkit/gem-extractor`, which now depends on it (#189).
  Installing it brings no reader of the game's files (`@poe2-toolkit/ggpk`, `pathofexile-dat`).

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** a skill and its supports name each gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `SkillInstance.levelFromGlobalModifiers` (#121): the levels the character's modifiers add to a skill.

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.4.0] - 2026-12-27

### Added

- `gemLimits(gem, corrupted)` (#106): how far a gem's level and quality go, 20 and 20%, and a
  corrupted one's, a level more or fewer and 23%. A gem of one fixed level (`minLevel`) stays at it.
- `SkillInstance.corrupted` and `SkillInstance.levelFromCorruption`.
- `SkillInstance.twiceCorrupted` (#105): a gem corrupted a second time.

### Fixed

- The docs of `grantedSocketCount` (#118): for an item's skill it takes the highest level the item
  allows, not the level the character has the skill at.

## [5.3.0] - 2026-12-26

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.2.0] - 2026-12-25

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.1.0] - 2026-12-23

### Added

- `grantedSocketCount`: the support sockets a skill an item or an ascendancy grants
  has at its level, from gem-extractor's new `grantedSkillSockets`.
- `grantedSkillLevel`: the level an ascendancy's skill has for a character's level.
- `GrantedSkillData`, what the two read. `GemCoreData` is unchanged.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [0.1.1] - 2026-12-22

### Changed

- README: links to the Skills sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.1.0] - 2026-12-22

### Added

- The package (#72): a skill as a player has it. `newSkill`, `withSupportSockets`,
  `socketSupport` and `unsocketSupport` for its sockets, `supportProblem` and
  `characterSupportProblem` for which support goes where, `supportCapacity` for the
  skills window's capacity line, `kalguuranLimit`, `moveSupport` and `moveProblem` for
  a support moved between sockets, `moveSkill` and `skillMoveProblem` for a skill
  between slots. A meta gem's sockets take skills by its own rule; `panelSkills`
  lists them for a support's tooltip, `swapSocketedSkill` and `socketedSkillProblem`
  change one over with a slot's.
