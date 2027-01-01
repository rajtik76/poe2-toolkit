# Changelog

All notable changes to `@poe2-toolkit/tree-scene` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- `buildAtlasScene(data, id, { allocation })`: the scene of one of the Atlas' seven trees (#188), with its background and
  points counter in `Scene.atlas`. `PlacedNode.atlasRoot` marks its root, which `nodeAt` does not hit, `PlacedNode.option` the
  number of a picked option.
- The type `AllocationOutcome` of tree-core is handed on.

### Fixed

- `PlacedConnection.arc.orbit` of an arc along the ring both nodes sit on is that ring, not 0.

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

### Added

- `Scene.questRewards` (#133, `PlacedQuestReward`): every quest's passive on the ring around the
  ascendancy, with the icon, frame and number the game draws it by. `project` projects them
  (`ScreenScene.questRewards`, `ScreenQuestReward`) and `nodeBounds` frames one by its id.
- `questRewardAt(scene, viewport, sx, sy)`: the quest reward under a pixel.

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

### Added

- `Scene.jewelRadii` (`PlacedJewelRadius`, #95): the circles of the jewels in
  allocated sockets, with the nodes inside; `ScreenScene.jewelRadii` has them in
  screen pixels. A `Scene` built by hand needs the field too, empty for none.

## [5.1.0] - 2026-12-23

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [1.0.1] - 2026-12-22

### Changed

- README: links to the Tree sheet in the Explorer (poe2-toolkit.rajtik.com).

## [1.0.0] - 2026-12-22

### Added

- The passive tree's geometry, moved out of `@poe2-toolkit/tree-core` 3.8 as it
  was (#71): `buildScene`, the projection and hit-testing, the hub layout, the
  framing bounds, `nodeTargetSize` and `spriteManifest`, with their types.
