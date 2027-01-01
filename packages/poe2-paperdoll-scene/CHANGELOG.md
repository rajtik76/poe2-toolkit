# Changelog

All notable changes to `@poe2-toolkit/paperdoll-scene` are documented here.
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

- **Breaking:** the items are named by the game's id, the key item-extractor now has (#182).
- **Breaking:** the augments are named by the game's id, the key rune-extractor now has, and `DollAugment` has their `name` (#182).

### Added

- `SceneItem.name` and `SceneJewelSocket.name`: the name the game shows (#182).
- `SceneSocket.name` and `SceneTattoo.name`: the name of the augment in the socket (#182).

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- `PaperdollScene.tattoos`, the runes on the body with their panel, by the options `tattoos` and `tattooedRunes` (#169).
- The charms' large frame and its six slots, the Transcendent limbs' slots, and `options.slots`, the slots to show in place
  of those the game would; `shownSlots` is handed on from paperdoll-core (#104).
- `SceneSlot.emptyArt`, the picture of an empty limb slot, and `SceneSlot.closed`, a slot shown that the character has not.

### Changed

- `DollAugment` has what paperdoll-core reads of an augment beside its art (`slotClasses`, `slotFlags`, `type`,
  `effectStats`), so that the charm slots augments add are opened (#166). rune-extractor's data has them all; an augment
  written by hand needs `slotClasses` and `slotFlags`.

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

### Fixed

- The two sockets of an item one cell wide (a staff) are drawn one under the
  other, as the game draws them, not side by side (#99).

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

- README: links to the Paper doll sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.1.0] - 2026-12-22

### Added

- The paper doll's scene, moved out of `@poe2-toolkit/paperdoll-core` 0.2 as it
  was (#71): `buildScene` and its types. The data it takes is
  `PaperdollSceneData`.
