# @poe2-toolkit/tree-react

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tree-react.svg)](https://www.npmjs.com/package/@poe2-toolkit/tree-react)
[![types: TypeScript](https://img.shields.io/badge/types-TypeScript-3178c6.svg)](src/index.ts)
[![React 18+](https://img.shields.io/badge/react-18%2B-61dafb.svg)](https://react.dev)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/)**: the Tree sheet is drawn by this package, with the code that does it.

React renderer for the Path of Exile 2 passive tree. It's a thin view layer on
top of [`@poe2-toolkit/tree-scene`](../poe2-tree-scene): the scene says where
everything goes, and this package draws it on a **WebGL canvas (via PixiJS)** and
runs panning, zooming, hovering, and clicking.

**Code only.** This package contains no game data or art. You supply the scene
and the atlas bitmaps.

The whole tree is built once as a Pixi scene graph in world space; pan and zoom
only move the world container's transform, so the GPU recomposites without
re-rasterising any sprites. That keeps a full-tree pan/zoom smooth even where a
Canvas2D `drawImage` would fall back to the CPU.

**Optimized for mobile.** The full tree runs smoothly on phones and tablets: drag
with one finger to pan, pinch with two to zoom, tap a node to click it. Touch works
out of the box, there is nothing to turn on.

It does no geometry of its own. Positions, sizes, rotations, the hub layout, and
hit-testing all come from tree-scene. If you ever catch this package computing a
coordinate, that's a bug.

The geometry lives in a framework-agnostic package, so the same `Scene` can just as
easily be drawn from Vue, Svelte, or anything else. React is what this project
happens to use.

> **Live demo:** see this renderer in a real app at
> [poe2.rajtik.com/tree](https://poe2.rajtik.com/tree).

## Who does what

| Concern | Owner |
|---|---|
| node positions, sizes, hub geometry, arcs, hit-test math | tree-scene |
| the tree's data, a build's allocation, the game's rules | tree-core |
| WebGL canvas (PixiJS), device-pixel sizing, scene graph, layer order | this package |
| pan, zoom, wheel, pointer hover and click | this package |
| loading atlas bitmaps, colors, tooltips, surrounding UI | you |

## Install

```sh
npm install @poe2-toolkit/tree-react @poe2-toolkit/tree-scene @poe2-toolkit/tree-core
```

React 18 or newer is a peer dependency. PixiJS (`pixi.js` v8) is a direct
dependency, pulled in automatically. It's the WebGL backend.

## Usage

The tree data comes from GGG's official skill-tree export. Run it through
tree-core's GGG adapter to get a `TreeData`, build a `Scene` from it, and hand that to
`TreeView`.

```tsx
import { buildScene } from '@poe2-toolkit/tree-scene';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { TreeView } from '@poe2-toolkit/tree-react';

// Normalize GGG's data.json into the engine's TreeData (once per tree). The
// second argument is your own label for the tree, kept on `data.version`.
const data = normalizeGggTree(rawGggExport, '1_0');

// Build a render-ready scene for the current build (rebuild it on edits).
const scene = buildScene(data, { allocation });

// Draw it. `resources` (atlas bitmaps + manifest) is optional; leave it out
// and you get the vector debug render.
<div style={{ height: '100vh' }}>
  <TreeView
    scene={scene}
    resources={{ manifest, atlases }}
    activeClassId={allocation.classId}
    activeAscendancy={allocation.ascendId}
    onNodeClick={(skill) => toggle(skill)}
  />
</div>;
```

`TreeView` fills its parent: it is as wide and as tall as the element around it.
Give that element a height (a fixed one, `100vh`, a flex or grid cell). In a
parent whose height comes from its content the tree is 0 px tall and nothing
shows, with no error.

The pattern is state in, intent out. The `scene` already holds everything
visual, so the component just reports what the user did (`onNodeClick`,
`onNodeHover`, and the rest) and never touches the build itself.

## Graphics

`TreeView` doesn't load any images. You give it a `RenderResources`:

```ts
interface RenderResources {
  manifest: SpriteManifest;                     // sprite key -> native atlas rect
  atlases: Record<string, CanvasImageSource>;   // atlas id -> bitmap
}
```

To draw a node, the renderer turns it into a sprite key with the helpers in
[`spriteKeys`](src/spriteKeys.ts) (`iconKeyFor`, `frameKeyFor`, `effectKeyFor`, `jewelRadiusKeyFor`,
`questRewardIconKeyFor`, `questRewardFrameKeyFor`, `questRewardNumberKeyFor`, `atlasRootKeyFor`, `ATLAS_COUNTER_KEY`),
looks that key up in your `manifest`, and blits the rect from the
matching atlas. The keys follow GGG's atlas naming, so pointing the renderer at a
different atlas set comes down to swapping that one file. Leave `resources` out
and you get a plain vector render of discs and rails, which is handy for
debugging without art. Connections are vectors either way (see
[Connections](#connections) below).

[`@poe2-toolkit/tree-extractor`](../poe2-tree-extractor) makes the five atlases
(`skills`, `frame`, `mastery-effect-active`, `jewel-radius`, `quest-rewards`), each a PNG and its frame map. Write
them where your app serves static files. This goes after the extractor's own
example, which leaves the atlases in `graphics`:

```ts
import { mkdir, writeFile } from 'node:fs/promises';
import type { TreeBundle } from '@poe2-toolkit/tree-extractor';

// extractTree's: const { graphics } = await extractTree(source);
declare const graphics: TreeBundle['graphics'];

await mkdir('./public/assets', { recursive: true });

for (const [name, atlas] of Object.entries(graphics.atlases)) {
  await writeFile(`./public/assets/${name}.png`, atlas.png);
  await writeFile(`./public/assets/${name}.json`, JSON.stringify({ frames: atlas.frames }));
}
```

The extractor's CLI writes the same files into `<out>/assets/`. In the browser,
load them and merge the frame maps into one manifest with tree-scene's
`spriteManifest`. An atlas can be an `HTMLImageElement`, an `ImageBitmap` or a
canvas. `TreeView` cannot draw from a video or an SVG image: it says so once in
the console and leaves that atlas's sprites out.

```ts
import { spriteManifest } from '@poe2-toolkit/tree-scene';
import type { AtlasFrameMap } from '@poe2-toolkit/tree-scene';
import type { RenderResources } from '@poe2-toolkit/tree-react';

const ATLASES = ['skills', 'frame', 'mastery-effect-active', 'jewel-radius', 'quest-rewards'];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${url}`));
    image.src = url;
  });
}

async function loadResources(base: string): Promise<RenderResources> {
  const loaded = await Promise.all(
    ATLASES.map(async (name) => {
      const frames: AtlasFrameMap = await (await fetch(`${base}/${name}.json`)).json();
      const image = await loadImage(`${base}/${name}.png`);

      return { name, frames, image };
    }),
  );

  return {
    manifest: spriteManifest(Object.fromEntries(loaded.map(({ name, frames }) => [name, frames]))),
    atlases: Object.fromEntries(loaded.map(({ name, image }) => [name, image])),
  };
}

const resources = await loadResources('/assets');
```

A node has one colour icon. Unallocated nodes draw that same icon dimmed with a
50% grey multiply tint at draw time, the game's own look, so you supply a single
skill-icon atlas, not a separate inactive one.

**Weapon sets.** When the scene's nodes/rails carry a `weaponSet` tag (set by
`buildScene` from the build's `weaponSets`), `TreeView` tints them apart
from the gold basic tree: set I red, set II green by default (the in-game
colours) and set III light blue (as in PoB), on both the node frame and its
active rail. A rail bridging two sets is drawn inactive, since it belongs to
neither set's view. The set tints
and the removal-preview colour are tunable through the `colors` prop (`weaponSet1`, `weaponSet2`,
`weaponSet3`, `removePreview`, each a number like `0xe05252`): give only the
ones you change, the others keep their default. The defaults are exported as
`DEFAULT_TREE_COLORS`, for a legend: `weaponSet[1]` to `[3]` and `removePreview`.

**Jewel circles.** A jewel with a radius draws its circle (`scene.jewelRadii`)
from the `jewel-radius` atlas, or as a plain line without it. The circle is a
still image: the game turns its smoke slowly, which here would keep the whole
tree redrawing for as long as a jewel is socketed. While the socket is hovered,
the nodes inside get the `highlight` rings in white, with the widths and the
pulse of `highlightStyle`. Nothing hovers on a touch screen: pass the socket the
user tapped as `activeJewel` and its nodes are ringed the same way, until you
pass `null` (a hovered jewel socket goes before it). A node in `highlight` keeps that
ring alone. The rings pulse through
alpha alone and only while there is such a socket, so an idle tree stays idle.

**Quest rewards.** The passives quests grant (`scene.questRewards`) are drawn on the
ring around the ascendancy from the `quest-rewards` atlas, or as plain discs without
it: one the build has in colour, the others in grey. The game hides what a character
has not found; `TreeView` draws all, since a build does not say what that is. A scene
without them, `{ ...scene, questRewards: [] }`, draws none. They are no nodes, so they
report through callbacks of their own, and tree-core's `toggleQuestReward` does what a
click means:

```tsx
import { toggleQuestReward } from '@poe2-toolkit/tree-core';

<TreeView
  scene={scene}
  resources={resources}
  onNodeClick={(skill) => toggle(skill)}
  onQuestRewardClick={(skill) => setAllocation((current) => toggleQuestReward(data, current, skill))}
/>;
```

The hub artwork (class portrait and ornate ring) comes in through the optional
`centreSprites` prop, holding up to three `CentreSprite`s (`portrait`,
`ringStatic`, `ringActive`). Each is a source image `url`, optionally with the
sub-rect to crop (`sx`, `sy`, `sw`, `sh`); without one the whole image is used.
`centreSprites(art, url)` builds the prop from tree-core's `hubArt`, so no app
keeps its own table of classes, ascendancies or file names:

```tsx
import { hubArt } from '@poe2-toolkit/tree-core';
import { centreSprites } from '@poe2-toolkit/tree-react';

const art = hubArt(data, classId, ascendancy); // the build's portrait + both rings, by name
const sprites = art && centreSprites(art, (name) => `/tree/centre/${name}.png`);
```

Skip the prop and the hub falls back to a vector outline of the frame (its band
and a socket at each class start, from `scene.centre.rim`).

## The Atlas tree

Give `TreeView` a scene of tree-scene's `buildAtlasScene` and it draws that tree of the Atlas: the background in place
of the hub, the points counter with its numbers, and the lines in the Atlas' looks.

```tsx
import { toggleAtlasNode } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation, TreeData } from '@poe2-toolkit/tree-core';
import { buildAtlasScene } from '@poe2-toolkit/tree-scene';
import { TreeView } from '@poe2-toolkit/tree-react';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import { useMemo, useState } from 'react';

function AtlasTree({ atlas, tree, resources }: { atlas: TreeData; tree: string; resources: RenderResources }) {
  const [allocation, setAllocation] = useState<AtlasAllocation>({ allocated: [] });
  const scene = useMemo(() => buildAtlasScene(atlas, tree, { allocation }), [atlas, tree, allocation]);

  return (
    <TreeView
      scene={scene}
      resources={resources}
      atlasBackground={`/atlas-tree/backgrounds/${tree}.png`}
      onNodeClick={(skill) => setAllocation((current) => toggleAtlasNode(atlas, current, skill))}
    />
  );
}
```

- **`resources`** are the four atlases of tree-extractor's `atlas-tree/` (`skills`, `frame`, `ui`, `lines`), loaded as above. Their
  frames have the keys of the character's tree, so give the two trees a `TreeView` each: one keeps the textures it made by key.
- **`atlasBackground`** is the URL of the tree's background, drawn once it has loaded.
- **`atlasFont`** is the CSS font family of the counter's numbers, `serif` without it. The game's is Fontin SmallCaps (the size
  and the colour are measured with it). Its files are licensed, so declare it on your page and pass
  `"'Fontin SmallCaps', serif"`, as for [tooltip-react](../poe2-tooltip-react); the numbers are drawn once it has loaded, in the
  fallback when it cannot be.
- **Another tree** in the scene is framed anew; another allocation of the same one keeps the view.
- The canvas is transparent where nothing is drawn. The stone the game has behind every tree is tree-extractor's `tile`:
  set it as the CSS background of the wrapper through `style`.
- **The lines** are the game's art from `lines`, stretched along each; without it strokes of its widths and colours. The
  shine the game runs along the lit ones is still: see tree-extractor's `atlasTreeGraphics`.
- **An allocated node with a choice** has the number of its option over the icon (`atlasOptionKeyFor`).

## Connections

The character's edges are drawn as vector strokes, not sprites. Each `PlacedConnection` in the
scene becomes a twin rail: a wide stroke with a narrower one on top, a line
from `a` to `b` or an arc around the centre the scene gives
([`railPasses`](src/sceneStyle.ts) decides the passes). Inactive rails are
bronze with a black gap; active ones gold, or the tint of their weapon set,
which draw over the basic ones. Inside a relocated ascendancy disc the inactive
rails are black when the hub portrait lies under them, bronze on the bare
canvas.

`arcConnectorKeyFor` and `lineConnectorKeyFor` name GGG's own connector sprites,
and the cuts of the [Atlas' lines](#the-atlas-tree), which `TreeView` draws an Atlas
tree with. It does not use them for the character's tree.

## Component props

```tsx
<TreeView
  scene={scene}                 // required: buildScene's output
  resources={resources}         // atlas bitmaps + manifest (omit for vector)
  activeClassId={classId}       // rotates the active ring onto the class
  activeAscendancy={ascId}      // relocates that ascendancy disc into the hub
  centreSprites={centreSprites} // optional portrait + ring artwork
  atlasBackground={url}         // the background of an Atlas tree (a scene of buildAtlasScene)
  atlasFont={family}            // the font of its points counter
  preview={preview}             // hover highlight: pending add (gold, or the set's tint) / remove (magenta, ringing each removed node)
  edgeOverlays={overlays}       // paint groups of edges, each in its own colour (a diff, a route, a plan)
  highlight={searchHits}        // skill ids of nodes and quest rewards to ring with a standing teal ring (e.g. search hits)
  highlightStyle={ringStyle}    // tune the highlight rings' colours, widths and pulse
  activeJewel={socketId}        // a jewel socket picked by a tap: rings the nodes in its radius, as hovering it does
  colors={palette}              // tune the weapon-set tints + removal-preview colour (defaults: set I red, set II green, set III light blue, removal magenta)
  focus={worldRect}             // pass a fresh rect to pan + zoom-fit to it
  wheelZoom                     // turn on wheel zoom (off by default)
  debugIds                      // overlay each node's skill id (debug; off by default)
  zoom={{ maxScale, minFitFactor, overscroll }} // tune zoom-in cap, zoom-out floor, pan slack
  controls={controlsRef}        // imperative zoomIn() / zoomOut()
  onNodeClick={onClick}         // (skill, screen)
  onNodeDoubleClick={onDouble}  // (skill)
  onNodeHover={onHover}         // (skill, screen)
  onQuestRewardClick={onQuest}  // (skill, screen), a quest's passive on the ring; onNodeClick does not hear of it
  onQuestRewardHover={onHoverQuest} // (skill, screen)
  onInteractStart={onStart}     // a press started on the canvas (e.g. close popovers)
  className={className}         // forwarded to the canvas wrapper element
  style={style}                 // forwarded to the canvas wrapper element
/>
```

Exported types: `TreeViewProps`, `TreeViewControls`, `AllocationPreview`,
`EdgeOverlay`, `CentreSprite`, `CentreSprites`, `TreeColors`, `ZoomLimits`, `HighlightStyle`, `RenderResources`.
Every prop and every field on these types carries its own doc-comment, shown on
hover in your editor and shipped in the package's `.d.ts` - so the per-field
detail lives there, not duplicated here.

`preview` is an `AllocationPreview`: `kind` (`add` or `remove`), the `nodes`
(skill ids) and `edges` (edge keys, `min-max` of the two node ids) it would
touch, and an optional `weaponSet` (1, 2 or 3) that tints an `add` into that set's
colour. Optional `removes` and `promotes` show the rest of what the click does:
the nodes it also drops (a sibling choice) and the weapon-set nodes it turns
basic, straight from tree-core's `allocationOutcome` or `ascendancyOutcome`.
Pass `null` to clear it.

`allocationPreview(scene, outcome, weaponSet)` makes it of what tree-core says the
click would do (`allocationOutcome`, `ascendancyOutcome`, `atlasOutcome`), or `null`
when that is nothing. `allocationOutcome` is for a node not allocated yet: for the
removal of one on the character's main tree give `{ add: [], remove: [...ids], promote: [] }`
with the ids of `weaponSetRemovalSet`. It paints every line the click lights, one
that closes a loop too, not the path alone; a line between two weapon sets stays dark.

```tsx
import { atlasOutcome } from '@poe2-toolkit/tree-core';
import { allocationPreview } from '@poe2-toolkit/tree-react';

const preview = hover === null ? null : allocationPreview(scene, atlasOutcome(atlas, allocation, hover));
```

`edgeOverlays` paints arbitrary groups of edges over the base render, each in its
own colour. It is a multi-colour generalisation of `preview`'s edge highlight,
and the renderer stays agnostic about what a group means: you decide, whether a
build diff, a planned route, or anything else. Each group is `{ edges, color,
includeInactive? }`, where `edges` is a set of edge keys (`min-max` of the two
node ids), `color` is `0xRRGGBB`, and `includeInactive` also paints edges whose
endpoints are not both allocated (the dim base rails), so you can surface a path
the build does not yet hold. Groups are drawn in array order, so a later one wins
where two share an edge.

`highlightStyle` tunes the look of the `highlight` rings, each field optional:
`glowColor` / `coreColor` (the soft outer and bright inner ring), `glowWidth` /
`coreWidth`, `radius` (gap from the node frame), `pulseMs` (period; 0 for a still
ring), and `glowAlpha` / `coreAlpha` (`[trough, peak]`). The ring pulses through
alpha only, at a fixed size. `pulseGrow` is deprecated: it no longer animates and
only adds to `radius`. Omit the prop for the standing teal pulse.

`zoom` tunes the view extents, each field optional: `maxScale` caps zoom-in,
`minFitFactor` is the zoom-out floor as a multiple of the fit-the-whole-tree
scale (1 stops you zooming out past the whole tree), and `overscroll` is how far
past the edges you can pan. Omit `zoom` for the defaults (4, 0.85, 0.5).

For external +/- buttons, reach for the imperative handle on `controls`:

```tsx
const controls = useRef<TreeViewControls>(null);
// …
<button onClick={() => controls.current?.zoomIn()}>+</button>
```

## Non-goals

This package won't:

- compute or adjust any position, size, rotation, or hub placement;
- carry magic numbers for node, icon, or effect sizing;
- lock itself to one data source (it only knows `Scene` and `SpriteManifest`);
- claim to be the only frontend. A Vue, Svelte, or Livewire renderer on the same
  contract is every bit as valid.

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. Thank you to
Grinding Gear Games for making Path of Exile 2. See the repository
[NOTICE](../../NOTICE.md).

## License

MIT. See [LICENSE](./LICENSE).
