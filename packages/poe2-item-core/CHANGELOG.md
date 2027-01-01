# Changelog

All notable changes to `@poe2-toolkit/item-core` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions
follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Added

- `multipliedRange(roll, range)`: how far a roll's values may lie on an item whose mods are multiplied. An amount's is
  `sanctifiedRange`; a value that stands for a name or a passive keeps its own.
- `CoreMod`'s rolls have `named`, mod-extractor's: extract the mods again, without it such a value is taken for an amount.

### Changed

- It depends on `@poe2-toolkit/mod-core` in place of `@poe2-toolkit/mod-extractor` (#189). Installing it brings no reader of
  the game's files (`@poe2-toolkit/ggpk`, `pathofexile-dat`).

### Fixed

- `assembleItem` refused a corrupted unique whose explicit mods have values outside their rolls (`range`), which the game has
  (#156): they may now be 78% to 122% of the roll, a fixed value too, as on a sanctified item. Its implicits, and a corrupted
  item that is no unique, are held to their rolls as before. `uniqueModProblems` takes the same values.
- `assembleItem` took a sanctified item's value that stands for a name or a passive as far as 78% to 122% of its roll, an id the
  game does not have: it is held to its roll.
- `assembleItem` accepted a modifier both `crafted` and `desecrated`, which the game does not have (#142): it is now the problem
  `not-craftable`, new in `ItemPartProblem`.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** bases and uniques are named by the game's id, the key item-extractor now has (#182): `base`, `unique` of an item, a
  definition, an option and a jewel, `jewelsTaken`. `CoreBase` needs its `name`.
- **Breaking:** `assembleItem` refuses a base only a unique is on (`uniqueOnly`) for any other item: part `base`, `not-on-base` (#182).
- **Breaking:** `socketedAugments` gives the augments by id, `{ id, slots }`, one the data lacks among them (#182).
- **Breaking:** a unique's `skill` line names the gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).
- **Breaking:** an item's `sockets` and `socketsDestroyedBy` name the augments by the game's id, the key rune-extractor now
  has (#182): `Metadata/Items/SoulCores/RuneEnhance`, not `Iron Rune`. The source of a stat (`ItemStatSource`) has it as `id`.

### Added

- `qualityLimitOf(base, stats, corrupted)`: the rule of `qualityLimit` for an item not held as an `ItemInstance` (#182).
- `sanctifiedRange([min, max])`: a roll as far as sanctifying takes its values, 78% to 122%, as `assembleItem` holds them (#182).

### Removed

- **Breaking:** `baseVariant` of an item, its parts, a definition and an option, `uniqueBaseVariant`, `CoreBaseVariant` and the problem
  `unknown-base-variant` (#182): a base of a shared name is given by its own id.

## [5.10.0] - 2026-12-30

### Added

- `itemStats(data, item)`: what an item gives, stat by stat, each value with the mod, the augment or the jewel it comes
  from (#93). Raised by its kind of quality and by the mods that raise others. What a jewel gives to the passives in its
  radius is marked (`radiusPassives`).
- `statTotals(stats)`: such values summed by stat id, without those of the passives in a jewel's radius.
- `modRaises`, `modIncrease` and `raisedValue`: by how many percent an item's mods are raised, from tooltip-core.
  `CoreMod` has the optional fields they read.

## [5.9.0] - 2026-12-30

### Added

- `assembleItem` takes a Bloodforged mod ("Immune to Chill" of blood on boots) on an item its spawn weights let it on
  (#164): fractured (new problem `not-fractured`), one on an item (`limit`), of its level or above (`item-level`).
  Before, each was `not-on-base`.
- `augmentStats(data, item)`: each stat the augments in an item's sockets give it, with its value (#166). The types
  of what it and `itemAugmentSlots` read are exported (`SlotData`, `SlotBase`, `AugmentEffects`, `AugmentStat`).
- `augmentEffect` and `raisedStats`: by how many percent an item's mods raise an augment, and its stats raised by it
  (#153). They read `CoreAugment.effectStat` and `AugmentStat.scalable`.

## [5.8.0] - 2026-12-29

### Added

- `assembleItem` and `uniqueModProblems` take the modifiers a Vaal Cultivation Orb puts on a corrupted
  Vaal unique (#122): up to two (`limit`), each in the place of one of its own. New problems: `missing`
  of `assembleItem`, where the parts leave out more of its own than were replaced, and `not-corrupted`,
  `duplicate` and `limit` of `uniqueModProblems`. The ones of Fists of Stone go on gloves worn as them alone. They read `CoreBase.origin` and `CoreMod.tagIds`: without them such
  a modifier is `not-in-definition`, as before.
- `ItemInstance.hinekorasLock` (#122): the item is under Hinekora's Lock. `socket`, `unsocket`, `socketJewel` and
  `unsocketJewel` take it off, as a change of the item does in the game; `assembleItem` and the `with...` functions keep it.

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Added

- `ExplicitMod.fractured`, `crafted` and `desecrated` (#114): what an item knows of an explicit
  mod on it.
  `assembleItem` keeps them and their rules: as many crafted mods as `craftedLimit` gives, no fractured one on a desecrated
  mod or on a base it cannot be on (`not-fracturable`), a mod marked desecrated as one of the
  desecrated pool. A fractured mod is not held back by the item level.
- `craftedLimit` (#114): the most crafted mods an item may have, one and another with
  Astrid's Creativity in a socket.
- A Martial Artist's gloves (#129): `assembleItem` takes a unique on `Fists of Stone` with the
  mods it turned into, and counts a rare pair's as what they were. `itemDefinition` gives the
  definition so read, `isTransformed` tells the base.

### Changed

- `newUnique` and `assembleItem` leave a passive a unique's mod names unpicked, `0`, where its
  definition gives a range (#125): From Nothing's keystone. It was the top of the range, a number
  of no passive. It needs mods extracted again.
- `newUnique` and `uniqueModProblems` throw for a definition whose line has ranges for another
  count of rolls than its mod (`checkUniqueDefinitions`' `roll-count`). They made and checked
  values that belong to no roll.

## [5.4.0] - 2026-12-27

### Added

- `ItemInstance.twiceCorrupted` and `ItemParts.twiceCorrupted` (#105): an item corrupted a
  second time. `assembleItem` refuses it on an item that is not corrupted, and on a base
  whose `canBeTwiceCorrupted` (item-extractor's) is false.

### Fixed

- A rare jewel takes 2 prefixes and 2 suffixes, not 3 and 3 (#91), one more with
  "+1 Prefix Modifier allowed" or "+1 Suffix Modifier allowed"; a corrupted one
  may have one mod more of either kind. `affixLimits` gives its `total`, which
  `assembleItem` keeps to.

## [5.3.0] - 2026-12-26

### Added

- `ItemInstance.qualityType` and `ItemParts.qualityType` (#100): the kind of
  quality a Catalyst gave a ring, an amulet or a jewel, a key of
  item-extractor's `qualityTypes`. `assembleItem` checks it against
  `data.qualityTypes`, `withQuality` takes it.
- `ItemInstance.enchants` and `ItemParts.enchants` (#98): a corruption's mods and
  the notables an amulet is instilled with, checked by `assembleItem` and counted
  in the item's limits.
- `canBeInstilled(data, item)`: whether an item can be instilled with a notable, an
  amulet or what a mod or an augment lets be.
- `mirrored`, and `foil` on a unique.
- `assembleItem`'s `onLegacyValue` (#102): for an item a player has, a value from
  before the game changed its mod's roll is kept and told instead of refused.
- `enchantLimits(data, item)`: how many notables and how many of a corruption's
  enchantments an item holds, which `assembleItem` keeps to.
- `heldProblem(data, item, index, name)`: `socketProblem` of an item a player has, whose
  augments may have gone in before it was corrupted.
- `itemAugmentSlots(data, item, augment)`: the slots of an augment that apply to an
  item, with the gear its mods say it takes augments as ("as though it was a Shield",
  Darkness Enthroned; "Socketed Soul Cores as though it was also a Helmet", Atziri's
  Splendour). `LimitData.augments`, which the limits read: data with `augments` passed
  to `affixLimits`, `qualityLimit` or `socketLimit` must now fit `CoreAugment`.

### Fixed

- Augments go in a unique by the gear its mods say it takes them as, not by its base's
  alone, and `socketedAugments` and `itemTags` give those slots' lines and tags, the
  first each augment's own `slots` too.
- `affixLimits` and `qualityLimit` count what the augments in the item's sockets add:
  Serle's Triumph's fourth suffix, Legacy of Serle's Grit's 40% quality.
- `assembleItem` and `withAugments` keep an augment that goes in no corrupted or
  sanctified item: it went in before. `socketProblem` still refuses to put one in.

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

## [0.7.0] - 2026-12-21

### Added

- `CoreBase.canBeCorrupted` (#85), item-extractor's; without it nothing is
  checked.
- `AssembleData.bones` (#86), mod-extractor's: a desecrated mod goes on only where a
  bone puts it, the `GenesisTree*` mods on jewellery among them. Without it, as
  before.

### Fixed

- `assembleItem` holds a mod's `spawnLevel` to the item level (#86), where it has
  one: an abyss mod of level 65 goes on an item of a lower level, as in the game,
  and the two lowest deflection suffixes are `item-level` below 30.
- `assembleItem` asks no item level of a mod one of `data.modSources` puts on the item:
  an essence's goes on an item of any level.
- README: give no `itemLevel` for a player's item, which may carry mods above it.

### Changed

- **Breaking** (#85): `assembleItem` throws for parts it took before. `corrupted`
  on a base that cannot be corrupted (an omen, a soul core) is `not-on-base` of
  the new part `corrupted`; `sanctified` on an item that is not rare, a unique
  included, is the new problem `not-rare` of the new part `sanctified`: the Omen
  of Sanctification works on a rare item only.
- README: what `exceptional` stands for, where the limits' numbers come from and
  which the data does not hold.

## [0.6.1] - 2026-12-21

### Changed

- README: links to the Items sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.6.0] - 2026-12-21

### Added

- `CoreBase.jewelSockets` (#84), item-extractor's: a Bejewelled base's jewel
  socket. `jewelSocketLimit` counts it and `newItem` makes it, empty.
- `affixLimits(data, item, rarity)` (#84): the prefixes and suffixes an item
  takes, its rarity's plus each `local_maximum_prefixes_allowed_+` and
  `local_maximum_suffixes_allowed_+` of its mods: a rare Dusk Amulet takes 4 + 2.

### Fixed

- `assembleItem` takes as many affixes as `affixLimits` allows (#84): a Dusk
  Amulet's 4th prefix was `limit`. A rarity read from the explicits fits a
  magic item's `affixLimits`.
- `qualityLimit` gives a ring's or an amulet's `qualityCap` uncorrupted, as a
  weapon's (#84): the cap waits for corruption only on a flask or a charm (class
  flag `FLASK`), where it was on every base without sockets past its limit.

## [0.5.0] - 2026-12-21

### Added

- `CoreBase.modDomainId` (#83), item-extractor's: `assembleItem` matches an
  explicit's domain by the number where the base and the mod have it
  (mod-extractor's `goesOn`), so a waystone's mods (domain 6, unnamed) go on a
  waystone.

### Changed

- Depends on `@poe2-toolkit/mod-extractor` 1.10: `goesOn` matches the domain by its number.

## [0.4.0] - 2026-12-21

### Added

- `itemTags(data, item)` (#82): the tags an item carries, its base's and those
  its socketed augments give it (rune-extractor's `itemTags`: Medved's Tending
  gives a body armour `soul`); `augmentTags(augments, base, names)` the
  augments' alone. `CoreAugment.itemTags`.

### Changed

- Depends on `@poe2-toolkit/mod-extractor` 1.9: `goesOn` with the rarity, `isDesecrated`.
- `assembleItem` checks an explicit against the item's tags with the augments
  in its sockets (#82): a Soul mod goes on a body armour with Medved's Tending,
  and is `not-on-base` where the item made does not keep the rune (its socket
  does not let it in, Cadigan's Epiphany destroys it). A desecrated mod goes on
  a rare item where its spawn weights let it (mod-extractor's `goesOn`), no
  longer `not-on-base`; a second one on an item that is not corrupted is
  `limit`.

## [0.3.0] - 2026-12-21

### Added

- `AssembleData.modSources` (#12): mod-extractor's `ModSource`s, as an app
  supplies them and `essenceSources` gives an essence's: `assembleItem` puts on
  a mod its spawn weights keep off the base where one of them puts it there,
  in place of `not-on-base`. Needs mod-extractor's `goesOn`.
- `UniqueModLine.skill` (#79): a skill the unique grants that no mod of the
  game's data gives, by its gem's key in gem-extractor's data (Grasp of
  Undeath's Mana Drain); tooltip-core shows it as a "Grants Skill" line, in
  place of the base's skills where the definition has implicits of its own. `ItemCoreData.gems` (gem-extractor's `gems`, optional):
  `checkUniqueDefinitions` reports a skill gem it lacks (`unknown-skill`), and
  a line with more than one of `id`, `text` and `skill` as `empty-line`.

## [0.2.0] - 2026-12-21

### Changed

- **Breaking**: `socketProblem`, `socket`, `withAugments`, `socketJewel`,
  `jewelProblem` and `withJewels` read the item's mods (what kind of augment,
  what jewels it takes: #76, #77) and throw for an item with mods (base
  implicits too) when `data.mods` is not given. Give mod-extractor's mods as
  `data.mods`.
- `withJewels` keeps an item's jewel sockets to `jewelSocketLimit`.

### Added

- A base's rows of one name (item-extractor's `baseVariants`): an item names
  its row by `ItemInstance.baseVariant` (a Two-Stone Ring of its own pair of
  resistances, a Shrine Sceptre that grants Purity of Ice) and is read as that
  row: its implicits, sockets, quality and tags. `itemBase(data, item)` gives
  the base an item is read as. A unique's definition and its options name the
  row (`UniqueDefinition.baseVariant`, `UniqueOption.baseVariant`;
  `uniqueBaseVariant(definition, picks)`), `newUnique` keeps it, and
  `checkUniqueDefinitions` reports a row its base lacks
  (`unknown-base-variant`). `assembleItem` takes `ItemParts.baseVariant`
  (part `baseVariant`): `unknown` for a row the base lacks, `not-on-base` for
  one only a unique is on, `unique-base` for a unique's other than its
  definition's. New type `CoreBaseVariant`; `CoreBase.baseVariants`, optional.

- `assembleItem(data, parts)` (#77): an item put together from the parts an
  app stores (`ItemParts`), each part checked by the game's rules (a unique
  from its definition at its picks; a base's rarity, implicits and explicits by
  mod-extractor's rules of mods; quality, flags, sockets and jewels, each jewel
  put together the same way): the item the game can have, or `ItemPartsError`
  with every problem of the parts (`ItemProblem`). Types `AssembleData`,
  `AssembleMod`, `ItemPart`, `ItemPartProblem`. A sanctified item's values may
  be 78% to 122% of each mod's roll, as the game's `Sanctified` keyword says.
- `ItemInstance.itemLevel`; `CoreBase.modDomain`, `tags` and `rarities`, all
  optional.
- Depends on `@poe2-toolkit/mod-extractor` for its `rolls` (the rules of mods),
  in place of no dependency.

- Jewel sockets (#73): `ItemInstance.jewels`, each empty or holding a jewel
  (itself an item), beside the augment sockets. `jewelSocketLimit` counts a
  unique's own (its definition's `jewelSockets`: Tabula Rasa's six) and those
  an augment makes (`jewelSocketsMade`); `jewelsTaken` gives the jewels an
  item's mods let in ("You can only Socket Ruby Jewels in this item");
  `jewelProblem` says why a jewel does not go in a socket (`not-jewel`,
  `unique`, `only`); `socketJewel`, `unsocketJewel`, `withJewels` and
  `withJewelSockets` change them. A unique's own jewel sockets take the place
  of its augment sockets: `socketLimit` is `0` for Tabula Rasa.
- Cadigan's Epiphany: `socket` with an augment that makes jewel sockets
  (`effectStats`, `dummy_display_stat_rune_create_jewel_socket`) destroys every
  augment socket of the item, a socket-bound augment's too, makes the jewel
  sockets and keeps the augment as `ItemInstance.socketsDestroyedBy`;
  `socketLimit` is `0` for such an item.
- Uniques from the definitions an app supplies (#76), `data.uniques`
  (`UniqueDefinition`: base, sockets, jewel sockets, mod lines with range
  overrides or text, choices whose options may change the base and the art).
  `newUnique(data, unique, picks?)` makes one at the options picked (kept as
  `ItemInstance.picks`), its mods at the top of their ranges;
  `checkUniqueDefinitions` reports what does not fit the data, throwing
  nothing; `uniqueModProblems` checks an item's mods against its definition;
  `uniqueDefinition`, `resolvePicks`, `uniqueLines` (a definition's lines at
  the options picked, what a tooltip shows of it), `uniqueVariant` (the art
  variant they show). `socketLimit` reads a unique's
  definition's `sockets`.
- `augmentsTaken` and the `SocketProblem` `only` (#76): an item whose mods let
  in one kind of augment ("Only Soul Cores can be Socketed in this item",
  Atziri's Splendour's; "...Runes") takes no other, by the augment's `type`
  (`CoreAugment.type`, rune-extractor's, optional). `jewelsTaken` reads
  Safrin's Resolve's `local_can_only_socket_ruby_gems` too. Both throw for an
  item with mods when `data.mods` is not given.
- `ItemCoreData` and `SocketData` take `mods` and `uniques`, `LimitData`
  `uniques`, all optional. Types `JewelProblem`, `UniqueDefinition`,
  `UniqueModLine`, `UniqueChoice`, `UniqueOption`, `UniquePicks`,
  `UniqueDefinitionIssue`, `UniqueModIssue` and their problems;
  `CoreAugment.effectStats`, `CoreBase.rarity` (`'normal' | 'unique'`, as
  item-extractor's and tooltip-core's `TooltipItem`) and `CoreBase.variants`,
  all optional.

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
