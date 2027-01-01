# Changelog

All notable changes to `@poe2-toolkit/paperdoll-core` are documented here.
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

- **Breaking:** the items are named by the game's id, the key item-extractor now has, and `DollItem` needs its `name` (#182).
- **Breaking:** the runes on the body are named by the game's id, the key rune-extractor now has (#182).

### Added

- `WornItem.name`: the name the game shows (#182).

### Removed

- **Breaking:** `DollItem.baseVariants` (#182): a base of a shared name is given by its own id.

## [5.10.0] - 2026-12-30

### Added

- `equipmentStats(data, equipment, options)`: what everything worn gives with one weapon set held, stat by stat, each value
  with its slot and what of the item gives it, the runes on the body among them (#93).
- `characterAttributes(base, stats)`: Strength, Dexterity and Intelligence out of the class's own and the stats of the tree and the
  equipment, each with what it is made of, and the stats that change them and are not counted (#93).
- `characterResistances(stats, { areaPenalty })`: Fire, Cold, Lightning and Chaos Resistance as the character panel shows them,
  held at the maximum and uncapped, each with what it is made of, and the stats that change them and are not counted (#173).

## [5.9.0] - 2026-12-30

### Added

- `tattooProblem`, `wornTattoos` and `tattooStats`: which rune goes in which socket on the body, and what they give; the
  option `tattoos`, that the character has them (#169).
- `shownSlots(data, equipment, options)`: the slots the game would show for a character. `WornOptions.slots`: the slots to
  show in their place, for a planner; it opens none (#104).
- The slots of a fourth to a sixth charm and of the Transcendent limbs (#104). `UnshownItem.reason` may be `not-shown`.

### Fixed

- `charmSlots` and `wornEquipment` count the "+1 Charm Slot" of the augments in an item's sockets, Rune of Liberation's
  and Idol of Maxarius' (#166). They read them from `data.augments` (rune-extractor's), new and optional: without it
  they are not counted, as before.
- Charm slots that weapons add are counted for the weapon set that adds the most, not for all the sets together (#166).

### Changed

- `charmSlots` and `wornEquipment` count up to 6 charm slots, not 3 (#104): the game's panel has a frame of six.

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

### Added

- `WornOptions.charmSlots` (#112): the charm slots the character's passives add.

### Fixed

- Which one-hand weapon goes in the off hand (#111), as the game has it: any alone, a spear
  too; a wand, a spear and a flail beside a sceptre only; a claw with a claw only.
- Charm slots (#112): "Has +1 Charm Slot" and "+1 Charm Slot" of a belt count, and in
  `wornEquipment` those of the other items worn; never more than 3.

## [5.3.0] - 2026-12-26

### Added

- `charmSlots` counts a belt's enchantments (`ItemInstance.enchants`) too.
- `equipmentOffHandRules` (#103): the off hand rules worn items give, Giant's Blood
  from The Bringer of Rain. `wornEquipment` reads them by itself.

### Fixed

- A sceptre goes in the off hand beside a wand (#103), and no longer beside another
  sceptre.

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

- **Breaking:** the scene is in the new `@poe2-toolkit/paperdoll-scene` (#71):
  `buildScene` and its types, unchanged. `PaperdollCoreData` is what the rules
  read, without the augments and the panel's geometry. See "Upgrading from 0.2"
  in the README.

### Added

- `wornEquipment` (`WornEquipment`, `WornSlot`, `WornItem`, `WornOptions`): the
  items a character wears by the game's rules, every weapon set at once, each
  slot with why its item is not worn.

## [0.2.6] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.7: checks of corrupted and sanctified items, essence mods at any item level.

## [0.2.5] - 2026-12-21

### Changed

- README: links to the Paper doll sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.2.4] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.6: a Bejewelled base's jewel socket, jewellery quality (#84).

## [0.2.3] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.5: an explicit's domain matched by the base's `modDomainId` (#83).

## [0.2.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.4: an item's tags with its socketed augments' (`itemTags`), desecrated mods in `assembleItem`.

## [0.2.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.3: skill lines in a unique's definition, mod sources.

## [0.2.0] - 2026-12-21

### Added

- An item that names a row of its base's name (item-core's
  `ItemInstance.baseVariant`) goes where that row goes, drawn in its art:
  `DollItem.baseVariants`, item-extractor's, optional. A row the base does not
  have is not drawn: its slot's `problem` is `unknown`.
- A unique's art is the variant an option of its definition picks (#76):
  `PaperdollCoreData.uniques` (item-core's definitions, optional) and the
  unique entry's `variants` (`DollItem.variants`, item-extractor's), read by
  item-core's `uniqueVariant` at the item's `picks`. A unique whose picks its
  definition no longer offers is not drawn: its slot's `problem` is `unknown`.

- `SceneItem.jewelSockets` (#73): an item's jewel sockets (item-core's
  `jewels`) over its art, two to a row, row by row, under its sockets in one
  block placed as the sockets are:
  each the jewel socket's ring, the jewel in it and its fill
  (paperdoll-extractor's `jewelSockets`). Tabula Rasa's six make a block of
  two by three. `DollLayout.jewelSockets` is optional: without it none are
  drawn. New exported types: `DollLayoutJewelSockets`, `SceneJewelSocket`.

## [0.1.2] - 2026-12-18

### Fixed

- An item's sockets are drawn as the game draws them: two to a row, the third
  under the second and the fourth under the first, the block centred on the
  art. Three sockets were drawn in one row.

## [0.1.1] - 2026-12-17

### Changed

- Published by the Release workflow, with npm provenance (trusted
  publishing); 0.1.0 was published by hand. No change to the code.

## [0.1.0] - 2026-12-17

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
- A two-handed weapon leaves its off hand empty (#64): an item given for it
  is `blocked`, the empty slot (big or small) shows the weapon's `ghost`, but
  beside a bow, which takes a quiver. `SceneOptions.offHandRules`
  (`OffHandRule`: Giant's Blood, Lord of the Wilds, Instruments of Power,
  Arcane Archery) let in what those passives let in, as Path of Building has
  it. `slotTakes` takes the rules too. `DollItem.twoHanded`.
- Beside a one-hand weapon or none, an off hand quiver, or a one-hand weapon
  beside a wand or a sceptre, is `blocked` (#64), as Path of Building has it.
- `SceneSlot.blocked` and `SceneOtherSetSlot.blocked` (#64): an off hand slot
  that takes nothing beside its set's two-handed weapon, empty or not.
- `PaperdollScene.unshown` (#64): the items given for slots the scene does not
  draw (`UnshownItem`: a slot the character has not, or none the panel has).
