# Changelog

All notable changes to `@poe2-toolkit/skillpanel-scene` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Fixed

- A skill of one fixed level (Pinnacle of Power) has no level in its row, as in the game (#152): it showed 23 with 3 levels from
  global modifiers, 20 without. `PanelGem` reads `minLevel` and `maxLevel` for it, which gem-extractor's data has; without
  them the level shows as before.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- `SceneText.width` on a skill's and a command's name: the width it has before the place of the level (#171).

## [5.8.0] - 2026-12-29

### Added

- A row's level counts `SkillInstance.levelFromGlobalModifiers` (#121), and `level.changed` is `true`
  where the two changes together change the number, as the game's skills window shows it.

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

- A row's level is the one the skill works at (#106): the gem's own with
  `SkillInstance.levelFromCorruption`, as the game's skills window shows it.

### Fixed

- `SceneRow.level.changed` (#118): whether corruption changes the level, which the game draws in blue.

## [5.3.0] - 2026-12-26

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.2.0] - 2026-12-25

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.1.0] - 2026-12-23

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [0.1.1] - 2026-12-22

### Changed

- README: links to the Skills sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.1.0] - 2026-12-22

### Added

- The package (#72): `buildScene(data, skills, options)`, the skills window with a
  character's skills in it.
