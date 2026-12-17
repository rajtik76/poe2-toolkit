# Changelog

All notable changes to `@poe2-toolkit/paperdoll-extractor` are documented
here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0]

### Added

- The package (#61): the equipment panel, the paper doll, as
  `Bundle{data, icons}`. The ten equipment slots from
  `ItemBoxPaperDollInventoryLayout` (size in cells, place on the panel's
  art), the second weapon set at the first set's places, the two flasks and
  three charms with their frames and a charm's locked art, the weapon set
  tabs and the small slots of the other set, which no data places and were
  measured on the game (`source: 'measured'`). The art, 1x and 4K, as PNGs.
  A CLI, `poe2-paperdoll-extract`.
- `PaperdollData.sockets` (#62): how an item's augment sockets sit on its art,
  the empty socket's sprite and its size, measured on the game.
