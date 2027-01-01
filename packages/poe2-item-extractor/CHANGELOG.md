# Changelog

All notable changes to `@poe2-toolkit/item-extractor` are documented here.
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

- **Breaking:** `ItemData` is keyed by the game's id (#182): a base by `BaseItemTypes.Id`
  (`Metadata/Items/Armours/BodyArmours/FourBodyStr8`, not `Vaal Cuirass`), a unique by `Words.Text`
  (`The Immortan`, not `The Road Warrior`). `Item.name` is the name the game shows. Every base is an entry of its own,
  those of one name too, and a gem of a unique's name.
- **Breaking:** `Item.baseVariants` is a list of ids, on each of the bases of the name (#182). `itemId` is on every base.
- **Breaking:** `ItemUnique` has the unique's `id`, `name` is the one the game shows (#182).
- **Breaking:** `QualityType.catalyst` is the id of the item (#182).
- **Breaking:** the `grantedSkills` name each gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Added

- `Item.uniqueOnly`: only a unique is on the base. `ItemVariant.id`: the id of the variant's look (#182).
- `Item.hash`: the game's number of a base, `BaseItemTypes.HASH32`, a unique's `Words.HASH32`, for information: nothing is
  keyed or linked by it (#182). Decode the tables again before extracting.

### Removed

- **Breaking:** `Item.internalName` and `ItemUnique.internalName`, now the key, and `ItemBaseVariant` (#182).

### Fixed

- The PNGs have the game's colours where they are half transparent, which were too dark (#144). Extract the art again.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- `itemId`: the whole `BaseItemTypes.Id` of a base and of each of its `baseVariants`, whose `id` is its last part (#170).
- `flavourText` of a base that has its own (#168): the Transcendent limbs, Breach's rings, amulets and belts. It was
  `null` on every base. tooltip-core shows it, as the game does; a unique on such a base keeps its own.

### Fixed

- `gearCategory` of the Transcendent limbs: `Transcendent Arm` and `Transcendent Leg` (#104). It was `null`, as if they were no gear.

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

### Added

- `Item.canBeFractured` (#114): whether a mod of an item of the base can be fractured. It reads
  one more column, `ItemClasses.CanBeFractured`: decode the tables again.
- `Item.unmodifiable` (#129): whether an item of the base is "Unmodifiable", as Fists of Stone is.
  It reads one more column, `BaseItemTypes.Unmodifiable`: decode the tables again.
- `Item.limit` (#125): how many of a unique jewel count, from a new table,
  `UniqueJewelLimits`. Decode it before extracting.
- `Item.origin` (#125): who made a unique, as its tooltip names it before its class ("Ezomyte
  Wand"), from two new tables, `UniqueOrigins` and `Origin`.

## [5.4.0] - 2026-12-27

### Added

- `Item.canBeTwiceCorrupted` (#105): whether a corrupted item of the base can be corrupted
  again, from a new table, `Incursion2CorruptionCurrencies`. Decode it before extracting.

### Changed

- That a tablet can be corrupted is read from the same table.

### Fixed

- A granted skill of one fixed level has that level as its `maxLevel`, not 1, and as its
  `minLevel` (Pinnacle of Power, 20).

## [5.3.0] - 2026-12-26

### Added

- `qualityTypes` (`buildQualityTypes`), and `quality-types.json` from the CLI
  (#100): the kinds of quality Catalysts give, their line, the item classes that
  take each and the tags of the mods it raises.
- Reads one more table, `ModEffectStats`, and more columns of
  `AlternateQualityTypes`. Decode them again before extracting.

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

## [2.4.0] - 2026-12-22

### Added

- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

### Changed

- Reads the item templates through `@poe2-toolkit/ggpk`, which took over
  `parseItemTemplate`, `templatePath` and `ItemTemplateFile`; they are still
  exported here. No change in the output.

## [2.3.0] - 2026-12-21

### Added

- `Item.canBeCorrupted` (#85): whether an item of the base can be corrupted, from
  the new column `ItemClasses.CanBeCorrupted`; `true` on a tablet too, which the
  Ancient Infuser corrupts though its class says no. `null` on a unique.
  `buildItems` throws for tables decoded without the column: decode them again
  with this version's `GGPK_COLUMNS`.

### Changed

- README: the Artificer's Orb's classes, and which of the socket and quality caps
  no table holds.
- A base's `twoHanded` is read from the new table `WieldableClasses`
  (`TwoWeaponSlots`) in place of a hand list (#88); the output is the same.
  `buildItems` throws for tables decoded without the column: decode them again
  with this version's `GGPK_COLUMNS`.
- DATA.md: charms have an item class of their own, and what a unique's model says of
  its base.
- The domains' names come from ggpk's `MOD_DOMAINS` (#87), which mod-extractor
  shares; the output is the same.

## [2.2.1] - 2026-12-21

### Changed

- README: links to the Items sheet in the Explorer (poe2-toolkit.rajtik.com).

## [2.2.0] - 2026-12-21

### Added

- `Item.jewelSockets` (#84): a Bejewelled base's jewel socket, 1 (Twilight
  Longsword, Ornate Longsword, Primordial Blade, a row of Montante), from its
  implicit's `dummy_display_stat_bejewelled_base`; 0 on any other base, `null`
  on a unique.

### Fixed

- A Bejewelled base has one augment socket and gains none (#84): `maxSockets`
  1 where it was 2, `socketCap` 1 where it was 4.
- Rings, amulets and jewels take quality (#84): `maxQuality` 20 where it was 0,
  and `qualityCap` 30 on a ring or an amulet (the Vaal Catalysing Infuser), 20 on
  a jewel. `AlternateQualityTypes.ItemClass` names their classes (the Catalysts);
  their templates have no `Quality`. Reads `AlternateQualityTypes`.

## [2.1.0] - 2026-12-21

### Added

- `Item.modDomainId` (#83): `BaseItemTypes.ModDomain` as it is, named or not,
  which mod-extractor's `domainId` matches. A waystone's domain (6) and a
  relic's (8) have no name, so their `modDomain` is `null`, which no mod
  matched; by the number, a waystone's mods join it. `modDomain` is unchanged.
  The README's join matches the number.

## [2.0.1] - 2026-12-21

### Changed

- A base's granted skills are named through ggpk's `gemSkills`, which
  mod-extractor's `Mod.grantedSkills` shares (#79); `ItemGrantedSkill` extends
  its `GemSkill`. The output is the same. Needs `@poe2-toolkit/ggpk` 2.0.

## [2.0.0] - 2026-12-21

### Changed

- **Breaking** (#75): a unique is keyed by the name the game shows,
  `Words.Text2`, as Path of Building names it, in place of `Words.Text`. 12
  of the 509 uniques on 1.0.0.5.3 change key: The Biting Gale (was
  Kingsguard), Molten Tenet (Infernoclasp), The Road Warrior (The Immortan),
  Reverie (Husk of Dreams), Vow of Naoma (The Dancing Mirage), Pledge of
  Absolution (Aerisvane's Wings), Horns of Brynden, Byrnabas, Splinter of
  Lorrata, and the three Sekhema's Resolve rings: Safrin's Resolve, Eshtera's
  Path, Zaida's Longevity. Reads the new column `Words.Text2`
  (`GGPK_COLUMNS`): decode `Words` again; a table without it stops the build.

### Added

- `Item.internalName` (#75): a unique's name in the game's data
  (`Words.Text`), which stays when the game renames it, so data keyed by the
  old name still maps. `null` on a base.

- `uniqueList(data)` and the CLI's `uniques.json` (#76): every unique, by
  the name the game shows (the key a unique definition of item-core takes),
  with its `internalName`, `category`, `gearCategory` and art `variants`, for
  an app that maps its own unique data to the toolkit's keys. New export: the
  type `ItemUnique`.

- `Item.baseVariants`: the rows of a gear base's name where they are not all
  the same, each a base of its own with its `id` (`FourSceptre6b`) and
  `uniqueOnly`; the first is the base itself. Two-Stone Ring's three pairs of
  resistances, Shrine Sceptre's three Purities and the Impurity of a unique,
  Shrouded Mail's implicits: before, only the first row was in the data. Their
  icons, and their skills', are in the bundle's `icons`. New export: the type
  `ItemBaseVariant`.

## [1.6.0] - 2026-12-20

### Added

- `Item.variants` (#55): a unique's art variants, one per `UniqueStashLayout`
  row of its name, in the table's order, each with its `icon` and stash flags;
  the first is `icon`. Grand Spectrum, Guiding Palm and Grip of Kulemak have
  several. Their icons are in the bundle's `icons`. `null` on a base.
- `Item.showIfEmpty` (#55): whether the unique stash tab shows the unique's
  slot while it is empty, `{ standard, league }`, from the new columns
  `UniqueStashLayout.ShowIfEmptyStandard` and `ShowIfEmptyChallengeLeague`
  (`GGPK_COLUMNS`). `null` on a base.

## [1.5.2] - 2026-12-20

### Fixed

- Detect two-handed unique swords, axes and maces from their drop model paths
  when the stash groups them with one-handed weapons (#59).

## [1.5.1] - 2026-12-17

### Fixed

- A template a base's chain names that the bundles lack is an error, no longer
  the end of the chain: the base lost its tags, `maxSockets`, `inventoryType`
  and quality with no word of it, and every mod and slot read against them
  with it. No base of patch 1.0.0.5.2 lacks one.

## [1.5.0] - 2026-12-17

### Added

- From the item templates (`Metadata/Items/**/*.it`, the chain a base names in
  `BaseItemTypes.InheritsFrom`), for #60 (the paper doll and its items):
  `Item.maxSockets`, the most augment sockets the base rolls (2 on body armour
  and two-hand weapons, 1 on other armour and weapons, 0 on jewellery);
  `Item.inventoryType`, the slot it goes in (`Weapon`, `Offhand`, `Helm`,
  `Ring`, `Flask`, ...); `Item.rarities`, the rarities it can have (no rare
  flask or charm); `Item.maxQuality` (none on rings, amulets and belts). All
  four `null` on a unique.
- `Item.socketCap` and `Item.qualityCap` (#64): the most sockets and quality
  an item of the base can have by every route the game has. Sockets: never
  more than its cells; on weapons and armour one more for an Exceptional base
  and one more from corruption. Quality: 30 on weapons and armour (the Vaal
  Infuser), 23 on flasks and charms (a Vaal Orb). `null` on a unique. Reads
  `Mods.Stat1` to `Stat6`.
- `Item.maxSockets` is 1 on jewellery that gains bonuses from socketed items
  as though it was other gear (Corona Amulet, Grasping Ring, Stalking Belt):
  its hidden socket (#64), and `Item.socketsAs`, the item class its socket takes
  augments as (`Gloves`, `Helmet`, `Boots`).
- `Item.classFlags`: the base's `ItemClasses.ItemClassFlags` by name
  (`WEAPON` for a martial weapon, `ARMOUR`, `OFF_HAND`, ...), which says with
  rune-extractor's `slotFlags` which runes go in it. `null` on a unique.
- `Item.width` and `Item.height`: the base's size in inventory cells
  (`BaseItemTypes.Width`, `Height`). `null` on a unique.
- `parseItemTemplate`, `loadItemTemplate`, `templatePath`, `ITEM_RARITIES` and
  the types `ItemTemplate`, `ItemTemplateFile`, `ItemRarity`: reading a template
  chain.
- `GGPK_COLUMNS`: `BaseItemTypes.InheritsFrom`, `Width`, `Height`,
  `ItemClasses.ItemClassFlags` and `Mods.Tags`. Needs `@poe2-toolkit/ggpk`
  ^1.12.0.

### Fixed

- `Item.tags` come from the base's item templates, as the game and Path of
  Building take them, in place of a hand list by item class. The list named a
  `Shield` class PoE2 does not have: tower shields, targes and crest shields had
  no `armour` and `shield`, trap tools no `weapon`, `ranged` and
  `two_hand_weapon`, so mods that need them did not join. Currency, gems, maps
  and quest items gain their kind's tag (`currency`, `gem`, `support_gem`,
  `map`, `quest_item`). The tags an implicit mod adds (`Mods.Tags`) count too:
  Grasping Mail's "Can roll Ring Modifiers" adds `ring`. No base loses a tag.

## [1.4.0] - 2026-12-16

### Added

- `Item.implicits` (#9): the base's implicit mods (`BaseItemTypes.Implicit_Mods`)
  as `Mods.Id`, the key of mod-extractor's data, in the game's order. Empty on
  a base without any and on a unique.
- `Item.classLabel` and `classLabelMarkup`: the class as the game's item
  tooltip names it (`ItemClassCategories.Text`: "Quarterstaff", "Body
  Armour"), the keyword link kept in `classLabelMarkup` where it has one.
  `null` on a unique.
- `Item.gearCategory` (#56): the slot of a piece of gear in the uniques'
  `category` vocabulary ("Body Armour", "Shield", "Sword", "Charm"), for a
  base from its item class by a hand list, as no table links the two; a
  two-handed base under its one-handed category, as the stash files
  two-handed uniques (`twoHanded` tells them apart), and a unique filed under
  a two-handed category likewise; `null` for what is not gear.
- `Item.flask` (`ItemFlask`, #54): a flask's or a charm's recovery, duration,
  charges and a charm's effect (`ItemFlaskBuff`: its stats and the lines the
  game writes for them), from `Flasks`, `ComponentCharges`,
  `UtilityFlaskBuffs` and `BuffDefinitions`. `buildFlasks` is exported too.
- `Item.grantedSkills` (`ItemGrantedSkill`, #50): the skills a sceptre, a
  staff, a wand grants (`ItemInherentSkills`), and a shield's, a buckler's, a
  sword's, a spear's and a trap's (its implicit display mod, through
  `CharacterSkillDisplayMods`), named as the game's tooltip names them
  (`ActiveSkills.DisplayedName`), with the icon, the gem's levels, where the
  base gets it (`source`) and whether only in the off hand (`offHandOnly`).
  `buildGrantedSkills` is exported too. `icons` holds each granted skill's
  icon beside the items' own.
- A belt without a charm slot implicit gets `BeltImplicitCharmSlots3` in
  `implicits` (#51), last, after its own, as the game lists them: the game
  shows every belt's charm slots, its data names them for four belts only.
  Path of Building's rule.
- `GGPK_TABLES` and `GGPK_COLUMNS` add `ItemClassCategories` (`Text`), `Mods`
  (`Id`, `ModType`), `ModType` (`Name`), `ItemClasses.ItemClassCategory`,
  `BaseItemTypes.Implicit_Mods`, and the flask and granted skill tables,
  `CharacterSkillDisplayMods` among them (`Mod`, `SkillGem`, `OffHandOnly`;
  needs `@poe2-toolkit/ggpk` with its names for the first and the last).

### Changed

- Depends on `@poe2-toolkit/ggpk` ^1.11.0 (the names of
  `CharacterSkillDisplayMods.Mod` and `OffHandOnly`, the stat renderer).

## [1.3.0] - 2026-12-15

### Added

- `GGPK_TABLES`: the tables the extractor reads. A test keeps the list in
  step with the code.
- `GGPK_COLUMNS`: the columns the extractor reads, per table of
  `GGPK_TABLES`, to give to `@poe2-toolkit/ggpk`'s `exportTables`. Decoding
  only these, a column the extractor does not read cannot fail the export
  after a patch. A test keeps it in step with `GGPK_TABLES` and the code.

### Changed

- README: the example decodes the tables it needs with `@poe2-toolkit/ggpk`'s
  `exportTables` first, the CLI section with `poe2-export-tables`, and the
  install line has `@poe2-toolkit/patch-version`, which the example imports.
- Needs `@poe2-toolkit/ggpk` `^1.9.0`, which has `exportTables`.

## [1.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.1.1] - 2026-12-11

### Fixed

- A unique that shares its name with a skill gem is no longer dropped: Requiem,
  Briarpatch and Idle Hands, uniques and gems in 1.0, now come out as uniques.
  An equipment base still wins a name clash; a skill gem gives the name up,
  since gems are `@poe2-toolkit/gem-extractor`'s items.
- Dev placeholders marked other than `[DNT]` are dropped too: 1.0 ships 91
  bases named `[DNT-UNUSED] ...` that used to reach the output.

## [1.1.0] - 2026-12-01

### Added

- `poe2-item-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [1.0.1] - 2026-11-30

### Fixed

- Talismans, trap tools and fishing rods are two-handed (`twoHanded: true`), as
  their `twohand` tag says, and so are unique talismans and traps.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.12.0 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.12.0] - 2026-07-17

### Added

- Base weapon stats on every item as `weapon` (with the exported `ItemWeapon`
  type): physical `damageMin` / `damageMax`, `critical` (crit chance x 100),
  `attackTime` and `reloadTime` in milliseconds, and `rangeMax`, read from the
  PoE2 `WeaponTypes` table. `null` on bases without a weapon row (armour,
  jewellery, off-hands, caster weapons) and on uniques.
- `spirit`: the base spirit granted, read from `ItemSpirit` (non-zero only on
  sceptre bases).
- `dropLevel`: the level the base starts dropping at, from
  `BaseItemTypes.DropLevel` (`0` on uniques, which carry no base link).

### Changed

- `buildItems` now also reads the `WeaponTypes` and `ItemSpirit` tables - add
  both to your dat-extract config when upgrading, or the build throws on the
  missing table. Mind that the schema ships two `WeaponTypes` variants; the
  PoE2 one (columns `BaseItemType`, `CritChance`, ...) is required.

## [0.11.2] - 2026-07-17

### Changed

- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the current minimum version.

## [0.11.1] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.

## [0.11.0] - 2026-07-14

### Added

- Base armour, evasion, energy shield, ward and block values.

## [0.10.0] - 2026-07-03

### Added

- Derive unique flask Life/Mana values from the model path.

## [0.9.1] - 2026-07-03

### Fixed

- Composite flask icons instead of cropping them.

## [0.9.0] - 2026-07-03

### Added

- Scope mod joins by domain.

### Fixed

- Flask icons.

## [0.8.0] - 2026-07-03

### Added

- Effective item tags for joining mods.

## [0.7.0] - 2026-07-02

### Added

- Unique flavour text.

## [0.6.0] - 2026-07-02

### Fixed

- Pinned `@poe2-toolkit/ggpk` to `^0.4.0` so the uncompressed DX10 icon
  decoder is actually pulled in (`^0.3.0` excluded it).

## [0.5.0] - 2026-07-02

### Added

- Unique items with rarity and category.

## [0.4.0] - 2026-06-27

### Added

- Base-item data and icon extraction.

## [0.3.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.3.0 release.

## [0.2.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.2.0 release.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
