# Changelog

All notable changes to `@poe2-toolkit/tree-react` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions
follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- `TreeView` draws a scene of `buildAtlasScene` (#188): the background given in the new `atlasBackground`, the points
  counter in `atlasFont`, the root, the lines in the game's art and the number of a picked option. Another tree in the scene is framed anew.
- `allocationPreview(scene, outcome, weaponSet)`: `TreeView`'s `preview` of a click, from tree-core's outcome of it.
- `atlasOptionKeyFor`, the sprite key of a picked option's number.

### Fixed

- `TreeView`: a tree narrower than half the view was pushed to its left edge. It stays centred, and can be dragged anywhere
  inside the view.

## [6.1.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Fixed

- `TreeView`: a host that changed its size while Pixi was starting left the tree stretched and the pointer beside the
  nodes. The renderer now takes the host's size once it has started (#186).

## [6.0.0] - 2026-12-31

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `TreeView` draws the quests' passives on the ring around the ascendancy (#133). Load the
  `quest-rewards` atlas with the others; without it they are plain discs. `highlight` rings them
  too.
- `questRewardIconKeyFor`, `questRewardFrameKeyFor` and `questRewardNumberKeyFor`: the atlas keys they
  are drawn by.
- `onQuestRewardClick` and `onQuestRewardHover`: they are no nodes, so `onNodeClick` and
  `onNodeHover` do not report them.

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

### Added

- `TreeView`'s `activeJewel`: rings the nodes in the radius of a picked socket's
  jewel without a hover, for touch screens (#96).

### Fixed

- A highlighted node inside a hovered jewel's circle keeps the highlight's ring:
  the white one covered it.

## [5.2.0] - 2026-12-25

### Added

- `TreeView` draws the circle of a socketed jewel (#95), from the new
  `jewel-radius` atlas or as a line without it, and rings the nodes inside in
  white while the socket is hovered. The circle is still and the rings are the
  highlight's, so an idle tree is not redrawn.
- `jewelRadiusKeyFor`: the atlas key of a circle's sprite.

## [5.1.0] - 2026-12-23

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.
- README: says that the tree is optimized for mobile devices and how touch
  works.

## [3.0.0] - 2026-12-22

### Changed

- **Breaking:** takes its scene from `@poe2-toolkit/tree-scene` (#71), which now
  holds `buildScene`, in place of `@poe2-toolkit/tree-core`.

## [2.3.4] - 2026-12-21

### Changed

- README: links to the Tree sheet in the Explorer (poe2-toolkit.rajtik.com).

## [2.3.3] - 2026-12-17

### Changed

- Needs `@poe2-toolkit/tree-core` ^3.8.0 (#64): the scene it draws leaves out
  the lines the game does not draw (`hideConnection`), and an app on tree-core
  3.8 gets one copy of it, not a second, older one under tree-react.

## [2.3.2] - 2026-12-16

### Changed

- `TreeView` is split into modules that are tested on their own: the scene
  graph, the overlay, the textures with image loading, and the pan, zoom and
  pointer input. The whole package is now covered at 100%, `TreeView`
  included. Nothing changes in the public API or in what is drawn.

## [2.3.1] - 2026-12-15

### Fixed

- An atlas given as an `ImageBitmap`, an `HTMLCanvasElement` or an
  `OffscreenCanvas` is drawn. `RenderResources.atlases` takes any
  `CanvasImageSource`, but only an `HTMLImageElement` was drawn: any other
  kind left the tree in its vector look with no word why. A video or an SVG
  image, which Pixi cannot draw from, is now reported once in the console.

## [2.3.0] - 2026-12-13

### Added

- `centreSprites(art, url)` builds the `centreSprites` prop from tree-core's
  `hubArt`, so an app keeps no table of classes, ascendancies or file names.
- `CentreSprite` takes `sx`/`sy`/`sw`/`sh` as optional: without them the whole
  image is used. The old shape still works. `CentreSprites` is exported.

### Changed

- Requires `@poe2-toolkit/tree-core` 3.4 or newer (`centre.rim`).
- Without the hub art, the hub is drawn as the frame shows: its band and a
  socket at each class start, the active class's in gold. It used to draw the
  ring sprites' bounds, which put the class starts inside the circle, and a
  stray line ran into the centre.
- The hub falls back to that outline until its art has loaded, or for good
  when an image is missing; it used to stay empty.

### Fixed

- An ascendancy disc's inactive rails were black on the bare canvas when no
  portrait lay under them. They are drawn bronze unless the portrait is drawn.

## [2.2.0] - 2026-12-13

### Changed

- The highlight pulse no longer rebuilds the scene. The overlay sits in its own
  render group, and the rings are drawn once per change of highlight, zoom,
  ascendancy or style, then pulse through alpha alone. A pulsing search costs a
  fraction of a millisecond per frame instead of rebuilding every node.
- Rings keep a fixed size, the one they used to reach at the pulse peak. They
  no longer grow and shrink.
- Pixi's own pointer events are off. TreeView hit-tests the pointer itself, and
  Pixi walked the whole scene on every move for nothing.

### Deprecated

- `HighlightStyle.pulseGrow`. It no longer animates and only adds to `radius`;
  fold it into `radius`.

### Fixed

- No ring on a highlighted ascendancy node off the active disc. The tree does
  not draw such a node, so its ring hung over empty space.
- A highlight that rings nothing, such as masteries alone, no longer keeps the
  ticker rendering every frame.

## [2.1.1] - 2026-12-13

### Changed

- Requires `@poe2-toolkit/tree-core` 3.3 or newer. The ascendancy disc offset
  (`ascendancyDiscOwner`, `ascendancyOffset`) moved there, so the renderer
  imports it instead of computing it.

## [2.1.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [2.0.0] - 2026-12-11

Path of Exile 2 1.0.

### Changed

- **Breaking:** requires `@poe2-toolkit/tree-core` 3. Weapon sets are
  `1 | 2 | 3`, so `ResolvedTreeColors.weaponSet` and
  `DEFAULT_TREE_COLORS.weaponSet` carry a third key, and
  `AllocationPreview.weaponSet` takes 3.

### Added

- Weapon set III tint: `TreeColors.weaponSet3`, default `0x40a0ff` (light blue,
  as in PoB), on node frames, active rails and the add preview. Set III rails
  draw over set II.

## [1.2.1] - 2026-12-01

### Fixed

- A click on a node no longer turns into a pan when the hand jitters a few
  pixels while pressing. The press now counts as a drag only once the pointer
  strays more than 5 px from where it went down; before, any single move over
  2 px did, which a slow frame made easy to hit.
- A click is no longer dropped when the browser releases pointer capture just
  before the pointer-up.
- `onNodeHover` reports `null` once a press turns into a pan, so hover UI such
  as a path preview stays up through a click and goes away on a pan.

## [1.2.0] - 2026-11-30

### Added

- `AllocationPreview` takes optional `removes` and `promotes`: the nodes the
  same click drops besides its own (a sibling choice) and the weapon-set nodes
  it turns basic, as tree-core's `allocationOutcome` and `ascendancyOutcome`
  report them. They are ringed in the removal and the basic add colour.

### Fixed

- `onNodeHover` and `onNodeClick` report a node of the active ascendancy disc at
  its position in the hub, where it is drawn, not at its far world anchor.

### Changed

- Depends on `@poe2-toolkit/tree-core` 2.

## [1.1.1] - 2026-11-25

### Fixed

- Unmounting a `TreeView` no longer releases pixi's page-wide resource pools.
  Another live `TreeView` (or the second mount under React StrictMode) could
  crash on its next redraw with "Cannot read properties of null (reading
  'clear')". The canvas is still removed and the WebGL context still released.

## [1.1.0] - 2026-10-14

### Added

- A replacing ascendancy (the Abyssal Lich) draws, highlights and hit-tests
  the nodes of the disc it plays on, which stay tagged with their owner.

### Changed

- Bumped the pinned `@poe2-toolkit/tree-core` range to `^1.1.0`.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.8.3 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Bumped the pinned `@poe2-toolkit/tree-core` range to `^1.0.0`.
- Internal cleanup in `TreeView`: hoisted the highlight-style tuple reads out
  of the memo dependency list and dropped dependencies the pointer-move handler
  never read. No behaviour change.

## [0.8.3] - 2026-07-20

### Fixed

- Stopped the canvas from rendering every frame forever, even while the tree
  view sits idle with nothing changing on screen. `Application` now runs on
  render-on-demand: a frame is only painted after a real state change
  (pan/zoom, hover, highlight, resize, focus), and the per-frame ticker only
  runs while the highlight pulse animation is actually active. Fixes
  unnecessary GPU/CPU/battery usage on any page with the tree mounted.

## [0.8.2] - 2026-07-17

### Changed

- Test-only release: covered every `spriteKeys` branch (icon, frame and
  connector key helpers), lifting the module from 73% to 100% line coverage.
  No runtime changes.

## [0.8.1] - 2026-07-12

### Fixed

- End hover state when the pointer leaves the canvas.

## [0.8.0] - 2026-07-12

### Added

- Configurable allocation palette, with in-game weapon-set colours.

## [0.7.2] - 2026-07-11

### Changed

- Extracted render decisions into pure, testable modules.

## [0.7.1] - 2026-07-02

### Changed

- Documented output contracts and added field-level JSDoc.

## [0.7.0] - 2026-06-28

### Added

- Pinch-zoom the passive tree on touch.

## [0.6.1] - 2026-06-27

### Changed

- Extracted viewport math into a testable module and covered it with tests.

## [0.6.0] - 2026-06-27

### Added

- `edgeOverlays` for multi-colour edge highlighting.

## [0.5.0] - 2026-06-26

### Added

- Weapon-set allocation support and GGPK-derived point budgets.

### Removed

- Path of Building import support.

## [0.4.1] - 2026-06-24

### Added

- Tunable search-highlight rings via `highlightStyle`.

## [0.4.0] - 2026-06-24

### Added

- Dim unallocated node icons at render time (0x808080 multiply), matching the
  game and PoB, instead of drawing them from a baked grayscale atlas.

### Fixed

- Clamp drag-pan so the tree can't be dragged off-screen.

### Changed

- **BREAKING:** `iconKeyFor` drops its `allocated` argument and always
  resolves the active sprite; consumers now rely on the render-time tint for
  the unallocated look.

## [0.3.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.3.0 release.

## [0.2.0] - 2026-06-24

### Added

- Show debug ids on relocated ascendancy nodes.

## [0.1.3] - 2026-06-23

### Added

- Render the passive tree with WebGL via PixiJS.
- StrictMode-safe Pixi init; lossless arc geometry from the `.psg`.

## [0.1.2] - 2026-06-23

### Fixed

- Update `drawRef` inside an effect instead of during render.

## [0.1.1] - 2026-06-23

### Changed

- Coalesce tree repaints to one per frame.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
