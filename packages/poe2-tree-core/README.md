# @poe2-toolkit/tree-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tree-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/tree-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/)**: the Tree sheet shows what this package produces, with the code that gets it.

Headless, framework-agnostic geometry engine for the **Path of Exile 2 passive
tree**. Feed it the official tree data and a build's allocation; get back a fully
positioned, correctly sized `Scene` that any renderer can draw.

Pure TypeScript, zero runtime dependencies, no DOM, no canvas, no framework.

**Code only.** This package contains no game data or art. You supply the tree
data and graphics.

> **Live demo:** this engine drives the passive tree at
> [poe2.rajtik.com/tree](https://poe2.rajtik.com/tree) (rendered via
> [`@poe2-toolkit/tree-react`](../poe2-tree-react)).

```ts
import { buildScene, project } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg'; // data adapter, opt-in

const data = normalizeGggTree(rawDataJson, '1_0');
const scene = buildScene(data, { allocation });
const screen = project(scene, viewport, { width: 1280, height: 720 });
// `screen` is pixel-space: walk the arrays and blit. No math left for the view.
```

The engine entry point is **source-agnostic**: it works against the `TreeData`
contract and never imports anything GGG-specific. Turning a particular export
into `TreeData` is a separate, swappable adapter; the one for GGG's official
`data.json` lives in the `@poe2-toolkit/tree-core/ggg` subpath.

Field-level docs live on the exported types themselves (shown on hover, shipped
in the `.d.ts`), so the sections below document only the high-level contract -
the main input, the main output, and the key concepts - not every field of the
~40 exported types.

## Contents

