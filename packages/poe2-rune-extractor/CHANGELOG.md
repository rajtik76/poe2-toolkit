# Changelog

All notable changes to `@poe2-toolkit/rune-extractor` are documented here.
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

- **Breaking:** the augments are keyed by the game's id, `BaseItemTypes.Id`, not by their name (#182): `Desert Rune` is
  `Metadata/Items/SoulCores/RuneFire`. Find the id of a name by `name`.

### Added

- `Rune.hash`: the game's number of the augment, `BaseItemTypes.HASH32`, for information: nothing is
  keyed or linked by it (#182). Decode the tables again before extracting.
- `Rune.name`: the name the game shows (#182).

### Fixed

- The PNGs have the game's colours where they are half transparent, which were too dark (#144). Extract the art again.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- `effectStat` of an augment: the stat of an item that raises the effect of its kind, from `SoulCoreTypes.EffectStat` (#153).
- `scalable: false` on a stat of `effectStats` and `bondedStats` the game never scales, from `Stats.IsScalable` (#153). Decode
  the table again before extracting: without the column `buildRunes` throws.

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

## [1.9.0] - 2026-12-22

### Added

- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

## [1.8.0] - 2026-12-21

### Added

- `Rune.canSocketInMartialArtistSlots` (#90), the new column
  `SoulCores.CanSocketInMartialArtistSlots` as it is. `buildRunes` throws for tables
  decoded without it: decode them again with this version's `GGPK_COLUMNS`.

### Changed

- DATA.md: the ten Warding and Ancient Runes whose socket art is not checked.

## [1.7.1] - 2026-12-21

### Changed

- README: links to the Augments sheet in the Explorer (poe2-toolkit.rajtik.com).

## [1.7.0] - 2026-12-21

### Added

- `Rune.itemTags` (#82, `RuneSlotTags`): the tags an augment gives the item it
  is socketed in, per slot, from `Expedition2WarpingRuneStatToTag`. The six
  warping runes give the influence mods' tags: Medved's Tending gives a body
  armour `soul`. A new table, `Expedition2WarpingRuneStatToTag` (`Stat`,
  `Tag`), in `GGPK_TABLES` and `GGPK_COLUMNS`.

## [1.6.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/ggpk` 2.0 (#70): dat-schema names `SoulCoreStatCategories.ItemClassFlag` since dat-schema#273, and ggpk decodes an extract kept with an older schema with the latest.

## [1.6.0] - 2026-12-17

### Added

- `Rune.socketArtShown` and `DEFAULT_SOCKET_ART` (#63): what the game shows in
  a socket holding the augment, every augment's: its `socketArt`, else its
  kind's (a rune's, a soul core's, an idol's by its colour tag), seen in the
  game; `null` for the four Carved idols. `GGPK_TABLES` adds `Tags`, and
  `GGPK_COLUMNS` reads `BaseItemTypes.Tags`, `Tags.Id` and `SoulCoreTypes.Id`
  for it: decode the tables again with them before building.
- `Rune.socketArt` (#62): what the game draws in a socket holding the augment,
  a UIImages sprite name from `CustomSocketArt` (each element, the Abyss eyes,
  the Azmeri runes their own); `null` where the table has no row.
  `buildSocketArtIcons(source, data)` decodes it; `extractRunes` adds it to
  the bundle's icons.
- `Rune.slotFlags` (#60): the item class flag each slot needs
  (`SoulCoreStatCategories.ItemClassFlag`): `Martial Weapon` `WEAPON`,
  `Armour` `ARMOUR`. With item-extractor's `classFlags` it says which items the
  slots that name no class cover, which was the caller's call.
- `RuneLimit.id` and `shared`: the limit's row (`SoulCoreLimits.Id`), and
  whether it counts a kind of augment together ("1 Ancient Augment") or the
  augment alone ("1").
- `Rune.canSocketInUniqueItems`, `canSocketInJewellery` and
  `canSocketInCorruptedSanctified`: where the augment goes (`SoulCores`).
- `GGPK_TABLES` and `GGPK_COLUMNS`: `CustomSocketArt` (`BaseItemType`, `Art`).
- `GGPK_COLUMNS`: `SoulCoreStatCategories.ItemClassFlag` (named by ggpk
  1.12.0) and the three `SoulCores` columns. Needs `@poe2-toolkit/ggpk`
  ^1.12.0.

## [1.5.0] - 2026-12-16

### Added

- `Rune.effectStats` and `bondedStats` (`RuneSlotStats`): the stats behind the
  effects and the bonded effects, one entry per slot, with their raw values,
  so an item applies a socketed augment to its properties (#40).
- `RuneBundle.descriptions` and `buildRuneDescriptions(source, runes)`: the
  description blocks of every stat the augments grant (`StatDescriptions`
  from `@poe2-toolkit/ggpk`), to write an item's socketed augments summed by
  stat, as the game does. The CLI writes them as `stat-descriptions.json`.

### Changed

- Depends on `@poe2-toolkit/ggpk` ^1.11.0 (`pickStatDescriptions`).

## [1.4.1] - 2026-12-16

### Fixed

- README: the Desert Rune sample shows the data's current value (14% of
  Damage as Extra Fire Damage) instead of an older patch's.

## [1.4.0] - 2026-12-15

### Added

- `GGPK_COLUMNS`: the columns the extractor reads, per table of
  `GGPK_TABLES`, to give to `@poe2-toolkit/ggpk`'s `exportTables`. Decoding
  only these, a column the extractor does not read cannot fail the export
  after a patch. A test keeps it in step with `GGPK_TABLES` and the code.

### Changed

- README: the example decodes the tables it needs with `@poe2-toolkit/ggpk`'s
  `exportTables` first, the CLI section with `poe2-export-tables`, and the
  install line has `@poe2-toolkit/patch-version`, which the example imports.
- Needs `@poe2-toolkit/ggpk` `^1.9.0`, which has `exportTables`.

## [1.3.0] - 2026-12-15

### Added

- What the game's augment tooltip shows besides the effects (#43), each in a
  new field; the existing fields are unchanged:
  - `type`: the augment's kind, `SoulCoreTypes.Name` ("Rune", "Soul Core",
    "Idol", "Abyssal Eye", "Congealed Mist"); `typeMarkup` keeps its link.
  - `limit`: `{ count, label, labelMarkup? }` from `SoulCoreLimits`, the text
    after "Limited to" ("1", "1 Ancient Augment"); `null` when there is none.
  - `stackSize`: `CurrencyItems.StackSize`, `null` for the unique augments.
  - `description`: `SoulCores.Description`, else `CurrencyItems.Description`
    ("Place into an empty Augment Socket in a Body Armour or a Focus ...");
    `extraDescription`: `SoulCores.ExtraDescription`. Both with `*Markup`.
  - `slotClasses`: each slot the lines name to the item classes it applies
    to (`SoulCoreStatCategories.TargetItemClasses` -> `ItemClasses.Id`, as
    item-extractor's `itemClass`); empty for "All Equipment", "Armour" and
    "Martial Weapon", which the data maps to no classes.
  - `slotIds`: each of those slots to its category's
    `SoulCoreStatCategories.Id`, a key that does not change with the label.
  - `flavourText`: the base's flavour text (`FlavourText`).
  - `socketBound`: `SoulCores.IsSocketBound`.
  - `effectsMarkup`, `bondedMarkup`: the effect lines as the game's tooltip
    writes them, keyword links kept, the slot named as the game names it: by
    the item classes a category targets where it has no display ("Helmets",
    where `effects` keeps "Helmet"). Stat lines are rendered through
    `renderBlock`'s `markup` option, so it needs `@poe2-toolkit/ggpk` `^1.8.0`.
- `GGPK_TABLES`: the tables the extractor reads, for a caller that decodes
  only those. It now also reads `SoulCoreTypes`, `SoulCoreLimits`,
  `ClientStrings2`, `CurrencyItems`, `FlavourText` and `ItemClasses`, and
  `SoulCoreStatCategories.TargetItemClasses`.

## [1.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.1.0] - 2026-12-01

### Added

- `poe2-rune-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [1.0.1] - 2026-10-14

### Fixed

- Runes are exported the way PoB does: slots GGG leaves undisplayed are labelled
  by their category id, bonded effects are included, every DNT core is dropped,
  names are trimmed, multi-line stats keep real newlines and lines are listed
  in description order.
- Requires `@poe2-toolkit/ggpk` `^1.2.0`.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.4.2 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.4.2] - 2026-07-17

### Changed

- `extractRunes` now decodes rune icons and socket UI textures concurrently
  instead of one after the other.
- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the current minimum version.

## [0.4.1] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.
- Dropped stale "data only" wording from the docs.

## [0.4.0] - 2026-07-02

### Added

- Extract item-socket UI textures.

## [0.3.0] - 2026-07-02

### Fixed

- Pinned `@poe2-toolkit/ggpk` to `^0.4.0` so the uncompressed DX10 icon
  decoder is actually pulled in (`^0.3.0` excluded it).

## [0.2.0] - 2026-07-02

### Added

- Decode rune icons into the bundle.

## [0.1.0] - 2026-06-27

### Added

- Initial soul-core / rune data extractor.
