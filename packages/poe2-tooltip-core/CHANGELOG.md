# Changelog

All notable changes to `@poe2-toolkit/tooltip-core` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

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
