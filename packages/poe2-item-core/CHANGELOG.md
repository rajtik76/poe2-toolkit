# Changelog

All notable changes to `@poe2-toolkit/item-core` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions
follow [Semantic Versioning](https://semver.org/).

## [0.1.0]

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
- `ItemInstance.implicits` (#62): the base's implicit mods as rolled, by mod
  id, as `explicits` (a belt's "Has (1-3) Charm Slots").
