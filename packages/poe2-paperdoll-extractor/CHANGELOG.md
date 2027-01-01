# Changelog

All notable changes to `@poe2-toolkit/paperdoll-extractor` are documented
here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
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

- **Breaking:** `jewelSockets.fills` is keyed by the ids of the jewels' bases, not their names (#182).

### Fixed

- The PNGs have the game's colours where they are half transparent, which were too dark (#144). Extract the art again.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- `tattoos`: the runes tattooed on the body, their button, their panel and its five sockets (#169). It reads two tables
  more, `ChakraSlots` and `ItemClasses`.
- The slots `Charm4` to `Charm6` (`unlockable`) and `charms`: the most charm slots there can be, the stats that add them,
  and the large frame the panel shows from the fourth on, with each slot's place in it (#104).
- The slots of the Transcendent limbs, `IncursionArmLeft`, `IncursionArmRight`, `IncursionLegLeft` and
  `IncursionLegRight` (#104): `wornOnly`, with `itemArt`, the picture the slot shows for any limb, and `alone`, its place
  while the other of the pair is not shown. An app that draws every slot of the data must leave out the `unlockable` ones.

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

## [0.3.0] - 2026-12-22

### Added

- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

## [0.2.2] - 2026-12-21

### Changed

- README: links to the Paper doll sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.2.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/ggpk` 2.0 (#70): dat-schema names `ItemBoxPaperDollInventoryLayout`'s `Width`, `Height`, `X`, `Y`, `CellSize` since dat-schema#273, and ggpk decodes an extract kept with an older schema with the latest.

## [0.2.0] - 2026-12-21

### Added

- `jewelSockets` (#73): how an item's jewel sockets are drawn, the jewel
  socket's ring (`JewelSocketEmpty`) and each jewel's fill over it by its base
  (`JewelSocketFilledRed`, `Green`, `Blue`, `Diamond`); the sprites are in the
  bundle's icons. New export: the type `PaperdollJewelSockets`.

## [0.1.2] - 2026-12-18

### Changed

- `sockets`: documented as two to a row, `pitch` across and down, `offset`
  to the sockets' centre (paperdoll-core lays them out so). No change to the
  data.

## [0.1.1] - 2026-12-17

### Changed

- Published by the Release workflow, with npm provenance (trusted
  publishing); 0.1.0 was published by hand. No change to the code.

## [0.1.0] - 2026-12-17

### Added

- The package (#61): the equipment panel, the paper doll, as
  `Bundle{data, icons}`. The ten equipment slots from
  `ItemBoxPaperDollInventoryLayout` (size in cells, place on the panel's
  art), the second weapon set at the first set's places, the two flasks and
  three charms with their frames and a charm's locked art, the weapon set
  tabs and the small slots of the other set, which no data places and were
  measured on the game (`source: 'measured'`). The art, 1x and 4K, as PNGs.
  A CLI, `poe2-paperdoll-extract`.
- `PaperdollData.view` (#63): the panel from its top frame, the header's
  corners over it left out.
- The small slots at the size the game draws them (#63): their 4K art's,
  112 x 188, with the frame's `inside` for the item; they sat too small, a gap
  between the left one and the weapon slot.
- The third weapon set (#63): `Weapon3` and `Offhand3` (`weaponSet: 3`,
  `unlockable`), the panel of three sets' tabs and its two small slots a side
  (`sets`, `place`), measured on a screenshot of the game.
- The third ring (#63): `Ring3`, `unlockable`, in its own `frame`
  (`InventoryPanelRingSlot`), over the left ring level with the amulet;
  `source: 'inferred'`, a new origin.
- `PaperdollData.sockets` (#62): how an item's augment sockets sit on its art,
  the empty socket's sprite and its size, measured on the game.
