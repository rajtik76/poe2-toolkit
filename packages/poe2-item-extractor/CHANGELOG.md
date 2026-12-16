# Changelog

All notable changes to `@poe2-toolkit/item-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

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
