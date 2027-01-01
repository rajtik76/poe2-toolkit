# Changelog

All notable changes to `@poe2-toolkit/stat-descriptions` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Added

- The package (#189): the reader of the game's stat description files and the renderer of stats, until now
  `@poe2-toolkit/ggpk/stat-descriptions`, by the same names.
- `isNamedStat(index, statId)`: whether a line writes a name in place of the stat's value (Mageblood's legacy, a skill, a
  passive).

### Fixed

- A value of a `..._if_required` handler that rounds to a zero at its end keeps it, as the game writes it (#157): a Temporalis
  rolled at -1998 ms is "-2.00 seconds", one at -2000 "-2 seconds". Both were "-2".
