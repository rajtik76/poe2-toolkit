# Changelog

All notable changes to `@poe2-toolkit/paperdoll-react` are documented here.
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

- An item and a jewel are read out by their names, not their ids (#182).
- A socket and a rune on the body are read out by the augment's name, not its key, which is the game's id now (#182).

### Fixed

- A socket no longer takes the mouse past its ring: the squares round the sockets left almost nothing of an item with four
  runes to open its tooltip from. It is round now, for a jewel socket too, and reaches 8 reference pixels further
  (`SOCKET_REACH`) only where the main pointer is a finger.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- The runes on the body (#169): their button on the doll, which opens the panel over it, and `TattooPanel` for an app that
  draws it elsewhere. It reads `PaperdollScene.tattoos`: a scene made by hand needs it, `null` for none.
- An empty limb slot's picture, dimmed (`.poe2-paperdoll-empty`, `--poe2-paperdoll-empty-opacity`) (#104). It reads
  `SceneSlot.emptyArt`: a scene made by hand needs it.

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

### Changed

- **Breaking:** takes its scene from `@poe2-toolkit/paperdoll-scene` (#71), which
  now holds `buildScene`, in place of `@poe2-toolkit/paperdoll-core`.
- Its tooltips go through tooltip-react's `useHoverTooltip` (#72), which took its code
  over. `placeTooltip` is still exported here.

### Fixed

- A tooltip opened by a tap closed at once on iOS. It stays until a touch elsewhere.
- A tooltip is never wider than the area it can be seen in: on a phone it was cut.

## [0.2.6] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/paperdoll-core` 0.2.6, `@poe2-toolkit/tooltip-core` 0.12 and `@poe2-toolkit/tooltip-react` 0.7.5.

## [0.2.5] - 2026-12-21

### Changed

- README: links to the Paper doll sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.2.4] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/paperdoll-core` 0.2.4 and `@poe2-toolkit/tooltip-core` 0.11.2.

## [0.2.3] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/paperdoll-core` 0.2.3 and `@poe2-toolkit/tooltip-core` 0.11.1.

## [0.2.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/paperdoll-core` 0.2.2, `@poe2-toolkit/tooltip-core` 0.11 and `@poe2-toolkit/tooltip-react` 0.7.2.

## [0.2.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.10, `@poe2-toolkit/tooltip-react` 0.7.1 and `@poe2-toolkit/paperdoll-core` 0.2.1.

## [0.2.0] - 2026-12-21

### Added

- Draws an item's jewel sockets (paperdoll-core's `jewelSockets`, #73): the
  ring and the jewel's fill over it, in the big slots and the small ones.
  Restyle them as `.poe2-paperdoll-jewel`. An empty one takes no pointer (its
  item's tooltip shows); one holding a jewel is a target of its own
  (`PaperdollTarget` `jewel`: the slot, the item, the jewel socket and its
  index), its tooltip alone beside its jewel socket, as an augment's is (#77):
  only the tooltip of what the pointer is on shows. The tooltip is as wide as
  it is, never squeezed into the room left in the doll (the popup is
  `width: max-content`).

### Changed

- A tooltip that fits on no side of what it is about (`placeTooltip`) is moved
  into the area it can be seen in, over what it is about rather than past the
  window's edge.
- The tooltip is placed again whenever its size changes after it opened (a
  font or the other tooltip of a pair arriving: a `ResizeObserver` on it), not
  left where its first size put it.

## [0.1.2] - 2026-12-17

### Changed

- Needs `@poe2-toolkit/tooltip-core` ^0.8.0 and `@poe2-toolkit/tooltip-react`
  ^0.6.0: an app on their new versions gets one copy of each, not two.

## [0.1.1] - 2026-12-17

### Changed

- Published by the Release workflow, with npm provenance (trusted
  publishing); 0.1.0 was published by hand. No change to the code.

## [0.1.0] - 2026-12-17

### Added

- The package (#63): `PaperdollView` draws paperdoll-core's scene: the
  panel's art, each item's art in its slot, its sockets (the ring and the
  augment's socket art), the locked
  charm slots, the weapon set tabs (`onWeaponSet`) and the other set's items
  in the small slots. An item's tooltip on its art and a socketed augment's on
  its socket, by pointer or focus, through tooltip-react (`TooltipView`, held
  with Alt or the pin as `useTooltipPin` holds it). `onSelect` for a click
  on an item or a socket. Drawn at any `width`, the
  4K art with `hiRes`, the scene's `view` of the panel, a slot's own `frame`
  (the third ring's) and the sockets of the small slots' items. The tooltip
  goes beside what it is about, never over it (`placeTooltip`), scaled by
  `tooltipScale`, takes no pointer unless held, and closes a moment after the
  pointer leaves; a socket takes the pointer `SOCKET_REACH` past its ring.
- For an app over the doll (#64): a two-handed weapon's `ghost` drawn dimmed
  in its empty off hand; `onSelect` with an empty slot (`PaperdollSelection`,
  `kind: 'slot'`); `slotOverlay`, the app's own drawing over each slot;
  `highlighted`, the slots outlined. `tooltips.tooltip(target, { alt, held })`: the
  tooltip is told Alt is down, for the game's advanced view, and whether it is
  held (by Alt or its pin);
  `tooltips.className` and `tooltips.gemTooltip` go on to `TooltipView`.
