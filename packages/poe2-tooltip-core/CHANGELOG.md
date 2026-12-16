# Changelog

All notable changes to `@poe2-toolkit/tooltip-core` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [0.5.2] - 2026-12-16

### Fixed

- README: `Tooltip` lists `border` and `panels`, `Span` lists `image`, as the
  types have them. React is named as one view among others.

## [0.5.1] - 2026-12-15

### Changed

- README: the node example takes the node's id from the caller instead of a
  fixed id that the 1.0 tree no longer has, and handles an id the tree lacks.

## [0.5.0] - 2026-12-15

### Added

- A support gem's "Support Requirements: +5 Int" row (#42), after the level it
  requires: `TooltipGem.supportRequirement` (gem-extractor's
  `supportRequirement`) and the label `TOOLTIP_STRINGS.supportRequirements`
  (`ClientStrings.SupportGemRequirementsLabel`). The gem input takes
  `supportBrackets`, the number the game prints in brackets after each
  attribute (the points every socketed support takes, this one included),
  which belongs to the character and is printed as given; gem-extractor's
  `supportBrackets` computes it. Gem or tooltip data from before it shows no
  row.
- A support gem's "Requires: Level 65" row (#45), from the gem's own level:
  `TooltipGem.req` (gem-extractor's `req.level`), shown on a support with no
  tier and a level above 1, as the game does. A support no longer reads its
  level curve, which holds 1 throughout.

## [0.4.0] - 2026-12-15

### Added

- A support gem's skill boxes, as the game's tooltip shows them since
  1.0.0.4.3 (#44): the gem input takes `supportPanel` (the player's skills split
  by gem-extractor's `supportPanel`), and the tooltip gets `panels`, one
  `TooltipPanel` per non-empty list ("Supportable Skills", "Unsupportable
  Skills"). New `TOOLTIP_STRINGS.supportable` and `unsupportable`
  (`ClientStrings`), `TOOLTIP_COLOURS.panelTitle` and `panelSkill`. Types
  `TooltipPanel`, `TooltipPanelRow`, `TooltipSupportPanel`, `TooltipSupportRow`.
  Both boxes are drawn, an empty one too, as the game does; each carries its art
  (`TooltipPanel.art`) from the new optional `GemArt.supportBox`
  (`SupportBoxArt`).
- `Tooltip.border`: the frame round a gem's tooltip, from the new optional
  `GemArt.border`. Tooltip data from before either has neither, and the
  tooltip is built without them.
- `hasClientString`: whether tooltip data has a game text. A support's boxes
  are left out, not thrown on, with tooltip data from before their titles.

## [0.3.0] - 2026-12-15

### Added

- `TooltipData.frames` and `ItemFrame`: the item tooltip frames from
  `ItemFrameType` (header art for a one-line and a two-line title, separator,
  colour), as tooltip-extractor gives them (#43).
- Augment tooltips (#43): `buildTooltip({ kind: 'augment', name, augment,
  socketed? })` lays out a rune's, soul core's or idol's tooltip as the game
  does, in the currency frame: stack size, type and limit, the level it
  requires, "Socket-bound", the effects, the flavour text and the description
  (the game's generic one for a currency augment without its own). `socketed`
  drops the stack size and the description, as the game does in a socket, and
  `socketed: { slots }` (`AugmentSocket`) keeps only the lines for the item's
  slots, as the game shows a socketed augment;
  `bonded` adds the bonded effects under the effects, each after the game's
  "Bonded:" label, for a planner's list to pick from. The input is
  `TooltipAugment`, which rune-extractor's `Rune` fits; an entry of an older
  rune-extractor throws saying so.
- `TOOLTIP_STRINGS.stackSize`, `limitedTo`, `augmentDescription`,
  `socketBound` and `bonded`: the game texts an augment's tooltip reads.
- `TOOLTIP_COLOURS.augment*`: the colours of an augment's parts, measured from
  the game and matched to its markup colours.
- `Tooltip.frame` can be `'item'`: an item's header art, from `frames`.
- `markupInline`: a text in one colour as one line, its lines joined.

## [0.2.0] - 2026-12-14

### Added

- A gem's tooltip (#40): `buildTooltip({ kind: 'gem', gem, scaling, requirement, level? })`,
  over the gem's level range or at one level, laid out as the game lays it out.
  The labels and value templates are the game's `ClientStrings`
  (`TOOLTIP_STRINGS`, `clientString`); the colours are in `TOOLTIP_COLOURS`.
- `Tooltip` gains optional fields a gem's tooltip fills: `banner`, `subtitle`,
  `icon`, `background`, `separator`, `sectionStyles` (alignment, the stat line
  band, the break before a section), and `tabs` with `tabsAt` for the skills
  and stat sets the game shows one at a time. A span's text may hold a line
  break. A node's and a keyword's tooltip are unchanged.
- `TooltipData.strings`, `TooltipData.images` and `TooltipArt.gem`, from
  tooltip-extractor; `Tooltip.tabArt`, the game's art of a gem's tabs.
- `markupLines` reads an inline image (`<<support_context_spell>>`) into a run
  with its sprite (`Span.image`) where it used to leave it out.
- Types for the gem input (`TooltipGem`, `TooltipGemScaling`,
  `TooltipGemRequirement`, ...) and `TooltipTab`, `SectionStyle`, `GemArt`.

## [0.1.2] - 2026-12-14

### Fixed

- A keyword, colour or tag named like a property of a plain object
  (`constructor`, `toString`) is no longer found on the object's prototype:
  `buildTooltip({ kind: 'keyword', id: 'constructor' })` throws "no keyword
  popup" instead of crashing, and `[toString]` in a text reads as plain text.

## [0.1.1] - 2026-12-14

### Changed

- No change to the code. The first release through the Release workflow, which
  validates the package's npm trusted publishing.

## [0.1.0] - 2026-12-14

### Added

- `buildTooltip(input, data)`: the tooltip of a passive tree node or a keyword
  popup, ready to draw (#40). The title and the stat lines with their keyword
  links, the flavour text, the items that anoint the node, each run of text in the game's colour, the header art of
  the node's kind. A linked word carries the
  key of its popup, which the same call builds. A node is a `TreeNode` or only
  the fields the tooltip reads (`TooltipNode`), for a node known outside the tree.
- `markupLines`: reads the game's text markup (`[Key|Shown]`, `<tag>{...}`,
  `<rgb(...)>{...}`) into lines of styled spans.
- `NODE_FRAMES` and `TOOLTIP_COLOURS`: the header each node kind draws and the
  colour of each part.
