# Changelog

All notable changes to `@poe2-toolkit/tooltip-extractor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- `strings` has the line over the options of an Atlas passive, `PassiveSkillMultiSelectionReallocatableNodePopupDescription` (#188).
- `keywordItems`, `buildKeywordItems`: the items a word of a text names, with their icons (#188), and the text
  `PassiveNodeUnallocated`. Decode the tables again: it reads `KeywordPopupItemReference`, `Words` and
  `KeywordPopups.ItemReference`.
- The numbers of options go up to 15 (`art.options`), as many as the game has: an Atlas passive has up to eight options.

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

### Fixed

- Every PNG has the game's colours where it is half transparent, not the item's bands and symbols alone (#144): the header art,
  the frames, the separators, the art behind a gem and its stat lines were too dark. ggpk's decoder does it now.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `art.options` (#133): the art of a quest reward's numbered options, its PNGs among the icons, and
  the text over them in `strings`.
- `art.item` (#130): the green gem and the band of an item's desecrated mod, their PNGs among the icons.
- `colours.VeiledModAbyssHighlighted` (#130), the green of a desecrated mod's tier, and
  `parseUiColours`, which reads it from the UI's settings outside the `MarkupColours` block.
- `art.item.modBand` (#137), the dark band of every mod in the advanced view, and `art.item.breachBand`
  with `colours.VeiledModBreachHighlighted` (#140), the purple of a desecrated mod of the Genesis Tree.
  The PNGs of `art.item` have straight alpha: the game's textures hold colours multiplied by it.
- `strings` has the rows of the levels a character's modifiers change (#121),
  `ItemDisplaySkillGemPlusLevelsFromGlobalStats` and its three siblings.
- `art.item.vaalSymbol`, the mask of a Vaal unique, and `art.item.hinekorasLock`, the eye of Hinekora's Lock,
  with its text in `strings` (#122).

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Added

- `TooltipData.jewelRadii` (#125): the names of the jewels' sizes by their radius, from a new
  table, `PassiveJewelRadii`; `buildJewelRadii` gives it alone. Decode it before extracting.

### Changed

- The tooltip data has the texts of a jewel's "Radius" and "1 Historic", of its mods that
  give their stats to passives in its radius and of the desecrations it has left, which tooltip-core asks for: extract it again.

## [5.4.0] - 2026-12-27

### Changed

- The tooltip data has the texts of a gem's level changed by corruption (#106), "Added
  Attack Time" (#107), "Twice Corrupted" (#105), a support's "Category" (#108), a skill's "Use Time" and "Instant" (#119) and
  a flask that recovers "every 2 Seconds" (#113), which tooltip-core asks for: extract it again.

## [5.3.0] - 2026-12-26

### Changed

- The tooltip data has one more text, "Mirrored", which tooltip-core 5.3.0 asks for:
  extract it again.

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

## [0.10.0] - 2026-12-22

### Added

- `icons.report.missingRefs`: the references that `missing` counts; the CLI prints
  them.

## [0.9.6] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.12.
- DATA.md (#90): which header a passive node draws and which frame a rarity has are in the tables, held to them by tests.

## [0.9.5] - 2026-12-21

### Changed

- README: links to the Tooltips sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.9.4] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11.2.

## [0.9.3] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11.1.

## [0.9.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11: `itemSkillLines`, an item's "Grants Skill" lines outside its tooltip.

## [0.9.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/ggpk` 2.0 (#70) and `@poe2-toolkit/tooltip-core` 0.10.

## [0.9.0] - 2026-12-21

### Added

- `strings` carry `ItemPopupSanctified` ("[Sanctified]") and
  `ItemDescriptionPassiveJewel` (a jewel's line on how it is used), which
  tooltip-core's `TOOLTIP_STRINGS` now names (#77): needs that tooltip-core.

## [0.8.1] - 2026-12-17

### Changed

- Needs `@poe2-toolkit/tooltip-core` ^0.8.0: an app on its new version gets one
  copy, not two.

## [0.8.0] - 2026-12-17

### Added

- `art.pin.pin4k` and `close4k` (#63): the pin's and the cross's 4K
  sprites (`Common/4K/FourButtonPinFlat`, `FourButtonCloseFlat`), outlined,
  as GGG's web tree draws them; decoded with the rest. Needs
  `@poe2-toolkit/tooltip-core` ^0.7.0.

### Fixed

- `buildTooltipIcons` with an `art` that has no `pin4k` or `close4k` (both
  optional): it asked for an undefined sprite.
- README and DATA.md: `ClientStrings2` among the tables the extractor
  reads, and which texts an item's tooltip takes from where.

## [0.7.0] - 2026-12-16

### Added

- `strings` hold the game texts an item's tooltip reads (#40): its row
  labels ("[Physical] Damage", "Cold Damage", "[Evasion|Evasion Rating]",
  ...), the damage range and percentage templates, the short
  attribute names and "[Corrupted]", as tooltip-core's `TOOLTIP_STRINGS`
  names them.
- `strings` read `ClientStrings2` too, where a granted skill's "Level {1} {0}
  (Max Level {2})" is; `GGPK_TABLES` and `GGPK_COLUMNS` add it.
- `strings` hold the texts of an item's advanced view (#52): "Item Level"
  (`ItemDisplayStringItemLevel`), "Prefix", "Suffix", "Implicit"
  (`UnifiedCraftingCategoryPrefix`, `...Suffix`, `...Implicit`) and "Unique"
  (`ItemDisplayStringUnique`). Needs the tooltip-core that names them.

### Changed

- Depends on `@poe2-toolkit/tooltip-core` ^0.6.0, whose `TOOLTIP_STRINGS` name
  the item texts.

## [0.6.0] - 2026-12-15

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

## [0.5.0] - 2026-12-15

### Added

- The label of a support gem's requirement row (#42): `strings` keeps the
  `ClientStrings` row `SupportGemRequirementsLabel` ("Support Requirements: ",
  linked to its keyword popup).

## [0.4.0] - 2026-12-15

### Added

- The titles of a support gem's skill boxes (#44): `strings` keeps the
  `ClientStrings` rows `SupportGemUtilityPopupTitle` ("Supportable Skills") and
  `UnsupportableSkills`, as tooltip-core's `TOOLTIP_STRINGS` now names them.
- The frame round a gem's tooltip (`art.gem.border`, `HoverFrameGem`) and the
  art of a support's skill boxes (`art.gem.supportBox`): the branch lines and
  the two boxes, cut from the texture that holds
  both (`SupportableBg`) as `SupportableBgSupportable` and
  `SupportableBgUnsupportable`. `SUPPORT_BOXES_SPRITE` names the texture.

## [0.3.0] - 2026-12-15

### Added

- `frames`: the item tooltip frames of `ItemFrameType`, keyed by `Id`: header
  art for a one-line and a two-line title, the separator and the colour
  (`buildFrames`; `ItemFrameType` joins `GGPK_TABLES`) (#43). Their sprites
  are decoded with the rest of the art. A frame whose art the patch lacks is
  left out (PoE1's `DivinationCard` and `RunicSupporterFoil`), so no sprite of
  a frame counts as missing.
- `strings` also holds the texts an augment's tooltip reads: "Stack Size",
  "Limited to", "Socket-bound", "Bonded:" and the game's generic augment
  description.

### Changed

- Requires `@poe2-toolkit/tooltip-core` `^0.3.0`.

## [0.2.0] - 2026-12-14

### Added

- `strings`: the `ClientStrings` rows a gem's tooltip reads, keyed by `Id`
  (`buildStrings`; `ClientStrings` joins `GGPK_TABLES`) (#40).
- `art.gem`: the gem tooltip's art (title bars, background, stat line band,
  separator, icon frame, the tabs' corners and strip and the line they stand
  on), decoded with the rest.
- `images`: the game's inline images by mark (`MarkupImages` in
  `uisettings.xml`, `parseMarkupImages`), each decoded as a PNG, a UI sprite or
  a DDS file; a controller's buttons, drawn on a console only, left out;
  `readUiSettings` reads the file once for both blocks.

## [0.1.1] - 2026-12-14

### Changed

- No change to the code. The first release through the Release workflow, which
  validates the package's npm trusted publishing.

## [0.1.0] - 2026-12-14

### Added

- `extractTooltips(source)`: what `@poe2-toolkit/tooltip-core` draws tooltips
  from (#40). The game's text colours by markup tag (`MarkupColours` in
  `metadata/ui/uisettings.xml`), its keyword popups by id (`KeywordPopups`,
  released ones with a title of their own), and the passive tree's tooltip art
  (normal, notable, keystone and jewel socket headers, the pin button)
  as UI sprite names and PNGs, and the anointment items (`BlightCraftingItems`)
  with their names and icons.
- `poe2-tooltip-extract` CLI: writes `tooltips.json` and the PNGs.
- `GGPK_TABLES`: the tables it reads.
