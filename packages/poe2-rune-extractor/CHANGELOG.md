# Changelog

All notable changes to `@poe2-toolkit/rune-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.1.0] - 2026-12-01

### Added

- `poe2-rune-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [1.0.1] - 2026-10-14

### Fixed

- Runes are exported the way PoB does: slots GGG leaves undisplayed are labelled
  by their category id, bonded effects are included, every DNT core is dropped,
  names are trimmed, multi-line stats keep real newlines and lines are listed
  in description order.
- Requires `@poe2-toolkit/ggpk` `^1.2.0`.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.4.2 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.4.2] - 2026-07-17

### Changed

- `extractRunes` now decodes rune icons and socket UI textures concurrently
  instead of one after the other.
- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the current minimum version.

## [0.4.1] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.
- Dropped stale "data only" wording from the docs.

## [0.4.0] - 2026-07-02

### Added

- Extract item-socket UI textures.

## [0.3.0] - 2026-07-02

### Fixed

- Pinned `@poe2-toolkit/ggpk` to `^0.4.0` so the uncompressed DX10 icon
  decoder is actually pulled in (`^0.3.0` excluded it).

## [0.2.0] - 2026-07-02

### Added

- Decode rune icons into the bundle.

## [0.1.0] - 2026-06-27

### Added

- Initial soul-core / rune data extractor.
