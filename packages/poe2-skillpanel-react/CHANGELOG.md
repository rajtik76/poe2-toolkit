# Changelog

All notable changes to `@poe2-toolkit/skillpanel-react` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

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

- No changes in this package: released with the rest of the toolkit at one version.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Fixed

- A long skill name ran under its level ("Whispers of the Damned"): it goes on on a second line, as in the game (#171).
  A command's breaks at the same width ("Command: Ruzhan's Trap"), not at its box, its lines a little further apart.
  It needs `SceneText.width` of skillpanel-scene: without it a name stays in one line.

## [5.8.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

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

### Fixed

- The level's number is blue where corruption changes it, as in the game (#118):
  `--poe2-skillpanel-level-changed`.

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

- The package (#72): `SkillPanelView`, the skills window drawn from
  skillpanel-scene's scene, its supports dragged between sockets and its
  skills between slots, into meta gems and out of them.
