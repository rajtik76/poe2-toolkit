# @poe2-toolkit/tree-scene

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tree-scene.svg)](https://www.npmjs.com/package/@poe2-toolkit/tree-scene)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/)**: the Tree sheet shows what this package produces, with the code that gets it.

The geometry of the **Path of Exile 2 passive tree**.
[`@poe2-toolkit/tree-core`](../poe2-tree-core)'s tree data and a build's
allocation in; a fully positioned, correctly sized `Scene` out, which any
renderer can draw, and its projection to the screen.

Pure TypeScript, no DOM, no canvas, no framework. Its only dependency is
tree-core.

**Code only.** This package contains no game data or art. You supply the tree
data and graphics.

> **Live demo:** this engine places the passive tree at
> [poe2.rajtik.com/tree](https://poe2.rajtik.com/tree) (rendered via
> [`@poe2-toolkit/tree-react`](../poe2-tree-react)).

## Contents

- [Why](#why)
- [Install](#install)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [The output (`Scene`)](#the-output-scene)
- [Coordinate spaces and projection](#coordinate-spaces-and-projection)
- [Framing the view](#framing-the-view)
- [Graphics: the sprite manifest](#graphics-the-sprite-manifest)
- [Geometry rules](#geometry-rules)
- [Connections](#connections)
- [The hub and the classes](#the-hub-and-the-classes)
- [The Atlas tree](#the-atlas-tree)
- [What gets filtered out](#what-gets-filtered-out)
- [API reference](#api-reference)
- [License and credits](#license-and-credits)

## Why

Existing PoE2 tree renderers ship as whole applications, not reusable libraries,
and they tend to hard-code node sizes and positions as magic constants. The goal
here is the opposite: **from the input data alone, the engine knows exactly where
everything is and how big it is.** "Looks like the game" becomes a property of the
data, not of each author's guesswork.

The tree is split so each part can be reused on its own:

- [`tree-core`](../poe2-tree-core) holds the data and the game's rules: what a
  build allocates, what each node shows.
- **`tree-scene`** (this package) does all the math and owns no pixels.
- A thin view, e.g. [`tree-react`](../poe2-tree-react), draws what the scene holds
  and owns no math. The same `Scene` is open to Vue, Svelte, or any other view.

## Install

```sh
npm install @poe2-toolkit/tree-scene @poe2-toolkit/tree-core
```

ESM only. Node 22+. Ships its own `.d.ts`.

## How it works

A small pipeline, each stage with one job and a plain data contract between it
and the next:

```
your data --[adapter]--> TreeData --[buildScene]--> Scene --[project]--> ScreenScene
                         (tree-core)                (world)             (pixels)
```

1. **`normalizeGggTree(raw, version)`**, tree-core's adapter, turns the export into
   `TreeData`.
2. **`buildScene(data, { allocation })`** takes each node as the build has it
   (tree-core's `passiveNodes`) and assembles a render-ready
   [`Scene`](#the-output-scene): every node positioned and sized in world space,
   every edge resolved to a line or an arc, every effect pattern placed, the
   central hub laid out. Nothing geometric is left for the renderer.
3. **`project(scene, viewport, size)`** maps the world-space `Scene` to a
   `ScreenScene` of pixel coordinates, culled to the viewport. The renderer walks
   the resulting arrays and blits, with no `* scale` or `+ offset` of its own.

## Quick start

```ts
import { readFileSync } from 'node:fs';
import { toggleAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { buildScene, nodeAt, project, projectPoint } from '@poe2-toolkit/tree-scene';

// 1. tree-extractor's data.json, normalized once.
const data = normalizeGggTree(JSON.parse(readFileSync('./public/data.json', 'utf8')), '1_0');

// 2. A scene for the current allocation. Omit `allocation` for an unallocated tree.
const witch = data.classes.find((cls) => cls.name === 'Witch')!;
const allocation = { classId: witch.id, allocated: [] as number[] };
const scene = buildScene(data, { allocation });

// 3. Project to the viewport, then draw `screen.nodes` / `.connections` / `.masteryEffects` / `.jewelRadii` / `.questRewards` however you like.
const viewport = { tx: 640, ty: 360, scale: 0.1 };
const screen = project(scene, viewport, { width: 1280, height: 720 });
console.log(screen.nodes.length > 0); // true

// 4. Hit-test a click and toggle that node.
const click = projectPoint(viewport, scene.nodes.find((node) => node.skill === 4739)!);
const hit = nodeAt(scene, viewport, click.x, click.y);
console.log(hit); // 4739

if (hit !== null) {
  const allocated = toggleAllocation(data, witch.startNode, new Set(allocation.allocated), hit);
  console.log(buildScene(data, { allocation: { ...allocation, allocated } }).nodes.some((node) => node.allocated)); // true
}
```

## The output (`Scene`)

`buildScene` returns a `Scene`: everything positioned and sized in world space,
ready to project and draw.

```ts
interface Scene {
  nodes: PlacedNode[];             // positioned + sized + allocation state
  connections: PlacedConnection[]; // each resolved to a line or an arc
  masteryEffects: PlacedEffect[];  // background patterns (notables + masteries)
  jewelRadii: PlacedJewelRadius[]; // the circles of the socketed jewels, with the nodes inside
  questRewards: PlacedQuestReward[]; // the quests' passives on the ring around the ascendancy
  centre: CentreLayout;            // hub geometry, visible frame (rim) + per-class ring rotation
  bounds: WorldRect;               // whole tree, including far ascendancy discs
  mainBounds: WorldRect;           // main tree only (use this to fit the view)
  atlas?: PlacedAtlas;             // on a scene of buildAtlasScene: its background and points counter
}
```

Each `PlacedNode` carries its world centre, icon and frame diameters, a hit-test
radius, its `kind` (tree-core's
[node kinds](../poe2-tree-core#node-kinds): `normal`, `notable`, `keystone`, `mastery`, `jewel`,
`attribute`, `classStart`, `ascendancyStart`, `ascendancyNormal`,
`ascendancyNotable`), whether it is allocated, its owning ascendancy if any, and
any jewel socketed into it.

`jewelRadii` has a `PlacedJewelRadius` for each jewel of the allocation that
draws a circle (tree-core's
[`jewelRadius`](../poe2-tree-core#the-circle-a-jewel-draws) decides) and sits in
an allocated socket: the socket's `skill`, the centre (`x`, `y`: the socket, or
the keystone From Nothing names), the `radius`, a ring's `innerRadius`, the
`nodes` inside and the names of its sprites (`art`). The nodes are the ones the
tree shows, up to and including the edge, without the one in the centre,
masteries and ascendancy nodes. It needs tree-extractor's data; on GGG's own
export the list is empty.

`questRewards` has a `PlacedQuestReward` for every passive a quest grants, taken by
the build or not (tree-core's [quest rewards](../poe2-tree-core#quest-rewards)): its
`skill`, its place, `taken`, `hasChoices`, the `picked` choice, and what the game draws
it by. That is a frame (`frameSize`), a disc that goes under the icon; the `icon`, the
picked choice's own where it has one; and over it the `number` of a picked choice whose
icon is the reward's. The sizes are not in the data: they are measured on screenshots of
the game. A reward is no node, so it is not in `nodes`, and `bounds` and `mainBounds`
do not count it. The list is empty on GGG's own export and on tree-extractor's data
from before the rewards had a place.

> Use `mainBounds`, not `bounds`, to frame the initial view. Ascendancy discs sit
> thousands of world units out from the main tree, so fitting `bounds` would
> leave the main tree a tiny speck in the middle.

## Coordinate spaces and projection

There are two spaces, and the boundary between them is `project`:

- **World space:** the tree's own coordinate system, as it comes out of
  `buildScene`. Stable, view-independent.
- **Screen space:** pixels, after applying a `Viewport`
  (`screen = world * scale + (tx, ty)`).

```ts
const screen = project(scene, viewport, { width, height });
// screen.nodes / .connections / .masteryEffects / .jewelRadii / .questRewards are in
// pixels and culled to the viewport. screen.scale is provided for line widths and LOD.
```

Going the other way:

- `projectPoint(viewport, point)`: world point to pixels.
- `screenToWorld(viewport, sx, sy)`: pixels to a world point.
- `nodeAt(scene, viewport, sx, sy)`: the skill id under a pixel, or `null`
  (the closest node whose footprint contains the point). Masteries and ascendancy
  nodes are excluded from hit-testing.
- `questRewardAt(scene, viewport, sx, sy)`: the skill id of the quest reward under a
  pixel, or `null`.

`project` culls to the viewport and drops nodes whose projected radius is below
a fraction of a pixel (a cheap level-of-detail pass), so it stays fast even fully
zoomed out. It leaves every ascendancy's nodes and edges out too, as they are
placed far off the tree: a renderer draws the active disc from the scene, moved
by `ascendancyOffset` (see [Ascendancy discs](#ascendancy-discs)).

## Framing the view

`allocatedBounds(scene)` returns the world bounds of the
allocated nodes (handy to zoom to a freshly imported build), and
`classBounds(scene, classId)` returns the bounds of one class's sector of the
tree. `nodeBounds(scene, skills, { padding?, ascendancy? })` returns the bounds
of any nodes you pick, e.g. to focus a search hit. Ascendancy nodes count only
when `ascendancy` names their disc, and then at the hub position the renderer
draws them at (`ascendancyOffset`). A quest reward's id counts as well.

## Graphics: the sprite manifest

This package owns no pixels. It produces atlas **keys** (`node.icon`, the centre art
keys, effect pattern keys) and leaves the bitmaps to the renderer. The renderer
supplies a `SpriteManifest` that maps each key to a sub-rect inside an atlas, and
resolves atlas ids to actual images itself:

```ts
interface SpriteManifest {
  frames: Record<string, { atlas: string; x: number; y: number; w: number; h: number }>;
}
```

The extractor writes each atlas as its own frame map
(`frames[key] = { frame: { x, y, w, h } }`). `spriteManifest` merges those maps
into one manifest, keyed by atlas name:

```ts
const manifest = spriteManifest({ skills: skillsJson, frame: frameJson, 'mastery-effect-active': effectsJson, 'quest-rewards': questsJson });
```

Fetching the JSON and decoding the bitmaps stays with you: that part needs a
browser, and every app caches it its own way.

This keeps the engine atlas-agnostic.

## Geometry rules

Everything the engine computes is derived from the data. The rules worth knowing:

- **Positions are read, not computed.** GGG bakes world `x`/`y` into every node;
  `buildScene` reads them. (The convention behind the baked coordinates: angle 0
  points up and increases clockwise, so a node sits at
  `x = group.x + r·sin(angle)`, `y = group.y − r·cos(angle)`.)
- **Sizes follow a fixed per-type table.** Icon, overlay frame, and effect-pattern
  diameters come from `nodeTargetSize`, whose constants and cascade order match
  Path of Building's `GetNodeTargetSize` (the reference renderer). The first
  matching type wins.
- **The 2× rule.** The game draws each sprite at twice its native width, centred
  on the node, so the world diameter is twice the size `nodeTargetSize` gives. `buildScene` folds the
  factor in; the renderer just scales by the viewport.
- **Connections are lines or arcs.** Each edge carries its arc centre when it
  bows; the renderer sweeps the minor arc around that centre, and draws a straight
  line when there is none. The centre comes from GGG's `edges` table (`orbitX`/`orbitY`);
  the renderer sweeps the shorter arc around it (handedness matching Path of
  Building's `BuildConnector`), and curved connectors span different groups too,
  not just same-orbit chords. No geometric guessing from shared group/orbit.
- **The hub rotates per class.** The central gold ring rotates to point at the
  active class. The rotation is derived from the direction of the class's start
  node: `ringRotation = π/2 + atan2(start.y − cy, start.x − cx)`. That same
  direction is where the class sits on the rim.
- **Ascendancies are relocatable blocks.** GGG bakes each ascendancy's nodes at a
  far-flung cluster. The engine exposes the disc's `worldAnchor` so the renderer
  can translate it into the hub (how the game shows it) or leave it where the
  export put it.

## Connections

GGG splits a node's neighbours across `out` and `in`; the adapter merges them
into `TreeNode.connections`, one entry per neighbour. Most edges are straight.
The ones that bow are listed in the export's top-level `edges` table with the
point they bow around (`orbitX`, `orbitY`) and the orbit they follow; the
adapter puts those on the connection as `arcCentre` and `arcOrbit`.

`buildScene` places each edge once, as a `PlacedConnection`:

- `kind: 'line'` from `a` to `b`, or `kind: 'arc'`: the minor arc around
  `arc.cx`/`arc.cy`, its radius taken from the endpoints, from `startAngle` to
  `endAngle`, with `clockwise` saying which way is the short one. No centre is
  guessed: an edge the table gives none is a line. `arc.orbit` is the orbit it
  follows.
- The arc's angles are `atan2(y − cy, x − cx)` in radians: 0 points along +x
  and they grow toward +y, which is down in world and screen space. That is not
  the node convention above (0 up). `clockwise` is true when the short way runs
  toward smaller angles: clockwise with y up, counter-clockwise on screen. It is
  the `anticlockwise` flag of a canvas or Pixi `arc()` call as it stands.
- `active` once both ends are allocated. An active edge carries the
  `weaponSet` its ends share; an edge between two different sets is active in
  neither.
- `ascendancy` on an edge inside a disc, which moves with the disc (see
  [ascendancy discs](#ascendancy-discs)).

Edges to masteries and class starts, to hidden nodes, to nodes the game draws no
line to (`hideConnection`), and across the line
between the main tree and an ascendancy are not placed (see
[What gets filtered out](#what-gets-filtered-out)). How they are drawn is the
renderer's choice: tree-react draws each as a twin rail (see its README).

## The hub and the classes

### Hub layers

The hub is three images stacked at the centre, each drawn at its native size
(the 2× rule is folded into the radii): the class portrait (`ring.artRadius`),
the gold ring of the active class (`ring.activeRadius`), and the static ornate
frame on top (`ring.frameRadius`). Those radii are half the extent of each
sprite, transparent margin included, so no edge on screen sits there. The frame
as it shows is `centre.rim`: its band (`inner`, `outer`) and the six sockets the
class starts sit in (`socketReach`, `socketHalfAngle`), measured on GGG's art
since the data does not carry them. A renderer without the art draws `rim`.
`hubBounds(scene)` frames the hub.

Which images a build shows comes from tree-core's `hubArt(data, classId, ascendancy?)`: the
ascendancy's portrait, or the class's, and both rings, by the names
tree-extractor writes them under in `centre/`. tree-react's `centreSprites`
turns those names into its `centreSprites` prop.

### Class anchors

`centre.classes` has one `ClassAnchor` per playable class. `startAngle` is the
direction from the hub centre to the class's start node, which is where the
class sits on the rim and where its socket is. The gold ring turns onto the
class by `ringRotation = π/2 + startAngle`: the quarter turn lines the ring
art's own orientation up with that direction.

### Ascendancy discs

GGG bakes each ascendancy's nodes at a cluster thousands of units out from the
tree. `AscendancyDef.worldAnchor` is the point of that cluster that lands on the
hub centre when the disc is moved in, which puts its start on the class's
socket axis. The game shows the active ascendancy inside the hub, so
`ascendancyOffset(scene, ascendancy)` gives the shift that moves the disc there
and `ascendancyDiscOwner` says whose disc and nodes it is: a replacing
ascendancy (the Abyssal Lich) plays on the one it replaces (the Lich). A
renderer draws only that disc; the others stay out of the main tree's bounds
(`mainBounds`).

## The Atlas tree

The passive tree of the Atlas is seven trees, of which the game shows one at a time.
`buildAtlasScene` places one, by its id in `TreeData.atlasTrees`:

```ts
import { readFileSync } from 'node:fs';
import { toggleAtlasNode } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { buildAtlasScene } from '@poe2-toolkit/tree-scene';

// tree-extractor's atlas-tree/data.json.
const atlas = normalizeGggTree(JSON.parse(readFileSync('./public/atlas-tree/data.json', 'utf8')), 'Atlas');
const allocation = toggleAtlasNode(atlas, { allocated: [] }, 35469); // Lord of the Pit

const scene = buildAtlasScene(atlas, 'Abyss', { allocation });
console.log(scene.atlas!.counter.max); // 35
```

It is a `Scene` as any other, so `project`, `nodeAt` and the framing take it. What differs:

- **`scene.atlas`** has the `background` (its centre and size) and the `counter` (its centre, its size and the two
  numbers it shows: the points spent, where the game has those earned, which an allocation does not tell). There is no hub to draw: `centre` is empty.
- **Sizes** are the Atlas' own. Frames, roots and the counter are a unit to a pixel of their sprites; the icons
  inside (146, 100 and 54 for a keystone, a notable and a small node) were measured on the game's screen.
- **`option`** of an allocated node with a choice: the `number` of its option, from 1, and the `size` the game draws it at,
  over the icon. `icon` is then the option's.
- **The root** has `atlasRoot`, the tree's id: it is one sprite of its own, always allocated, and `nodeAt` does not hit it.
- **`bounds` and `mainBounds`** are the nodes and the counter. The background reaches past them.

## What gets filtered out

`buildScene` drops a few things that exist in the data but are not part of the
playable, drawn tree, to match what the official tree shows. The nodes tree-core
says are not [`visible`](../poe2-tree-core#a-node-as-a-build-has-it):

- **Class-start nodes:** invisible launch points; their edges would dangle.
- **Hidden special sockets:** the "Sinister Jewel Socket" decorations, which the
  official tree never draws.
- **Conditional nodes:** entries gated by `unlockConstraint` (such as the
  Oracle-only passives). Hidden on the default tree and revealed (with their
  edges) once all their unlock nodes are allocated, matching the game.

And these edges:

- **Mastery edges:** masteries render as a background pattern, not a connectable
  node, so edges to and from them are dropped.
- **Edges the game draws no line for:** those to and from a node with
  `hideConnection` (the Smith of Kitava's notables, the Duelist's weapon
  masteries).
- **Main-tree to ascendancy edges:** the ascendancy is a separate, relocated
  panel, so the link crossing that boundary is not drawn.

These are skipped in the scene; the data still contains them.

## API reference

| Export | Purpose |
| --- | --- |
| `buildScene` | `(data: TreeData, opts?: SceneOptions) => Scene`: the world-space, render-ready scene. |
| `buildAtlasScene` | `(data: TreeData, id: string, opts?: AtlasSceneOptions) => Scene`: the scene of one of the Atlas' trees. |
| `project` | `(scene: Scene, viewport: Viewport, size: Size) => ScreenScene`: project and cull to pixels. |
| `projectPoint` | World point to pixels. |
| `screenToWorld` | Pixels to a world point. |
| `nodeAt` | Skill id under a pixel, or `null`. |
| `questRewardAt` | Skill id of the quest reward under a pixel, or `null`. |
| `nodePosition` | World position of a node by skill id. |
| `computeCentreLayout` | Hub geometry + per-class ring rotation. |
| `placeConnection` | Resolve one edge to a line or an arc. |
| `nodeTargetSize` | Derived icon/overlay/effect sizes. |
| `allocatedBounds` | World bounds of the allocated nodes. |
| `allocatedBoundsWithCentre` | Allocated bounds grown to include the centre hub (for framing a fresh import). |
| `hubBounds` | World bounds of the centre hub, its ring art included. |
| `classBounds` | World bounds of a class's tree sector. |
| `nodeBounds` | World bounds of any picked nodes, with optional padding (for focusing a search hit). |
| `ascendancyDiscOwner` | The ascendancy whose nodes the active disc shows. |
| `ascendancyOffset` | World shift that moves the active ascendancy disc into the hub. |
| `spriteManifest` | A `SpriteManifest` from the extractor's atlas frame maps. |

All types are exported as well (`Scene`, `PlacedNode`, `PlacedConnection`,
`Viewport`, `ScreenScene`, `SpriteManifest`, `NodeSize`, and the rest). What a
scene speaks in of tree-core is handed on, so a view takes this package alone:
`WEAPON_SETS` and the types `WeaponSet`, `NodeKind`, `JewelInfo`, `JewelRadiusArt`, `HubArt`,
`Point`, `Size` and `WorldRect`.

## License and credits

MIT.

Path of Exile 2 and its passive-tree data are © Grinding Gear Games. This project
is not affiliated with or endorsed by Grinding Gear Games.

The derived node sizes and the central-hub rendering rules follow the conventions
established by [Path of Building Community](https://github.com/PathOfBuildingCommunity),
the reference open-source Path of Exile tool.