- [Why](#why)
- [Install](#install)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [The data model (`TreeData`)](#the-data-model-treedata)
- [The output (`Scene`)](#the-output-scene)
- [Coordinate spaces and projection](#coordinate-spaces-and-projection)
- [Build allocation](#build-allocation)
- [Interactive editing](#interactive-editing)
- [Graphics: the sprite manifest](#graphics-the-sprite-manifest)
- [Geometry rules](#geometry-rules)
- [Connections](#connections)
- [Node kinds](#node-kinds)
- [The hub and the classes](#the-hub-and-the-classes)
- [What gets filtered out](#what-gets-filtered-out)
- [API reference](#api-reference)
- [Design principles](#design-principles)
- [License and credits](#license-and-credits)

## Why

Existing PoE2 tree renderers ship as whole applications, not reusable libraries,
and they tend to hard-code node sizes and positions as magic constants. The goal
here is the opposite: **from the input data alone, the engine knows exactly where
everything is and how big it is.** Sizes, connections, and the central hub
geometry are derived from the source data, never hand-tuned. "Looks like the
game" becomes a property of the data, not of each author's guesswork.

The package is deliberately split into two halves so the geometry can be reused
anywhere:

- **`@poe2-toolkit/tree-core`** (this package) does all the math and owns no pixels.
- A thin view adapter (e.g. `@poe2-toolkit/tree-react`) draws what core computed and owns
  no math. The same `Scene` contract is open to Vue, Svelte, or any other view.

## Install

```sh
npm install @poe2-toolkit/tree-core
```

ESM only. Node 22+. Ships its own `.d.ts`.

## How it works

The engine is a small pipeline. Each stage has one job and a plain data contract
between it and the next:

```
your data --[adapter]--> TreeData --[buildScene]--> Scene --[project]--> ScreenScene
                         (source)                    (world)             (pixels)
```

1. **Adapter:** turn a source export into the clean
   [`TreeData`](#the-data-model-treedata) contract. The engine ships one adapter,
   `normalizeGggTree(raw, version)` from `@poe2-toolkit/tree-core/ggg`, for GGG's official
   `data.json`. It is the only code that knows GGG's field names and quirks, and
   it is tolerant by design: optional fields come and go across patches, and
   missing data never throws. To support another source, write another adapter
   that returns `TreeData`, and nothing downstream changes.

2. **`buildScene(data, { allocation })`** assembles a render-ready
   [`Scene`](#the-output-scene): every node positioned and sized in world space,
   every edge resolved to a line or an arc, every effect pattern placed, the
   central hub laid out, and each node marked allocated or not for the given
   build. Nothing geometric is left for the renderer.

3. **`project(scene, viewport, size)`** maps the world-space `Scene` to a
   `ScreenScene` of pixel coordinates, culled to the viewport. The renderer walks
   the resulting arrays and blits, with no `* scale` or `+ offset` of its own.

`nodeAt`, `toggleAllocation`, `allocatedBounds`, and friends sit alongside the
pipeline to cover what an interactive UI needs (hit-testing, click-to-allocate,
view framing).

## Quick start

```ts
import { buildScene, project, nodeAt, toggleAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

// 1. Normalize the official export once (cache the result per tree version).
//    The second argument is your own label for the tree, kept on `data.version`:
//    the patch number, or Path of Building's tag for it (`1_0` for the 1.0 tree).
const data = normalizeGggTree(rawDataJson, '1_0');

// 2. Build a scene for the current allocation. Omit `allocation` for an
//    unallocated tree.
const allocation = { classId: 1, ascendId: 'Lich', allocated: [/* skill ids */] };
const scene = buildScene(data, { allocation });

// 3. Project to the viewport, then draw `screen.nodes` / `.connections` /
//    `.masteryEffects` however you like.
const viewport = { tx: 640, ty: 360, scale: 0.1 };
const screen = project(scene, viewport, { width: 1280, height: 720 });

// 4. Hit-test a click and toggle that node in a manual build.
const hit = nodeAt(scene, viewport, mouseX, mouseY);
if (hit !== null) {
  const next = toggleAllocation(data, data.classes[1].startNode, new Set(allocation.allocated), hit);
  // re-run buildScene with the new `next` array.
}
```

## The data model (`TreeData`)

`TreeData` is the normalized source shape. Everything downstream reads from it;
nothing downstream knows about GGG's raw field names.

```ts
interface TreeData {
  version: string;                 // the caller's label for the tree, e.g. "1_0"
  constants: { centreInnerRadius: number };
  groups: Record<number, Group>;   // orbit clusters, keyed by group id
  nodes: Record<number, TreeNode>; // every node, keyed by skill id
  classes: ClassDef[];             // central art + ascendancy metadata per class
  jewelSlots: number[];            // skill ids that are jewel sockets
  bounds: WorldRect;               // world extent of the whole tree
  points?: PointBudget;            // passive points at the level cap: { basic, weaponSet }, when the source carries it
}
```

A `TreeNode` carries baked world coordinates plus the flags and metadata the
engine needs:

```ts
interface TreeNode {
  skill: number;
  group: number;                   // direct index into `groups`
  orbit: number;
  orbitIndex: number;
  x: number; y: number;            // world position, baked by GGG's export
  connections: NodeConnection[];   // neighbours (in + out, merged)
  name: string;                    // as the player reads it: "Jewel Socket"
  nameMarkup?: string;             // with keyword links: "[Jewel] Socket"
  icon: string;                    // atlas key into the sprite manifest
  stats: string[];                 // as the player reads them: "20% increased Spell Damage"
  statsMarkup?: string[];          // the same lines with keyword links: "20% increased [Spell] Damage"

  // kind flags (optional; absence = plain small node)
  isNotable?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  isMastery?: boolean;
  isAscendancyStart?: boolean;
  isAttribute?: boolean;
  noRadius?: boolean;              // hidden special socket (Sinister sockets)
  isMultipleChoice?: boolean;      // parent of a pick-one set: at most one linked option is allocated
  isMultipleChoiceOption?: boolean; // one pick of such a set; costs no ascendancy point
  isMultipleChoiceVariant?: boolean; // one node whose effect is picked among its `options` (Infernal Covenant)
  isFreeAllocate?: boolean;        // costs no passive point
  containJewelSocket?: boolean;    // holds a jewel socket, so it is always basic (shared by every weapon set)
  hideConnection?: boolean;        // the game draws no line to it (Smith of Kitava notables, Duelist weapon masteries); the scene has none
  applyToArmour?: boolean;         // deprecated: the same nodes as hideConnection under a wrong name

  // metadata
  activeEffectImage?: string;      // background pattern key (notables + masteries)
  ascendancyName?: string;         // e.g. "Deadeye"
  flavourText?: string;            // keystone lore
  options?: NodeOption[];          // attribute nodes: Str / Dex / Int choices
  conditional?: boolean;           // hidden unless unlocked (e.g. by ascendancy)
  unlockAscendancy?: string;
  unlockNodes?: number[];          // ids that must all be allocated to reveal it
  classesStart?: string[];         // class-start node: which classes start here
  recipe?: string[];               // crafting/recipe hint lines, when present
}
```

The source of all this is GGG's official skill-tree export. Two things matter for
understanding the shape:

- **Names and stats come twice when they carry keyword links.** GGG writes a
  name or a stat line with links to the game's keyword popups (`[Jewel] Socket`,
  `[Spell] Damage`, `[Hit|Hits]`, `<underline>{Into The Shadows}`). `name` and
  `stats` hold the text the player reads. `nameMarkup` and `statsMarkup` keep
  them as written, for a tooltip that underlines the word and opens its popup
  (`@poe2-toolkit/tooltip-core`); each is there only when it has a link, and an
  option's stats likewise. `shownNode` hands on the name and lines of whatever
  it shows, an override's or a pick's, and its anointment `recipe` (a pick has
  none).

- **Positions are baked.** GGG ships each node's world `x`/`y` directly and omits
  the orbit-radius constants needed to recompute them, so the engine reads the
  coordinates as-is. `orbit`/`orbitIndex` are kept for reference but positions do
  not depend on them.
- **Sizes are derived.** GGG ships no per-node sizes, so the engine derives them
  from a fixed size per node type (see [Geometry rules](#geometry-rules)).

## The output (`Scene`)

`buildScene` returns a `Scene`: everything positioned and sized in world space,
ready to project and draw.

```ts
interface Scene {
  nodes: PlacedNode[];             // positioned + sized + allocation state
  connections: PlacedConnection[]; // each resolved to a line or an arc
  masteryEffects: PlacedEffect[];  // background patterns (notables + masteries)
  centre: CentreLayout;            // hub geometry, visible frame (rim) + per-class ring rotation
  bounds: WorldRect;               // whole tree, including far ascendancy discs
  mainBounds: WorldRect;           // main tree only (use this to fit the view)
}
```

Each `PlacedNode` carries its world centre, icon and frame diameters, a hit-test
radius, its `kind` (`normal`, `notable`, `keystone`, `mastery`, `jewel`,
`attribute`, `classStart`, `ascendancyStart`, `ascendancyNormal`,
`ascendancyNotable`), whether it is allocated, its owning ascendancy if any, and
any jewel socketed into it.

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
// screen.nodes / .connections / .masteryEffects are in pixels and culled
// to the viewport. screen.scale is provided for line widths and LOD.
```

Going the other way:

- `projectPoint(viewport, point)`: world point to pixels.
- `screenToWorld(viewport, sx, sy)`: pixels to a world point.
- `nodeAt(scene, viewport, sx, sy)`: the skill id under a pixel, or `null`
  (the closest node whose footprint contains the point). Masteries and ascendancy
  nodes are excluded from hit-testing.

`project` culls to the viewport and drops nodes whose projected radius is below
a fraction of a pixel (a cheap level-of-detail pass), so it stays fast even fully
zoomed out.

## Build allocation

A character's tree state is the only build input the engine needs. Whatever
produces it (a Path of Building export decoder, the GGG OAuth API, a manual
editor) is none of the engine's concern. Gems and items do not affect the tree
and are deliberately absent.

```ts
interface BuildAllocation {
  classId?: number;                // matches ClassDef.id; only the editable planner needs it (to find the class start node for pathing)
  ascendId?: string;               // matches AscendancyDef.id, e.g. "Lich"
  allocated: number[];             // allocated skill ids (basic + every weapon set)
  weaponSets?: Record<number, 1 | 2 | 3>; // node id -> weapon set; absent = basic/shared
  attributeChoices?: Record<number, 'str' | 'dex' | 'int'>;
  variantChoices?: Record<number, number>; // variant node id -> skill id of the picked effect
  jewels?: Record<number, JewelInfo>; // display-only, keyed by socket node id
  treeVersion?: string;
}
```

`variantChoices` holds the picks of 1.0's variant nodes (`isMultipleChoiceVariant`:
Infernal Covenant, Lessons in War, ...), whose `options` list the
picks in game order. As in PoB, an allocated variant node without an entry takes
its first option; `chosenVariantOption` / `allocatedVariantOption` resolve which
one shows, and `buildScene` draws its icon. Some nodes unlock on a pick rather
than on a node (Lessons in War's conduits open on Redblade, Mutewind or
Brinerot): the engine counts each allocated variant node's pick as allocated
for unlock constraints (`withVariantPicks`), and picking another one, or
removing the variant node, drops what the old pick unlocked. The simple
`toggleAllocation` and `removalSet` take the picks as an optional last
argument.

Pathfinder's Path Seeker was such a node until 1.0.0.5. Since then its two
paths are nodes of their own (`isMultipleChoiceOption`, linked to Path Seeker
and into the main tree beside the Warrior's and the Sorceress's start), and a
build allocates the path it takes like any ascendancy node. A build saved
before holds the path as a pick, `variantChoices: { 16433: 57253 }`;
`migrateVariantChoices` reads it as the path allocated, so the main-tree nodes
the path roots stay connected and its 4 points count:

```ts
import { readFileSync } from 'node:fs';
import { migrateVariantChoices, pruneAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

// tree-extractor's data.json of patch 1.0.0.5 or later.
const data = normalizeGggTree(JSON.parse(readFileSync('./public/data.json', 'utf8')), '1_0');

// A Pathfinder build saved on 1.0.0.4: Path Seeker (16433) with the Warrior's path (57253) picked,
// and Melee Damage (3936) beside the Warrior's start.
const saved = { allocated: [12183, 16433, 3936], weaponSets: {}, variantChoices: { 16433: 57253 } };

const build = migrateVariantChoices(data, saved);
console.log(build); // { allocated: [12183, 16433, 3936, 57253], weaponSets: {}, variantChoices: {} }

// The Ranger's start is 50459. Melee Damage stays: the path roots it at the Warrior's start.
console.log(pruneAllocation(data, 50459, build).allocated.includes(3936)); // true
```

The pick goes either way; the path is allocated only when Path Seeker is and
no other path of it is. A build that allocated Path Seeker without a pick took
the first path then, the Sorceress's, and gets it the same way. Picks of nodes that are still variants stay, and a
build that needs nothing comes back as the same object, so it is safe to run on
every build a planner loads.

`attributeChoices` lets a generic `+attribute` node render its chosen Str/Dex/Int
icon and stat instead of the generic "any". `jewels` is display-only metadata
keyed by socket node id; the engine never applies a jewel's radius to nearby
nodes (PoE2 jewels grant global stats). Each entry is a `JewelInfo` - `name`,
`rarity`, `baseType`, `mods` and an optional `icon` - enough to render a socket
tooltip; see the type for field detail.

`weaponSets` carries PoE2's weapon sets: a node tagged `1`, `2` or `3` is active
only when that set is equipped, while an untagged (basic) node is active in all
of them. Keystones, jewel sockets and ascendancy nodes are always basic.
`buildScene` stamps each placed node and active rail with its `weaponSet` so a
renderer can tint the sets apart from the shared tree.

Set III exists only while a node granting an additional weapon set is allocated
(Master at Arms' "Manifold Master" in 1.0). `weaponSetCount(data, allocated, variantChoices?)`
says whether it does (2 or 3), as PoB's `GetWeaponSetCount`. The engine never
prunes set III nodes when the count drops, PoB doesn't either, so offering the
set III paint mode is up to the caller. `weaponSetPointBonus(data, allocated, variantChoices?)`
sums the "N Passive Skill Points become Weapon Set Skill Points" lines of the
allocated nodes: as in PoB, each set may hold `data.points.weaponSet` plus that
many nodes. `WEAPON_SETS` lists the sets in order.

For the main budget, `pointUsage(data, allocation)` counts the allocation as
PoB's `CountAllocNodes` does: main-tree nodes without the class start and free
nodes, ascendancy nodes without the ascendancy start and multiple-choice
options, and the nodes of each weapon set. A node allocated in several weapon
sets is paid once, so only the most used set costs basic points: `basic` is
`main` less every set's count but the largest, the number PoB shows. With
`ascendId` in the allocation, `ascendancy` counts only that ascendancy's nodes
(the Abyssal Lich counts the Lich's).

One deliberate difference from PoB: a set counts only nodes that cost a point.
PoB also counts free nodes that carry a set, such as Master at Arms' Weapon
Mastery nodes, so on such a build its set counts run one higher and its basic
points lower than the game shows. tree-core matches the game (and poe.ninja).

`passivePointBonus(data, allocated, variantChoices?)` sums the "Grants N Passive
Skill Points" lines of the allocated nodes (Pathfinder's paths, an ascendancy's
"Passive Points"), PoB's `ExtraPoints`. So the checks are:

```ts
const usage = pointUsage(data, allocation);

usage.basic <= data.points.basic + passivePointBonus(data, allocation.allocated, allocation.variantChoices);
usage.weaponSets[1] <= data.points.weaponSet + weaponSetPointBonus(data, allocation.allocated, allocation.variantChoices);
usage.ascendancy <= ASCENDANCY_POINT_LIMIT; // 8, not in the game data
```

`data.points` is the budget at the level cap. The GGG adapter fills it from
`maxBasicPoints` and `maxWeaponSetPoints`, which tree-extractor writes into its
export; GGG's own `data.json` has neither, so there it stays `undefined`.

## Interactive editing

For a build editor, the allocation helpers turn clicks into a new allocated set.
They are pure graph functions, free of any rendering concern.

```ts
import { buildTreeGraph, toggleAllocation } from '@poe2-toolkit/tree-core';

// Build the walkable adjacency graph once and reuse it across clicks. Pass the
// active class's start node so paths stay within that class and can't route
// through another class's start. The toggles open and close conditional nodes
// themselves, so the graph never needs rebuilding as the allocation changes.
const graph = buildTreeGraph(data, classStartNode);

// Click a node: allocate the shortest path to it, or, if it is already
// allocated, remove it and everything that depended on it.
const next = toggleAllocation(data, classStartNode, new Set(allocated), clickedSkill, graph);
```

The model follows Path of Building's `PassiveSpec`, rule for rule, and
`test/pob-parity.test.ts` checks it against PoB's own specs on the real tree:

- **Connected:** a basic node reaches the class start through basic nodes alone,
  a weapon-set node through basic nodes and its own set. An ascendancy node
  reaches its ascendancy's start. An allocated ascendancy node that opens
  another class's start ("Can Allocate Passive Skills from the Warrior's
  starting point", a Pathfinder path) makes that start a root for the main
  tree too, as PoB's `AlternateClassStart`; so does one that links into the
  main tree (the paths of 0.5 and of 1.0.0.5 on). Taking another path prunes
  what the old one rooted, as does picking another variant with
  `chooseVariant`. Free nodes
  (`isFreeAllocate`) always count as connected.
- **Pruned:** after every change, every allocated node that is not connected
  goes, as PoB does. A stale import is cleaned on the first click, even one that
  adds nothing.
- **Allocate:** clicking an unallocated node allocates the shortest path to it
  from the allocation. For a hover preview, `allocationOutcome` returns exactly
  what a click does: the nodes it adds, the ones it drops (a sibling choice and
  what hung off it) and the weapon-set nodes it turns basic. `allocationPath` is
  just the added nodes; `pathToNode` is the underlying breadth-first search.
- **Remove:** clicking an allocated node removes it, the conditional nodes it
  helps unlock, and then whatever is left unconnected.
  `removalSet(graph, start, allocated, target, data)` returns exactly that, for
  a preview.
- **Conditional nodes:** a node gated by `unlockConstraint` (`isUnlocked`) opens
  once all its unlock nodes are allocated, on the main tree (the Oracle's "The
  Unseen Path") and in an ascendancy (the Spirit Walker's "Sacred Unity") alike.
- **Multiple choice:** allocating an option drops its allocated siblings.

For **weapon sets**, `toggleAllocationInMode` is the mode-aware counterpart: it
takes a `{ allocated, weaponSets }` state and a paint mode (`0` basic, `1`-`3`
for the sets) and returns the next state. A set path roots at the basic tree or
its own set and never crosses another set. A basic path may root on a set's
branch, which is then promoted to basic back to the basic tree. Keystones,
jewel sockets and ascendancy nodes are always basic, so a set path never steps
on an unallocated keystone or socket nor ends on one: it detours around them,
and a set click on one allocates nothing, as PoB does since its #2624.
`weaponSetRemovalSet` is the set-aware `removalSet`.

Ascendancy points are a separate pool.
`toggleAscendancyAllocation(data, ascendancy, current, target, mainStart)` edits
the nodes of one ascendancy's panel (`buildAscendancyGraph`,
`ascendancyStartNode`). It takes and returns the whole `{ allocated, weaponSets }`
state, since removing an ascendancy node can take main-tree nodes with it: the
conditional nodes it unlocked and what a Pathfinder path connected.
`ascendancyOutcome` previews such a click, an allocation or a removal alike,
main-tree nodes it takes with it included.
`clearAscendancyAllocation(data, current, ascendancy, mainStart)` drops one
ascendancy when switching to another.

Point counting is the caller's, as in PoB: multiple-choice options and free
nodes cost no ascendancy point.

Two cases deliberately differ from PoB. On an ascendancy switch PoB keeps a
conditional node the old ascendancy unlocked, hidden yet allocated; this drops
it. And PoB prunes in one pass, so a node past a pruned socket can survive until
the next change; here pruning runs until nothing is left unconnected.

An ascendancy can replace another and play on its disc instead of nodes of its
own (the Abyssal Lich uses the Lich's): its `AscendancyDef` carries `replaces`
and the `overridePairs` it shows over the shared nodes. Nodes stay tagged with the
ascendancy that owns them, so compare a node's `ascendancyName` against
`ascendancyNodeOwner(data, ascendancy)`, never the ascendancy id itself. The
allocation helpers already do; `buildScene` and `classOverrideNode` apply the
active ascendancy's overrides when it is passed in. Its overrides win over the
class's on the same node, and only an ascendancy of the active class counts.

To show a node the way a build shows it (tooltip, list, search), use
`shownNode(data, skill, allocation)`. It applies the class or ascendancy
override, then the Str/Dex/Int pick of an attribute node or the pick of an
allocated variant node. Geometry and kind flags stay the base node's.
`overrideTargetIds(data)` lists the nodes that only ever appear as an override
of another node; they are never drawn themselves.

`searchNodes(data, matches, allocation)` returns the nodes whose shown name or
stat line passes `matches`. You compile the query into that predicate yourself
(substring, regex, minimum length), core applies the tree's rules: a node
matches on what it shows, override targets and nodes the scene doesn't draw
never match, and of the ascendancy nodes only the active disc's do. The result
feeds `TreeView`'s `highlight` as it is:

```ts
const needle = query.toLowerCase();
const hits = searchNodes(data, (text) => text.toLowerCase().includes(needle), allocation);
```

`equipmentOptions(data, allocation)` says what the allocated passives let the
character equip, read from their stats by id (`TreeNode.statIds`, which
tree-extractor gives; GGG's export has none): `weaponSets` 3 with a third
weapon set (`enable_third_weapon_set`, the Druid's Manifold Master),
`thirdRing` (`enable_ring_slot_3`, the Ritualist's Unfurled Finger) and
`offHandRules`, the passives that let an off hand beside a two-handed weapon
(`EQUIPMENT_RULES`: Giant's Blood, Lord of the Wilds, Instruments of Power,
Arcane Archery). A node counts as the build shows it, a variant node by its
pick. It is the shape of paperdoll-core's `SceneOptions`:

```ts
import { buildScene } from '@poe2-toolkit/paperdoll-core';

const scene = buildScene(dollData, equipment, 1, equipmentOptions(data, allocation));
```

For framing the view, `allocatedBounds(scene)` returns the world bounds of the
allocated nodes (handy to zoom to a freshly imported build), and
`classBounds(scene, classId)` returns the bounds of one class's sector of the
tree. `nodeBounds(scene, skills, { padding?, ascendancy? })` returns the bounds
of any nodes you pick, e.g. to focus a search hit. Ascendancy nodes count only
when `ascendancy` names their disc, and then at the hub position the renderer
draws them at (`ascendancyOffset`).

## Graphics: the sprite manifest

Core owns no pixels. It produces atlas **keys** (`node.icon`, the centre art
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
const manifest = spriteManifest({ skills: skillsJson, frame: frameJson, 'mastery-effect-active': effectsJson });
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
  on the node, so the world diameter is `2 × targetWidth`. `buildScene` folds the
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

Edges to masteries and class starts, to hidden nodes, and across the line
between the main tree and an ascendancy are not placed (see
[What gets filtered out](#what-gets-filtered-out)). How they are drawn is the
renderer's choice: tree-react draws each as a twin rail (see its README).

## Node kinds

`classifyNode` gives each node one `kind`, the first that matches in this order;
the kind picks its frame, its size in the `nodeTargetSize` table and how the
renderer draws it.

| Kind | What it is | Drawn as |
| --- | --- | --- |
| `ascendancyStart` | Root of an ascendancy disc, where the disc's paths begin. | A small diamond; it never costs a point. |
| `ascendancyNormal`, `ascendancyNotable` | The nodes of an ascendancy disc (`ascendancyName` set). | Their own frames, on the disc wherever it is drawn (see [ascendancy discs](#ascendancy-discs)). |
| `jewel` | A jewel socket. | A socket frame; a socketed jewel comes from `allocation.jewels` and is display only. |
| `notable` | A notable passive. | A larger frame, often with a background pattern (`masteryEffects`). |
| `mastery` | A mastery: the art behind a cluster of nodes. | No node: only its background pattern, lit (`active`) once any node linked to it is allocated. Its edges are dropped. |
| `keystone` | A keystone. | The largest frame. |
| `classStart` | A class's launch point on the hub rim. | Nothing: `buildScene` filters it out (see below). |
| `attribute` | A generic +attribute node. | Its pick from `allocation.attributeChoices` (Str, Dex or Int), the generic "any" without one. |
| `normal` | Any other passive. | The small frame. |

A node's position is baked into the data; its size comes from the kind (see
[Geometry rules](#geometry-rules)). What a build shows on a node (a class's
override, an attribute pick, a variant's option) comes from `shownNode`.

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

Which images a build shows comes from `hubArt(data, classId, ascendancy?)`: the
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

### Class catalog

`classCatalog(data)` lists the playable classes with their released
ascendancies: display id (the build key, as Path of Building writes it), name,
GGG internal id, what an ascendancy replaces, and the portrait names.
`isPlayableClass` drops the PoE1 placeholder classes GGG still ships.
tree-extractor writes the same list as `classes.json`, a few KB, so a picker, a
label or a server in another language reads it without the tree.

## What gets filtered out

`buildScene` drops a few things that exist in the data but are not part of the
playable, drawn tree, to match what the official tree shows:

- **Class-start nodes:** invisible launch points; their edges would dangle.
- **Hidden special sockets:** the "Sinister Jewel Socket" decorations, which the
  official tree never draws.
- **Conditional nodes:** entries gated by `unlockConstraint` (such as the
  Oracle-only passives). Hidden on the default tree and revealed (with their
  edges) once all their unlock nodes are allocated, matching the game.
- **Mastery edges:** masteries render as a background pattern, not a connectable
  node, so edges to and from them are dropped.
- **Main-tree to ascendancy edges:** the ascendancy is a separate, relocated
  panel, so the link crossing that boundary is not drawn.

These are skipped in the scene; the data still contains them.

## API reference

**Pipeline** (from `@poe2-toolkit/tree-core`)

| Export | Signature | Purpose |
| --- | --- | --- |
| `buildScene` | `(data: TreeData, opts?: SceneOptions) => Scene` | World-space, render-ready scene. |
| `project` | `(scene: Scene, viewport: Viewport, size: Size) => ScreenScene` | Project + cull to pixels. |

**Source adapter** (from `@poe2-toolkit/tree-core/ggg`)

| Export | Signature | Purpose |
| --- | --- | --- |
| `normalizeGggTree` | `(raw: GggTreeJson, version: string) => TreeData` | Normalize GGG's official export into `TreeData`. |

**Projection and hit-testing**

| Export | Purpose |
| --- | --- |
| `projectPoint` | World point to pixels. |
| `screenToWorld` | Pixels to a world point. |
| `nodeAt` | Skill id under a pixel, or `null`. |
| `nodePosition` | World position of a node by skill id. |

**Layout helpers**

| Export | Purpose |
| --- | --- |
| `computeCentreLayout` | Hub geometry + per-class ring rotation. |
| `placeConnection` | Resolve one edge to a line or an arc. |
| `classifyNode` | Node's render `kind`. |
| `nodeTargetSize` | Derived icon/overlay/effect sizes. |
| `chosenAttributeOption` | The Str/Dex/Int option a build picked for a node. |
| `classOverrideNode` | The node shown at a position: the name/stats/icon override of the active class, or of the active ascendancy (optional `ascendId`). |
| `shownNode` | The node a build shows: the class or ascendancy override, then an attribute or variant pick. |
| `overrideTargetIds` | Nodes that only appear as another node's override, never drawn themselves. |
| `searchNodes` | Nodes whose shown name or stat text passes a predicate, under the tree's rules for what is on screen. |
| `equipmentOptions` | What the allocated passives let the character equip: the third weapon set, the third ring, an off hand beside a two-handed weapon (`EQUIPMENT_RULES`). |
| `allocatedBounds` | World bounds of the allocated nodes. |
| `allocatedBoundsWithCentre` | Allocated bounds grown to include the centre hub (for framing a fresh import). |
| `hubBounds` | World bounds of the centre hub, its ring art included. |
| `classBounds` | World bounds of a class's tree sector. |
| `nodeBounds` | World bounds of any picked nodes, with optional padding (for focusing a search hit). |
| `ascendancyDiscOwner` | The ascendancy whose nodes the active disc shows. |
| `ascendancyOffset` | World shift that moves the active ascendancy disc into the hub. |
| `spriteManifest` | A `SpriteManifest` from the extractor's atlas frame maps. |
| `classCatalog` | The playable classes with their ascendancies (display id, name, internal id, what an ascendancy replaces) and portrait names: what a picker, a label or a gallery needs. tree-extractor writes the same as `classes.json`. `isPlayableClass` is the rule that drops PoE1 placeholder classes. |
| `hubArt` | Names of the hub images a build shows in the extractor's `centre/`: its ascendancy's portrait (else its class's) and both rings. `classPortraitArt`, `ascendancyPortraitArt` and `HUB_RING_ART` are the naming rule the extractor writes by. |

**Interactive editing**

| Export | Purpose |
| --- | --- |
| `buildTreeGraph` | Walkable adjacency graph of the main tree (plus the conditional nodes an allocation unlocks). |
| `isUnlocked` | Whether a conditional node's unlock nodes are all allocated. |
| `toggleAllocation` | Allocate the path to a node, or remove the node and its dependents. |
| `toggleAllocationInMode` | Weapon-set-aware `toggleAllocation` (basic / set I-III paint mode). |
| `allocationOutcome` | Everything an allocation click changes (added, dropped and promoted nodes), for a hover preview. |
| `allocationPath` | The nodes an allocation click adds. |
| `ascendancyOutcome` | Everything a click on an ascendancy node changes, main-tree nodes included, for a hover preview. |
| `pathToNode` | Shortest path (BFS) between a node set and a target (with an optional blocked set). |
| `reachable` | Nodes still connected to a set of roots. |
| `removalSet` | Exactly which nodes a removal click drops. |
| `weaponSetRemovalSet` | Set-aware `removalSet`, respecting each set's connectivity. |
| `weaponSetCount` | How many weapon sets an allocation gives (3 with a node granting an additional set). |
| `weaponSetPointBonus` | Passive points the allocated nodes turn into weapon-set points. |
| `WEAPON_SETS` | Every weapon set, in order. |
| `buildAscendancyGraph` | Adjacency graph of one ascendancy. |
| `ascendancyStartNode` | An ascendancy's pathing root. |
| `ascendancyNodeOwner` | The ascendancy whose nodes an ascendancy plays on (the one it replaces, or itself). |
| `findAscendancy` | An ascendancy's `AscendancyDef` by id, from whichever class has it. |
| `toggleAscendancyAllocation` | Edit within one ascendancy's subgraph. |
| `clearAscendancyAllocation` | Drop one ascendancy's allocated nodes (on ascendancy switch). |
| `freshAllocation` | A blank allocation for a class (on class switch). |
| `pruneAllocation` | An allocation cut down to what stays connected under PoB's rules, a picked Pathfinder path's start included (checking a build outside the editor). |
| `pointUsage` | Points an allocation spends, counted as PoB does: main tree, basic points, ascendancy, each weapon set. |
| `ASCENDANCY_POINT_LIMIT` | The ascendancy point cap (8). |
| `passivePointBonus` | Extra passive points the allocated nodes grant ("Grants N Passive Skill Points"). |
| `effectiveStatLines` | The allocated nodes' stat lines, each variant node's from its pick, one line each. |
| `chooseVariant` | Pick a variant node's effect, pruning what the old pick rooted (a Pathfinder path's nodes). |
| `chosenVariantOption` | The option a variant node shows, given the picks and whether it is allocated. |
| `allocatedVariantOption` | `chosenVariantOption` for a node of a `BuildAllocation`. |
| `alternateClassStarts` | Class starts the allocated nodes open to pathing ("Can Allocate Passive Skills from the Warrior's starting point"). |
| `effectivePick` | The skill id an allocated variant node counts as: its pick, else its first option. |
| `effectiveStats` | An allocated node's stat lines, a variant node's from its pick. |
| `withVariantPicks` | The allocated ids plus each variant node's pick, as unlock constraints read them. |

All types are exported from the main entry as well (`TreeData`, `TreeNode`,
`Scene`, `PlacedNode`, `BuildAllocation`, `WeaponSet`, `AllocMode`,
`WeaponSetAllocation`, `Viewport`, `ScreenScene`, `SpriteManifest`, `TreeGraph`,
`NodeSize`, and the rest). The GGG raw shape `GggTreeJson` is exported from the
`@poe2-toolkit/tree-core/ggg` subpath.

## Design principles

- **Data in, scene out.** Fidelity is a property of the data. No magic-constant
  positioning or sizing leaks into application code.
- **Pure and headless.** Zero runtime dependencies. No DOM, no canvas, no
  framework. Every function is a deterministic transform over plain data.
- **Source-agnostic core.** The engine entry point knows only the `TreeData`
  contract; data-source adapters live in their own subpaths (`@poe2-toolkit/tree-core/ggg`
  today). Swapping or adding a source touches nothing downstream.
- **One boundary, many producers.** The engine takes an allocation and nothing
  more. Import/export formats, OAuth, and manual editors all just produce that
  allocation.
- **Tolerant normalization.** An adapter is the only code that knows a raw export
  shape, and it never throws on missing or shifting fields.

## License and credits

MIT.

Path of Exile 2 and its passive-tree data are © Grinding Gear Games. This project
is not affiliated with or endorsed by Grinding Gear Games.

The derived node sizes and the central-hub rendering rules follow the conventions
established by [Path of Building Community](https://github.com/PathOfBuildingCommunity),
the reference open-source Path of Exile tool.
