# Changelog

All notable changes to `@poe2-toolkit/mod-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Added

- `ModRoll.named`: `true` where the value stands for a name (Mageblood's legacy, a Flesh Crucible's keystone, an affinity of
  Pale Sovereign's Demand, the skill of a Prism of Belief), no amount. A passive's skill id stays `passive`.

### Deprecated

- The entries `/rolls` and `/values` (#189): import from `@poe2-toolkit/mod-core`, where the code now is, by the same names.
  They still give what they did and go in the next major version. The main entry is unchanged.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `liquidEmotionBases`, and the `bases` of `liquidEmotionSources` and `stonefistSources`, are the bases' ids, not their
  names (#182).
- **Breaking:** the `grantedSkills` name each gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Added

- `Mod.hash`: the game's number of the mod, `Mods.HASH32`, for information: nothing is
  keyed or linked by it (#182). Decode the tables again before extracting.
- `descriptions.names`: the names of Mageblood's legacies, a Flesh Crucible's keystone, the affinities of Pale Sovereign's
  Demand and the skill of a Prism of Belief, which the renderer writes in place of the number (#161, #178). It reads five
  more tables: decode them before extracting.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Added

- The Bloodforged mods, those a Bloodmark turns into ("of Blood", domain 30) (#164): `Mod.bloodforged`,
  `isBloodforged(mod)` and `canBloodforge(item, mod)`. `goesOn` and `addableMods` take them, one on an item: an app that
  puts on what `addableMods` offers must mark them fractured.

## [5.8.0] - 2026-12-29

### Added

- `isVaalUnique(mod)` (#122): whether a mod is a Vaal unique modifier, by its tag.

## [5.7.0] - 2026-12-29

### Added

- `ModRoll.unit` (#132): how the roll's line writes the raw value, as a divisor and a rounding:
  hundredths, per minute, the turned sign of a "reduced" line.
- `ModRoll.raises` (#132, `ModRaise`): which other mods of the item a roll raises, as "increased
  Explicit Resistance Modifier magnitudes" does. It reads one more table, `ModEffectStats`: decode
  it, with its `Multiplier` column, before extracting.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Added

- `addableMods`' and `rollMods`' option `desecrated` (#114): the item has a usual mod a
  desecration revealed, so no other desecrated mod is offered.
- `Mod.radiusPassives` (#125): whether the mod gives its stats to the small or the notable
  passives in a jewel's radius. It reads one more column, `Mods.RadiusJewelType`: decode the
  tables again.
- `Mod.transformedFrom` (#129): the ordinary modifier a modifier of Fists of Stone takes the place
  of, and `stonefistSources(mods)`, which puts those of affixes on the two bases that have them.
- `described: false` on a roll whose stat no line of the game writes, `passive: true` on one
  whose value is a passive's skill id (#125).

### Fixed

- The README took the `HandWraps*` mods for the affixes of Runeforged gloves (#129). They are those
  of Fists of Stone, which a Martial Artist's gloves turn into: a `ModSource` that puts them on
  gloves with the tag `runeforged` is wrong, take `stonefistSources` in its place.

## [5.4.0] - 2026-12-27

### Added

- `AffixLimits`, the type of `addableMods`' and `rollMods`' `limits`, with an optional
  `total` (#91): the most prefixes and suffixes together, a corrupted rare jewel's 5.

### Fixed

- `gameTier` gives the tier of a mod an essence puts on the item (#117), T1 for nearly all, and
  `modLadders` keeps those mods: give the item its `itemClass`, and extract the ladders again.
- A granted skill of one fixed level has that level as its `maxLevel`, not 1, and as its
  `minLevel` (Pinnacle of Power, 20).

## [5.3.0] - 2026-12-26

### Added

- `Mod.tagIds` (#100): all of a mod's tags by id, the ones without a shown name
  too (`defences`), which a Catalyst's kind of quality goes by.
- `enchantmentKind` (`/rolls`, #98): whether a mod is a corruption's enchantment
  (the upgraded ones, Headhunter's and Glimpse of Chaos's own too), an
  instilled notable, or neither.
- `canCorrupt(item, id, mod)` (`/rolls`): whether a corruption's enchantment goes on an
  item.
- `genesisTreeSources(mods)`: the affixes an item grown on the Genesis Tree comes with
  (`GenesisTree...Crafted`) as sources on rings, amulets and belts, which their spawn
  weights keep them off.
- `Mod.liquidEmotionBases`, the jewels a Liquid Emotion puts a mod on, and
  `liquidEmotionSources(mods)`, those as sources. `ModSource.bases` and
  `RollItem.base`: a source may name the bases it goes on.
- Reads the table `LiquidEmotionOutcomes`. Decode it before extracting.
- `ModRoll.scalable`: `false` on a value the game never scales.
- Reads `Stats.IsScalable`. Decode the table again before extracting: without
  the column `buildMods` throws.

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

## [1.12.0] - 2026-12-22

### Added

- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

## [1.11.0] - 2026-12-21

### Added

- `bones` in the bundle and `bones.json` from the CLI (#86), `buildBones(source)`:
  the Abyssal bones with their item classes, levels and tag, from the new table
  `AbyssBenchTicketTypes`. `boneFits(item, bone, itemLevel?)`, a `bone` for
  `canDesecrate`, `bones` for `goesOn`, `addableMods` and `gameTier`: the 36 desecrated
  `GenesisTree*` mods go on jewellery by the Altered Collarbone's
  `breach_desecration`. Without bones nothing changes.
- `Mod.spawnLevel` and `spawnLevel(mod)` (#86): the lowest item level a mod goes on
  at, from the new column `Mods.SpawnLevel_Override`, else its `level`.
  `buildMods` throws for tables decoded without the column: decode them again with
  this version's `GGPK_COLUMNS`.
- `MOD_COUNTS` and `count` of `rollMods` (`RollOptions`) (#86): how many mods the
  game makes an item of each rarity with, and a stop at that many.

### Fixed

- `addableMods` and `rollMods` hold a mod's `spawnLevel`, not its `level`, to the
  item level (#86): an abyss mod (level 65) is offered from item level 1, the two
  lowest deflection suffixes only from 30.
- `addableMods` asks no item level of a mod one of its `sources` puts on the item: an
  essence's goes on whatever the level, as players' items show. `fitsItemLevel` says
  so for one mod. `rollMods` still rolls none above the item level.
  An app that picks among them itself takes `rollWeight(item, mod, itemLevel)`, new,
  in place of `spawnWeight`: 0 for a mod that does not roll there at that level.
- README: a table does give `breach_desecration`, the bones'.

### Changed

- The domains' names come from ggpk's `MOD_DOMAINS` (#87), which item-extractor
  shares; the output is the same. DATA.md says which of dat-schema's names fit
  PoE2's rows.

## [1.10.1] - 2026-12-21

### Changed

- README: links to the Mods sheet in the Explorer (poe2-toolkit.rajtik.com).

## [1.10.0] - 2026-12-21

### Added

- `Mod.domainId` (#83): `Mods.Domain` as it is, named or not, which
  item-extractor's `modDomainId` matches. `RollMod.domainId` and
  `RollItem.modDomainId`, both optional.

### Fixed

- `canRoll`, `goesOn` and so `addableMods` and `rollMods` match the domain by
  its number where the item and the mod have it, else by name as before (#83).
  A waystone's mods (domain 6, which has no name: `"6"` on a mod, `null` on the
  waystone) never matched it; they roll on it now. `domain` is unchanged.
- `isDesecrated` reads `domainId` 28 where the mod has it, else the name
  `Unveiled` as before.

## [1.9.0] - 2026-12-21

### Added

- `canDesecrate(item, mod, rarity?)` (#82): whether desecration puts a mod on
  an item, a desecrated mod (domain `Unveiled`) where its spawn weights let it,
  whatever the item's domain (an amulet's affixes on amulets, a waystone's on
  waystones), on a rare item only where the rarity is given.
  `isDesecrated(mod)`: whether a mod is a desecrated one.

### Changed

- `goesOn` and `addableMods` take a desecrated mod where `canDesecrate` puts it
  (#82): item-core's `assembleItem` no longer rejects one as `not-on-base`.
  `goesOn` takes the item's rarity as a fifth argument; `addableMods` offers a
  desecrated mod on a rare item that has none yet.
  `rollMods` picks only among the mods that roll there (`canRoll`), so it rolls
  no desecrated mod.

## [1.8.0] - 2026-12-21

### Added

- `Mod.grantedSkills` (#79): the skills a mod grants, from the new table
  `ModGrantedSkills` (`Mod`, `Skill`), each as an item's "Grants Skill" line
  names it: its gem by gem-extractor's key, the active skill's name, its icon
  and its levels (ggpk's `GemSkill`, the shape of item-extractor's
  `grantedSkills`). Absent when the mod grants none; 161 mods on 1.0.0.5.3,
  most of them a unique's that write no line of their own (Herald of Ash, Cast
  on Block). Reads `SkillGems`, `GemEffects`, `GrantedEffects`, `ActiveSkills`,
  `ItemExperiencePerLevel` and `BaseItemTypes` through ggpk's `gemSkills`
  (`GGPK_TABLES`, `GGPK_COLUMNS`). Needs `@poe2-toolkit/ggpk` 2.0.
- Sources (#12): `ModSource`, a way a mod goes on items its spawn weights
  keep it off that the game's data does not hold (Runeforged gloves'
  `HandWraps*` affixes, mods seen on trade), as an app supplies it: the mod,
  the item classes, the tags an item needs too, how it is known. The toolkit
  ships none. `essenceSources(mods)` gives an essence's mods as sources, from
  `essenceItemClasses`. `addableMods` takes them as `sources` (`goesOn`,
  `sourceFits`); `rollMods` never rolls such a mod, which has no weight there.
  `checkModSources` reports a source that does not fit the data.
  `RollItem.itemClass` (item-extractor's `itemClass`), optional.
- `ModBundle.icons` and `buildModIcons`: the icons of the skills the mods grant,
  where the source decodes images (`createCdnSource`'s does). The CLI writes
  them to `icons/`.

## [1.7.0] - 2026-12-20

### Added

- `ModRoll.displayMin` and `displayMax` (#8): each roll's range as its line
  shows it, the description's handlers applied (Life Regeneration stored per
  minute, `126-180`, shows `2.1-3` per second; a "reduced" roll of -15 shows
  15). Low to high, as the line's `(low-high)`; `null` for an end the line
  shows no number for. A roll whose ends are worded apart (-30 to 30 on
  "increased") keeps its sign: -30 to 30. `min` and `max` stay raw. Needs `@poe2-toolkit/ggpk`
  1.14 (`shownRange`).
- `Mod.desecrated` (#11): the desecrated pool, domain 28, which dat-schema
  names `Unveiled`: never rolled naturally; desecration rolls its prefixes and
  suffixes on equipment, jewels and waystones, the abyss unique jewels its
  mods of type `Unique`. `domain` is unchanged.
- `Mod.essenceItemClasses` (#10): the item classes (`ItemClasses.Id`) an
  essence puts the mod on, absent when no essence gives it. Reads the new
  tables `EssenceMods` (`TargetItemCategory`, `Mod`, `OutcomeMods`),
  `EssenceTargetItemCategories` (`ItemClasses`) and `ItemClasses` (`Id`)
  (`GGPK_TABLES`, `GGPK_COLUMNS`).

## [1.6.0] - 2026-12-17

### Fixed

- `rawModValues` on a roll of a very wide range (a timeless jewel's seed,
  79-30977) searches near the value the range's ends point to, no longer every
  value of it: a page that read such a mod back froze for a moment. A range of
  up to 2 001 values is searched as before, value by value.

### Added

- `Mod.tags` (#69): the mod's tags as the game shows them beside it ("Life",
  "Elemental", "Fire", "Attack"), `Mods.ImplicitTags` named by
  `Tags.DisplayString`, those without one left out. Reads the new columns
  `Mods.ImplicitTags` and `Tags.DisplayString` (`GGPK_COLUMNS`).

## [1.5.0] - 2026-12-17

### Added

- `rawModValues(index, mod, shown, lines?)` in `/values` (#64): a mod's raw
  values from the numbers its lines show, each roll's range searched for the
  value its line's handlers show as that number (per minute shown per second,
  a "reduced" line's negated value, a rounded percentage). The mod's lines
  tell apart values that show the same number. Needs `@poe2-toolkit/ggpk`
  ^1.12.0 (`shownValues`).
- `rollMods(item, mods, current, { rarity, itemLevel }, random)` and
  `rollValues(mod, random)` in `/rolls` (#63): an item's slots filled at
  random as the game rolls them, each mod picked among `addableMods` by its
  `spawnWeight`, each roll at a random value of its range. A seeded `random`
  gives the same item each time. The explorer rolled items with its own copy
  of this.

### Fixed

- DATA.md: how the game counts a tier (T1 the best, per item, a desecrated
  mod in its own ladder), and that the affix limits and a mod's chance are
  no columns. README: mods and items join without either package
  importing the other, no longer "no shared code".

## [1.4.0] - 2026-12-16

### Added

- `Mod.statsMarkup`: the stat lines as the game writes them, keyword links
  kept (`(15-26)% increased [Armour|Armour]`), one per line of `stats`.
- `ModBundle.descriptions` and `buildModDescriptions(source, mods)`: the
  description blocks of every stat the mods roll (`StatDescriptions` from
  `@poe2-toolkit/ggpk`), to render a mod at the values it rolled with
  `@poe2-toolkit/ggpk/stat-descriptions`. The CLI writes them as
  `stat-descriptions.json`.
- `addableMods(item, mods, current, { rarity, itemLevel, limits? })` (#57):
  the mods that can still go on an item, by the game's rules (a prefix or a
  suffix with a slot left by `AFFIX_LIMITS`, not on it already, rolling on
  the item, no family taken, of a level within the item level); `spawnWeight(item, mod)`, the
  weight it rolls with there. In `@poe2-toolkit/mod-extractor/rolls` and the
  main entry, with the types `AffixMod`, `AffixRarity` and `AddableOptions`.
- `canRoll(item, mod)`: whether a mod rolls on an item (its domain and its
  first matching spawn weight), the join the README showed as code.
  `gameTier(item, mods, id)`: the tier the game's advanced tooltip (Alt)
  shows, T1 the best, counted by level among the tiers of the mod's group
  whose spawn weights let them roll on the item, a desecrated mod's in its own
  ladder (#52). `modLadders(mods)` (`ModLadders`): only the rungs a tier
  reads, for a page that does not load every mod; the bundle's `ladders`, and
  `mod-ladders.json` from the CLI. All three in the browser-safe subpath
  `@poe2-toolkit/mod-extractor/rolls`, and in the main entry.

### Fixed

- 43 mods whose line the game words apart at one end of the roll showed the
  high end alone; they show their range now, through ggpk's `renderRange`
  (#53): `BerserkInfluenceRageLossDelay1` reads "Inherent Rage loss starts
  (1-2) seconds later", `BeltImplicitCharmSlots3` "Has (1-3) Charm Slots",
  the map boss and Vaal vessel mods "(1-2) additional Strongboxes", "(1-3)
  additional Fossils".

### Changed

- Depends on `@poe2-toolkit/ggpk` ^1.11.0 (`pickStatDescriptions`,
  `renderRange` wording a range as the game does).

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

## [1.2.1] - 2026-12-13

### Changed

- Renders a roll's range through `renderRange` from `@poe2-toolkit/ggpk`
  (now `^1.7.0`), where the merge of the min and max lines moved so the gem
  extractor can share it.

### Fixed

- Four map mods read one less, as Path of Building shows them: their
  description marks the value `subtract_one`, which `@poe2-toolkit/ggpk` 1.7.0
  now applies ("Area contains 1 Reactivation Runes" for a value of 2) (#37).
- A stat the game shows on two lines has a real line break where it had a
  literal `\n` (backslash, n): 169 mods in 1.0.0.3.3. It stays one entry in
  `stats`, as gem-extractor has it (#39). Comes with `@poe2-toolkit/ggpk` 1.7.0.

## [1.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.1.0] - 2026-12-01

### Added

- `poe2-mod-extract --patch latest` extracts the patch the patch server
  serves now, the only one the CDN keeps. `--tables` must be decoded from
  that same patch.
- Requires `@poe2-toolkit/ggpk` `^1.4.0`.

## [1.0.1] - 2026-10-14

### Fixed

- A roll that starts at zero keeps its line, and a zero range end takes the
  line of its other end.
- Requires `@poe2-toolkit/ggpk` `^1.2.0`.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.1.3 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/ggpk` range to `^1.0.0`.

## [0.1.3] - 2026-07-17

### Changed

- Bumped the pinned `@poe2-toolkit/ggpk` range from `^0.5.0` to `^0.6.0` to
  match the current minimum version.

## [0.1.2] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the other extractor packages;
  tightened row and type safety.

## [0.1.1] - 2026-07-03

### Changed

- Scoped mod joins by domain.

## [0.1.0] - 2026-07-03

### Added

- Initial item-mod extractor.
