# Changelog

All notable changes to `@poe2-toolkit/item-core` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions
follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Jewel sockets (#73): `ItemInstance.jewels`, each empty or holding a jewel
  (itself an item), beside the augment sockets. `jewelSocketLimit` counts a
  unique's own (item-extractor's `jewelSockets`: Tabula Rasa's six) and those
  an augment makes (`jewelSocketsMade`); `jewelProblem` says why a jewel does
  not go in a socket (`not-jewel`, `unique`, `only` for a ring that takes
  Rubies alone); `socketJewel`, `unsocketJewel`, `withJewels` and
  `withJewelSockets` change them; `newUnique` makes a unique on a base with its
  jewel sockets. A unique's own jewel sockets take the place of its augment
  sockets: `socketLimit` is `0` for Tabula Rasa.
- Cadigan's Epiphany: `socket` with an augment that makes jewel sockets
  (`effectStats`, `dummy_display_stat_rune_create_jewel_socket`) destroys every
  augment socket of the item, a socket-bound augment's too, makes the jewel
  sockets and keeps the augment as `ItemInstance.socketsDestroyedBy`;
  `socketLimit` is `0` for such an item.
- Types `CoreJewelSockets` and `JewelProblem`; `CoreBase.jewelSockets` and
  `CoreAugment.effectStats`, both optional.

## [0.1.1] - 2026-12-17

### Changed

- Published by the Release workflow, with npm provenance (trusted
  publishing); 0.1.0 was published by hand. No change to the code.

## [0.1.0] - 2026-12-17

### Added

- The package (#60): an item as a player has it (`ItemInstance`: its base,
  rarity, quality, corruption, mods and sockets with the augments in them) and
  its sockets by the game's data. `augmentSlots` gives the slots of an augment
  that apply to a base (rune-extractor's `slotClasses` and `slotFlags` against
  item-extractor's `itemClass` and `classFlags`); `socketProblem` says why an
  augment does not go in a socket, or nothing when it does (the slot, a unique,
  jewellery, a corrupted item, its limit, a socket-bound augment in the
  socket); `socket`, `unsocket`, `withSockets` and `newItem` make the item
  anew; `withAugments` puts a list of augments in, each where it goes, and
  `withQuality` keeps the quality to the base's most; `socketedAugments`
  gives tooltip-core's `augments` and `augmentSlots` of an item.
- `socketLimit` and `qualityLimit` (#64): how many sockets and how much
  quality an item may have, from its base (item-extractor's `socketCap` and
  `qualityCap`), its mods ("Has 3 Sockets", "+1 to maximum Sockets", "Maximum
  Quality is 40%", "+20% to Maximum Quality"), an Exceptional base, and
  corruption, never more sockets than its cells. `withQuality` keeps to
  `qualityLimit`. `ItemInstance.exceptional`, `CoreMod`, `LimitData`.
- `augmentSlots` takes augments in jewellery socketable as other gear as that
  gear (`CoreBase.socketsAs`: a Grasping Ring as gloves, armour) (#64).
- `ItemInstance.implicits` (#62): the base's implicit mods as rolled, by mod
  id, as `explicits` (a belt's "Has (1-3) Charm Slots").
