# Changelog

All notable changes to `@poe2-toolkit/patch-version` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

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

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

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

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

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

## [1.1.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.0.1] - 2026-12-01

### Fixed

- The `bin` path is written the way npm stores it, so `npm publish` no longer
  warns that it was "invalid and removed".

## [1.0.0] - 2026-12-01

### Added

- `currentPatch()` asks GGG's patch server which PoE2 patch it serves now.
- `resolvePatch(patch)` passes a literal version through and resolves
  `"latest"` to the live one.
- `readCdnUrl()` and `versionFromCdnUrl()` for reading a raw reply over a
  transport of your own.
- `poe2-patch-version` CLI that prints the live version.
