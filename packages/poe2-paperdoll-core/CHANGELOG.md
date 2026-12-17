# Changelog

All notable changes to `@poe2-toolkit/paperdoll-core` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0]

### Added

- The package (#62): the paper doll as a scene any view draws.
  `buildScene(data, equipment, weaponSet)` places each item of item-core in
  its slot of paperdoll-extractor's panel: its art at its size in cells,
  centred, its sockets in a row over it with each augment's socket art
  (rune-extractor's `socketArtShown`), the weapon set shown in the big slots and
  the other set's items in the small ones, the tabs' art for the set shown,
  and the charm slots the belt opens. `slotTakes` says whether a slot takes
  an item (its `inventoryType`, a one-hand weapon but a spear in the off
  hand too),
  `charmSlots` how many charm slots a belt opens ("Has (1-3) Charm Slots" as
  rolled, at the top of its range where no roll is given).
- What only some characters have (#62): `buildScene`'s `options`
  (`SceneOptions`), `weaponSets: 3` for the third weapon set (`Weapon3`,
  `Offhand3`, its tabs, two small slots a side) and `thirdRing` for `Ring3`,
  drawn on its own `frame`. The scene's `view` is the panel from its top frame
  down; a small slot's item keeps its sockets.
