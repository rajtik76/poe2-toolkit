# @poe2-toolkit/tree-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tree-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/tree-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/)**: the Tree sheet shows what this package produces, with the code that gets it.

The **Path of Exile 2 passive tree** as data and rules: the tree's nodes, classes
and ascendancies, a build's allocation on it, what each node shows to that
build, and what a click allocates or removes, by the game's rules.

Pure TypeScript, zero runtime dependencies, no DOM, no framework, no geometry.
Where a node is drawn and how big is
[`@poe2-toolkit/tree-scene`](../poe2-tree-scene)'s, and drawing it
[`@poe2-toolkit/tree-react`](../poe2-tree-react)'s.

**Code only.** This package contains no game data or art. You supply the tree
data, e.g. from [`@poe2-toolkit/tree-extractor`](../poe2-tree-extractor).

Field-level docs live on the exported types themselves (shown on hover, shipped
in the `.d.ts`), so the sections below document only the high-level contract,
not every field.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [The data model (`TreeData`)](#the-data-model-treedata)
- [Build allocation](#build-allocation)
- [Attribute nodes](#attribute-nodes)
- [A node as a build has it](#a-node-as-a-build-has-it)
- [Quest rewards](#quest-rewards)
- [What the tree gives: its stats](#what-the-tree-gives-its-stats)
- [Node kinds](#node-kinds)
- [The circle a jewel draws](#the-circle-a-jewel-draws)
- [Interactive editing](#interactive-editing)
- [The Atlas tree](#the-atlas-tree)
- [Class catalog](#class-catalog)
- [Hub art](#hub-art)
- [Upgrading from 3.x](#upgrading-from-3x)
- [API reference](#api-reference)
- [Design principles](#design-principles)
- [License and credits](#license-and-credits)

## Install

```sh
npm install @poe2-toolkit/tree-core
```

ESM only. Node 22+. Ships its own `.d.ts`.

## Quick start

```ts
import { readFileSync } from 'node:fs';
import { buildTreeGraph, passiveNode, pointUsage, toggleAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

// tree-extractor's data.json. The second argument is your own label for the tree, kept on `data.version`: the patch
// number, or Path of Building's tag for it (`1_0` for the 1.0 tree). Normalize once and keep the result.
const data = normalizeGggTree(JSON.parse(readFileSync('./public/data.json', 'utf8')), '1_0');

// The Witch, with the path to a node allocated.
const witch = data.classes.find((cls) => cls.name === 'Witch')!;
const graph = buildTreeGraph(data, witch.startNode);
const allocated = toggleAllocation(data, witch.startNode, new Set(), 4739, graph);
const allocation = { classId: witch.id, allocated };

// The node as this build has it: what it shows, its kind and its state.
const passive = passiveNode(data, 4739, allocation)!;
console.log(passive.node.name, passive.kind, passive.allocated); // Spell and Minion Damage normal true
console.log(pointUsage(data, allocation).basic === allocated.length); // true
```

`normalizeGggTree` is the source adapter: the only code that knows GGG's field
names and quirks, and tolerant by design, since optional fields come and go
across patches. Everything else works against the `TreeData` contract. To
support another source, write another adapter that returns `TreeData`.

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
  jewelRadii?: JewelRadii;         // the circles jewels draw (sizes, bases, art), when tree-extractor gives them
  questRewards?: QuestReward[];    // the passives quests grant, on the ring around the ascendancy, when tree-extractor gives them
  jewelPassives?: Record<number, JewelPassive>; // the passives Undying Hate puts in place of notables, off the tree
  bounds: WorldRect;               // world extent of the whole tree
  points?: PointBudget;            // passive points at the level cap: { basic, weaponSet }, when the source carries it
  atlasTrees?: AtlasTree[];        // on the Atlas tree: the trees it is made of, with their roots, points and art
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

  statIds?: string[];              // the stats behind the lines, by id (tree-extractor's data only)
  statValues?: number[];           // what each of them is worth, raw, in the same order
  grantedSkill?: string;           // the skill it grants, a gem-extractor key: 'Metadata/Items/Gems/SkillGemExsanguinate' (tree-extractor's data only)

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
  conditionalOptions?: ConditionalOption[]; // attribute nodes: the options a passive opens (Traveller's Wisdom)
  conditional?: boolean;           // hidden unless unlocked (e.g. by ascendancy)
  unlockAscendancy?: string;
  unlockNodes?: number[];          // ids that must all be allocated to reveal it
  classesStart?: string[];         // class-start node: which classes start here
  recipe?: string[];               // the Liquid Emotions that instil it on an amulet, when it can be (instillableNodes)
}
```

The source of all this is GGG's official skill-tree export. Two things matter for
understanding the shape:

- **`grantedSkill` is the skill a node grants.** It is the gem's key in
  gem-extractor's data, and only tree-extractor gives it. On a variant node
  each of its `options` has its own. `shownNode` puts the picked option's, or the
  override's, on the node a build shows, so the skills a build's passives grant are
  those of its allocated nodes as shown.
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
- **Sizes are not in it.** GGG ships no per-node sizes; tree-scene derives them
  from the node's kind.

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
  variantChoices?: Record<number, number>; // variant node id -> skill id of the picked effect; an attribute node's extra option too
  jewels?: Record<number, JewelInfo>; // display-only, keyed by socket node id
  treeVersion?: string;
}
```

`variantChoices` holds the picks of 1.0's variant nodes (`isMultipleChoiceVariant`:
Infernal Covenant, Lessons in War, ...), whose `options` list the
picks in game order. As in PoB, an allocated variant node without an entry takes
its first option; `chosenVariantOption` / `allocatedVariantOption` resolve which
one shows. Some nodes unlock on a pick rather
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
icon and stat instead of the generic "any"; see [attribute nodes](#attribute-nodes)
for the options a passive adds to them. `jewels` is display-only metadata
keyed by socket node id; the engine never applies a jewel's effect to the nodes
in its radius. Each entry is a `JewelInfo` - `name`, `rarity`, `base`
(the game's id of its base), `mods`, and an optional `baseName` (the base's name, for people), `radius` and `icon` - enough to render a socket tooltip
and [the circle the jewel draws](#the-circle-a-jewel-draws); see the type for
field detail.

`weaponSets` carries PoE2's weapon sets: a node tagged `1`, `2` or `3` is active
only when that set is equipped, while an untagged (basic) node is active in all
of them. Keystones, jewel sockets and ascendancy nodes are always basic.
`passiveNode` gives an allocated node its `weaponSet`, and tree-scene stamps it on
each placed node and active rail, so a renderer can tint the sets apart from the
shared tree.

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

## Attribute nodes

A generic `+attribute` node grants Strength, Dexterity or Intelligence, whichever
the player picks. The Pathfinder's Traveller's Wisdom adds three options to every
one of them: 5% increased Damage, Defences or Cost Efficiency.

- `options` of the node are the ones every build has, Str, Dex and Int.
  `conditionalOptions` are the ones a passive opens, each with the passives it
  needs (`unlockNodes`). tree-extractor's data has them; GGG's own export does
  not say what opens them, so there is no `conditionalOptions` from it.
- `attributeOptions(node, allocated)` gives the ones a build may pick now.
- `chooseAttribute(data, allocation, node, option)` picks one by its skill id. An
  attribute goes to `attributeChoices` as `'str'`, `'dex'` or `'int'`; an option a
  passive opens goes to `variantChoices` under the node's id, by its skill id. A
  node has one pick at a time.
- `chosenAttributeOption` and `shownNode` read the pick: one a passive opens
  counts only while that passive is allocated.
- When the passive goes, the pick goes with it, on the same click
  (`toggleAscendancyAllocation`, `clearAscendancyAllocation`), and
  `pruneAllocation` drops one a build should not have. The node is then without a
  pick; what the game does then has not been checked.

```ts
import { readFileSync } from 'node:fs';
import { attributeOptions, chooseAttribute, shownNode } from '@poe2-toolkit/tree-core';
import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

const data = normalizeGggTree(JSON.parse(readFileSync('./public/data.json', 'utf8')), '1_0');

// An attribute node (722), and Traveller's Wisdom (46454).
const build: BuildAllocation = { ascendId: 'Pathfinder', allocated: [722, 46454] };
const options = attributeOptions(data.nodes[722]!, build.allocated);
console.log(options.map((option) => option.name));
// ['Strength', 'Dexterity', 'Intelligence', 'Damage', 'Defences', 'Cost Efficiency']

const picked = chooseAttribute(data, build, 722, 46793);
console.log(picked.variantChoices); // { 722: 46793 }
console.log(shownNode(data, 722, picked)?.stats); // ['5% increased Damage']
```

An importer of a Path of Building code finds the pick by its name:
`<AttributeOverride><other id="722" dn="Damage"/>` is the option of that name.

## A node as a build has it

`passiveNode(data, skill, allocation)` gives one node as the build has it, and
`passiveNodes(data, allocation)` every node of the tree, resolving the build's
overrides and unlocks once:

```ts
interface PassiveNode {
  skill: number;
  kind: NodeKind;        // see Node kinds
  node: TreeNode;        // with the name, stats and icon the build shows (shownNode)
  allocated: boolean;    // the active ascendancy's start node counts as allocated
  visible: boolean;      // the tree shows it to this build
  weaponSet?: 1 | 2 | 3; // the set an allocated node is in; absent = shared by all
  jewel?: JewelInfo;     // the jewel socketed into it
}
```

`visible` is false for what the official tree never draws:

- **Class-start nodes**, invisible launch points.
- **Hidden special sockets**, the "Sinister Jewel Socket" decorations.
- **Conditional nodes** still locked: entries gated by `unlockConstraint` (such
  as the Oracle-only passives), until all their unlock nodes are allocated.
- **Nodes without a group**, which nothing places.

tree-scene's `buildScene` places the visible ones, and `searchNodes` finds only
those.

## Quest rewards

The game draws the passives quests grant on the ring around the ascendancy: 19
rewards, seven of them with a choice. They are in `data.questRewards`, not among the
nodes: nothing connects to them and they cost no point. A build lists the ones it has
in `allocated`, and the choice it picked in `variantChoices`, under the reward's id, as
Path of Building's export does.

`questPassives(data, allocation)` gives every reward as the build has it, the ones not
taken included:

```ts
interface QuestPassive {
  skill: number;          // the reward's skill id
  reward: QuestReward;    // its name, lines, place on the ring (x, y), icon, unlockText, description
  choices: QuestReward[]; // in the order the game numbers them, 1 first; empty without a choice
  taken: boolean;
  picked?: QuestReward;   // the picked one of choices
}
```

A reward with choices has no lines of its own: the picked one has them. Taken with no
pick known, it has none, unlike a variant node, which takes its first option.

`toggleQuestReward(data, allocation, skill)` is a click on one. A reward's id takes it
or gives it back; a choice's id takes the reward with that pick, or changes the pick,
or gives the reward back when it was the pick already:

```ts
import { questPassives, toggleQuestReward } from '@poe2-toolkit/tree-core';

const taken = toggleQuestReward(data, allocation, 34570);  // Head of the Winter Wolf
const picked = toggleQuestReward(data, taken, 51539);      // Venom Draught, "of Stone"
const mine = questPassives(data, picked).filter((quest) => quest.taken);
```

The other editing functions leave them alone: no click on a node drops one, and
`pointUsage` does not count them. `searchQuestRewards(data, matches)` finds them by name
or line, their choices' too, as `searchNodes` finds nodes.

The game hides what a character has not found yet; a build does not say what that is,
so `questPassives` lists all.

## What the tree gives: its stats

`treeStats(data, allocation, options?)` lists what the allocated tree gives with one
weapon set held, one entry per value, each with its `source`. Sum the entries by stat
id for the totals (item-core's `statTotals` does), so a total and its breakdown never differ:

```ts
import { readFileSync } from 'node:fs';
import { statTotals } from '@poe2-toolkit/item-core';
import { treeStats } from '@poe2-toolkit/tree-core';
import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

const data = normalizeGggTree(JSON.parse(readFileSync('./public/tree/data.json', 'utf8')), '1.0.1.2.2');
// An attribute node picked as Strength, and a quest's Head of the Winter Wolf.
const allocation: BuildAllocation = { classId: 0, allocated: [722, 34570], attributeChoices: { 722: 'str' } };
const stats = treeStats(data, allocation, { weaponSet: 1 });

console.log(stats[0]); // { stat: 'base_strength', value: 5, source: { kind: 'passive', skill: 722, name: 'Strength' } }
console.log(statTotals(stats)); // { base_strength: 5, 'base_cold_damage_resistance_%': 10 }
```

| `source.kind` | What gives the value |
|---|---|
| `passive` | a node by its `skill`, `name` as the build shows it: a class's override, an attribute or a variant pick |
| `quest` | a taken quest reward, a picked choice in place of its reward |
| `jewel` | the jewel in the socket `socket`, with the jewel's own `source` |

The options say what the allocation does not:

- `weaponSet`: the set held, 1 without it. The passives of the other sets give nothing; for both, call it twice.
- `jewels`: each jewel's stats by the skill id of its socket, as item-core's `itemStats` gives them
  (tree-core does not read items). Only those in an allocated or a `granted` socket count.
- `granted`: passives an item grants and no point pays, by skill id: an amulet's instilled notable, or the
  jewel socket it opens (Zarokh's Gift, 11184), whose jewel then counts too.

What it does not do:

- **A total is a sum, not the character's final value.** A stat that acts on another part ("increased bonuses gained from
  Equipped Rings", the Crystalline Phylactery's effect of its jewel) is one more value, applied to nothing.
- **What a jewel gives to the passives in its radius** is not added for each of them
  ([#177](https://github.com/rajtik76/poe2-toolkit/issues/177)): it is in the list once, with item-core's
  `radiusPassives`, and `statTotals` leaves it out. Leave it out too when you sum the entries yourself.
- **An allocated id the data does not have** gives nothing, as everywhere in this package.

It needs `statValues`, which tree-extractor gives and GGG's export has not: without them it throws.

## Node kinds

`classifyNode` gives each node one `kind`, the first that matches in this order;
the kind picks its frame, its size (tree-scene's `nodeTargetSize`) and how a
renderer draws it.

| Kind | What it is | Drawn as |
| --- | --- | --- |
| `ascendancyStart` | Root of an ascendancy disc, where the disc's paths begin. | A small diamond; it never costs a point. |
| `ascendancyNormal`, `ascendancyNotable` | The nodes of an ascendancy disc (`ascendancyName` set). | Their own frames, on the disc wherever it is drawn (see tree-scene's [ascendancy discs](../poe2-tree-scene#ascendancy-discs)). |
| `jewel` | A jewel socket. | A socket frame; a socketed jewel comes from `allocation.jewels` and is display only. |
| `notable` | A notable passive. | A larger frame, often with a background pattern (`masteryEffects`). |
| `mastery` | A mastery: the art behind a cluster of nodes. | No node: only its background pattern, lit (`active`) once any node linked to it is allocated. Its edges are dropped. |
| `keystone` | A keystone. | The largest frame. |
| `classStart` | A class's launch point on the hub rim. | Nothing: it is never `visible`. |
| `attribute` | A generic +attribute node. | Its pick (Str, Dex or Int, or [an option a passive opens](#attribute-nodes)), the generic "any" without one. |
| `normal` | Any other passive. | The small frame. |

What a build shows on a node (a class's
override, an attribute pick, a variant's option) comes from `shownNode`.

## The circle a jewel draws

Time-Lost jewels and several uniques act on the passives around their socket,
and the game draws a circle for them. `jewelRadius` says which, in the tree's
own coordinates; tree-scene places it (`scene.jewelRadii`) with the nodes
inside, and tree-react draws it.

```ts
import { readFileSync } from 'node:fs';
import { jewelRadius } from '@poe2-toolkit/tree-core';
import type { JewelInfo } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

// tree-extractor's data.json: GGG's own export has no sizes, and every jewel then gives null.
const data = normalizeGggTree(JSON.parse(readFileSync('./public/data.json', 'utf8')), '1_0');

const ruby: JewelInfo = { name: 'Doom Gem', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelRadiusStr', mods: ['Upgrades Radius to Very Large'] };
console.log(jewelRadius(data, ruby)?.radius); // 1260

const ring: JewelInfo = {
  name: 'Controlled Metamorphosis',
  rarity: 'UNIQUE',
  base: 'Metadata/Items/Jewels/JewelDiamond',
  mods: ['Only affects Passives in Very Small Ring'],
};
const { radius, innerRadius } = jewelRadius(data, ring)!;
console.log(innerRadius, radius); // 546 798
```

The rules, checked in the game:

- The size is what the item's "Radius:" line says (`JewelInfo.radius`: `"Small"`,
  `"Very Large"`). Without it, the size an "Upgrades Radius to ..." mod names,
  else the base's own (the Time-Lost jewels start at Small). **A unique's other
  lines do not tell its size**, so pass that line on: without it Heroic
  Tragedy or From Nothing gives `null`. For an item of `@poe2-toolkit/item-core`,
  `jewelInfo` of `@poe2-toolkit/tooltip-core` makes the whole `JewelInfo`, its
  size from its mods.
- "Only affects Passives in ... Ring" gives a ring, with an `innerRadius`.
- "Passives in Radius of Conduit can be Allocated" (From Nothing) puts the circle
  around that keystone (`keystone`), not the socket.
- A timeless jewel has its conqueror's `art`.
- A node is inside up to and including the radius, by its centre.
- A Ruby, Emerald, Sapphire or Diamond has none: `null`.

Baryanic Leylines (Disciple of Varashta) enlarges the non-unique Time-Lost
jewels by 40%, as its line says ("Non-Unique Time-Lost Jewels have 40% increased
radius"): pass the build's allocation as the third argument to count it. Which nodes
that reaches was not checked in the game.

## Which jewel goes in a socket

`jewelSocketProblem(data, skill, jewel)` says why a jewel does not go in a socket, or
`null` when it does. It reads the jewel's `rarity` and the id of its `base`:

| Socket | Takes | Where the game says so |
| --- | --- | --- |
| a plain one | any jewel | no text limits it |
| a Sinister one (`noRadius`) | no unique (`unique`) | the popup `SinisterJewelSockets` |
| the Lich's Crystalline Phylactery (`containJewelSocket`) | a Ruby, an Emerald, a Sapphire or a Diamond (`not-basic`), no unique (`unique`) | its line "Can Socket a non-Unique Basic Jewel", the popup `BasicJewel` |

`no-socket` is for a node that holds none. A foil unique, Path of Building's `RELIC`,
is a unique. The Phylactery is told by its stat (`statIds`), which GGG's export has
not. The game puts a jewel in an allocated socket alone, which is the caller's to
check, as is how many of a unique count (item-extractor's `limit`).

```ts
jewelSocketProblem(data, 17788, { rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelStr' }); // null: a Ruby
jewelSocketProblem(data, 17788, { rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelRadiusStr' }); // 'not-basic': a Time-Lost one
```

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

The game's own help on the tree (`ClientStrings` `PassiveSkillTreeInfo`) says the two rules
the rest follows from: "You can only allocate skill points on passives that are
connected to your other allocated passives", and "Weapon set points cannot allocate
jewel sockets or keystone passive skills". The details follow Path of Building's
`PassiveSpec`, and `test/pob-parity.test.ts` checks them against PoB's own specs on
the real tree:

- **Connected:** a basic node reaches the class start through basic nodes alone,
  a weapon-set node through basic nodes and its own set. An ascendancy node
  reaches its ascendancy's start. An allocated ascendancy node that opens
  another class's start ("Can Allocate Passive Skills from the Warrior's
  starting point", a Pathfinder path) makes that start a root for the main
  tree too, as PoB's `AlternateClassStart`; so does one that links into the
  main tree (the paths of 0.5 and of 1.0.0.5 on). Taking another path prunes
  what the old one rooted, as does picking another variant with
  `chooseVariant`. Free nodes
  (`isFreeAllocate`) always count as connected, but for those of
  [the Atlas](#the-atlas-tree).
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
and a set click on one allocates nothing.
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

Not modelled: the game says of a node "Can only be allocated to one Weapon Set"
(`PassiveNodeCanOnlyBeAllocatedToWeaponSets`), which no column of the data ties to one.
Master at Arms' "Weapon Mastery" nodes are the likely ones; here they are basic, as every
ascendancy node.

Two cases deliberately differ from PoB. On an ascendancy switch PoB keeps a
conditional node the old ascendancy unlocked, hidden yet allocated; this drops
it. And PoB prunes in one pass, so a node past a pruned socket can survive until
the next change; here pruning runs until nothing is left unconnected.

An ascendancy can replace another and play on its disc instead of nodes of its
own (the Abyssal Lich uses the Lich's): its `AscendancyDef` carries `replaces`
and the `overridePairs` it shows over the shared nodes. Nodes stay tagged with the
ascendancy that owns them, so compare a node's `ascendancyName` against
`ascendancyNodeOwner(data, ascendancy)`, never the ascendancy id itself. The
allocation helpers already do; `passiveNode` and `classOverrideNode` apply the
active ascendancy's overrides when it is passed in. Its overrides win over the
class's on the same node, and only an ascendancy of the active class counts.

To show a node the way a build shows it (tooltip, list, search), use
`shownNode(data, skill, allocation)`. It applies the class or ascendancy
override, then the pick of an attribute node or the pick of an
allocated variant node. Geometry and kind flags stay the base node's.
`overrideTargetIds(data)` lists the nodes that only ever appear as an override
of another node; they are never drawn themselves.

`searchNodes(data, matches, allocation)` returns the nodes whose shown name or
stat line passes `matches`. You compile the query into that predicate yourself
(substring, regex, minimum length), core applies the tree's rules: a node
matches on what it shows (a node of the Atlas on its own text and that of all
its options, as its tooltip lists them), override targets and nodes that are not `visible`
never match, and of the ascendancy nodes only the active disc's do. The result
feeds `TreeView`'s `highlight` as it is:

```ts
const needle = query.toLowerCase();
const hits = searchNodes(data, (text) => text.toLowerCase().includes(needle), allocation);
```

`equipmentOptions(data, allocation)` says what the allocated passives let the
character equip, read from their stats by id (`TreeNode.statIds`, which
tree-extractor gives; GGG's export has none): `weaponSets` 3 with a third
weapon set (`enable_third_weapon_set`, Master at Arms' Manifold Master),
`thirdRing` (`enable_ring_slot_3`, the Ritualist's Unfurled Finger),
`charmSlots`, the sum of their "+1 Charm Slot" lines (Hunter's Talisman; a
quest's Kabala Clan Relic, from `questRewards`, listed among the allocated ids
or picked in `variantChoices`),
`tattoos`, whether one gives the sockets of the runes on the body (`enable_chakras`, the
Martial Artist's Runic Meridians), and
`offHandRules`, the passives that let an off hand beside a two-handed weapon
(`EQUIPMENT_RULES`: Giant's Blood, Lord of the Wilds, Instruments of Power,
Arcane Archery). A node counts as the build shows it, a variant node by its
pick. A keystone a jewel gives counts as an allocated one: Flesh Crucible with
the line "Giant's Blood" (`allocation.jewels`, by its `mods`, where a line is a
keystone's name alone). Its socket has to be allocated: the game puts no jewel in
another. It is the shape of paperdoll-core's `WornOptions`, which
paperdoll-scene's `buildScene` takes:

```ts
import { buildScene } from '@poe2-toolkit/paperdoll-scene';

const scene = buildScene(dollData, equipment, 1, equipmentOptions(data, allocation));
```

## The Atlas tree

The Atlas has a passive tree of its own ("Atlas Skills"). tree-extractor gives it in
the same shape, so `normalizeGggTree` reads it into a `TreeData` without classes,
and `passiveNodes`, `shownNode`, `searchNodes` and `treeStats` work on it as they are.

It is seven trees in one: `atlasTrees` lists them in the game's order, each with its
`root`, its `maxPoints` and what it is drawn with. A node says which it is on in
`atlasTree`. Roots count as allocated, so a build does not list them. One allocation
holds all seven:

```ts
import { atlasOutcome, atlasPoints, chooseAtlasOption, toggleAtlasNode } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation, TreeData } from '@poe2-toolkit/tree-core';

declare const atlas: TreeData; // normalizeGggTree of tree-extractor's atlasTree

let allocation: AtlasAllocation = { allocated: [] };

// What a click would add and remove, for a hover preview; null when nothing.
const preview = atlasOutcome(atlas, allocation, 35469);

// The click: the path from the root of the node's tree, or its removal.
allocation = toggleAtlasNode(atlas, allocation, 35469);

// A node with a choice: one of its `options` by skill id.
allocation = chooseAtlasOption(atlas, allocation, 35469, 4993);

// [{ id: 'Atlas', used: 0, max: 75 }, { id: 'Breach', used: 0, max: 32 }, ...]
const points = atlasPoints(atlas, allocation);
```

- **A click changes one tree**, the one the node is on, and leaves the rest. Take these
  functions, not `toggleAllocation`: that one prunes whatever its start does not reach,
  which is every node of the other trees.
- **Inside a tree the rules are the character tree's**, see [Interactive editing](#interactive-editing):
  the shortest path, and the removal of what is cut off from the root. They were not checked
  on the Atlas in the game yet.
- **A free node** lies at the end of a path and goes with it, unlike the character's free
  nodes, which always stay.
- **Points:** a root and a free node (`isFreeAllocate`) cost none. `max` is the whole tree, so
  no allocation goes over it. How many points a player has earned is the caller's to keep: the game's
  counter shows those, spent or not ("1/32" with nothing allocated), `used` is the points spent.
- **A node with a choice** allocated without a pick counts as its first option, as on the
  character's tree.
- **`requirement`** of a node ("Requires defeating Atziri in the Temple") is for information.
  Allocating ignores it: whether the game refuses the node is not known.
- `pruneAtlasAllocation(atlas, allocation)` cuts an allocation from an older patch down to what
  still hangs on the roots.

## Class catalog

`classCatalog(data)` lists the playable classes with their released
ascendancies: display id (the build key, as Path of Building writes it), name,
GGG internal id, what an ascendancy replaces, and the portrait names.
A class has two numbers: `id` is its index in the tree file, which an
allocation's `classId` takes (Witch 0 in tree-extractor's), and `integerId` is
the game's own (Witch 1, Warrior 6), which Path of Building uses. `integerId`
is absent when the tree file has none, as GGG's own export.
`isPlayableClass` drops the PoE1 placeholder classes GGG still ships.
tree-extractor writes the same list as `classes.json`, a few KB, so a picker, a
label or a server in another language reads it without the tree.

## Skills the ascendancies grant

`ascendancySkills(data)` lists the nodes of every ascendancy that grant a skill:

```ts
type AscendancySkill = {
  node: number;         // as a build's `allocated` has it
  ascendancy: string;   // the build key: "Blood Mage"
} & (
  | { gem: string }     // a gem-extractor key: 'Metadata/Items/Gems/SkillGemExsanguinate'
  | { options: { id: number; gem: string | null }[] } // a variant node's picks, in game order
);
```

An ascendancy that replaces another (Abyssal Lich) has the nodes it plays on with
what its overrides grant, under the base node's id. tree-extractor writes the list as
`ascendancy-skills.json`, a few KB, so an app reads it without the tree.

`buildAscendancySkills(skills, build)` gives the gems a build has of them, each once:
those of its allocated nodes, a variant node's by its pick, else its first option, as
in Path of Building. A node that costs no point counts once allocated, as any other: a
character may go without it.

```ts
import { readFileSync } from 'node:fs';
import { buildAscendancySkills } from '@poe2-toolkit/tree-core';

const skills = JSON.parse(readFileSync('./public/tree/ascendancy-skills.json', 'utf8'));

console.log(buildAscendancySkills(skills, { ascendId: 'Blood Mage', allocated: [8415] }));
// [ 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants' ]
console.log(buildAscendancySkills(skills, { ascendId: 'Blood Mage', allocated: [8415, 26282] }));
// [ 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants', 'Metadata/Items/Gems/SkillGemExsanguinate' ]
```

These are all the skills the nodes grant, a triggered one and a minion's command among
them: which of them the game lists in its skills window is not said here.

## Hub art

Which images the tree's hub shows for a build comes from
`hubArt(data, classId, ascendancy?)`: the ascendancy's portrait, or the class's,
and both rings, by the names tree-extractor writes them under in `centre/`
(`classPortraitArt`, `ascendancyPortraitArt` and `HUB_RING_ART` are the naming
rule it writes by, so the two can't drift apart). tree-react's `centreSprites`
turns those names into its `centreSprites` prop. Where the hub sits is
tree-scene's.

## Upgrading from 3.x

4.0 moved the geometry to [`@poe2-toolkit/tree-scene`](../poe2-tree-scene).
Nothing was renamed: import these from there instead, with the same arguments
and results.

- `buildScene`, `placeConnection`, `nodeTargetSize`
- `project`, `projectPoint`, `screenToWorld`, `nodeAt`, `nodePosition`
- `computeCentreLayout`, `ascendancyDiscOwner`, `ascendancyOffset`
- `allocatedBounds`, `allocatedBoundsWithCentre`, `classBounds`, `hubBounds`, `nodeBounds`
- `spriteManifest`
- the types `Scene`, `SceneOptions`, `Placed*`, `Screen*`, `Viewport`,
  `CentreLayout`, `ClassAnchor`, `HubRim`, `NodeSize`, `NodeBoundsOptions`,
  `SpriteFrame`, `SpriteManifest` and `AtlasFrameMap`

## API reference

**Source adapter** (from `@poe2-toolkit/tree-core/ggg`)

| Export | Signature | Purpose |
| --- | --- | --- |
| `normalizeGggTree` | `(raw: GggTreeJson, version: string) => TreeData` | Normalize GGG's official export into `TreeData`. |

**Nodes and classes**

| Export | Purpose |
| --- | --- |
| `passiveNode`, `passiveNodes` | A node, or every node, as a build has it: what it shows, its kind, its state. |
| `classifyNode` | A node's `kind`. |
| `attributeOptions` | The options an attribute node may take with the given nodes allocated: Str/Dex/Int, and the ones a passive opens. |
| `chosenAttributeOption` | The option a build picked for an attribute node. |
| `classOverrideNode` | The node shown at a position: the name/stats/icon override of the active class, or of the active ascendancy (optional `ascendId`). |
| `shownNode` | The node a build shows: the class or ascendancy override, then an attribute or variant pick. |
| `overrideTargetIds` | Nodes that only appear as another node's override, never drawn themselves. |
| `searchNodes` | Nodes whose shown name or stat text passes a predicate, under the tree's rules for what is on screen. |
| `instillableNodes` | The passives an amulet can be instilled with, by name: the nodes with a `recipe`. |
| `treeStats` | What the allocated tree gives with one weapon set held, stat by stat, each value with its source. |
| `questPassives` | Every quest reward as a build has it: taken or not, its choices and the picked one. |
| `searchQuestRewards` | Quest rewards whose name or a line, a choice's too, passes a predicate. |
| `equipmentOptions` | What the allocated passives and the keystones of socketed jewels let the character equip: the third weapon set, the third ring, more charm slots, an off hand beside a two-handed weapon (`EQUIPMENT_RULES`), runes on the body. |
| `jewelRadius` | The circle a socketed jewel draws: its radius, a ring's inner radius, the keystone it is around, its art. |
| `jewelSocketProblem` | Why a jewel does not go in a socket: a unique in a Sinister one, a Time-Lost one in the Phylactery. |
| `classCatalog` | The playable classes with their ascendancies (display id, name, internal id, what an ascendancy replaces), the game's number of a class (`integerId`) and portrait names: what a picker, a label or a gallery needs. tree-extractor writes the same as `classes.json`. `isPlayableClass` is the rule that drops PoE1 placeholder classes. |
| `ascendancySkills` | The nodes of every ascendancy that grant a skill, as a small list. tree-extractor writes the same as `ascendancy-skills.json`. |
| `buildAscendancySkills` | The gems of the skills a build's ascendancy grants, from that list alone. |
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
| `toggleQuestReward` | Take a quest reward or give it back, or pick one of its choices. |
| `chooseAttribute` | Pick an attribute node's option: Str/Dex/Int, or one a passive opens. |
| `chooseVariant` | Pick a variant node's effect, pruning what the old pick rooted (a Pathfinder path's nodes). |
| `chosenVariantOption` | The option a variant node shows, given the picks and whether it is allocated. |
| `allocatedVariantOption` | `chosenVariantOption` for a node of a `BuildAllocation`. |
| `alternateClassStarts` | Class starts the allocated nodes open to pathing ("Can Allocate Passive Skills from the Warrior's starting point"). |
| `effectivePick` | The skill id an allocated variant node counts as: its pick, else its first option. |
| `effectiveStats` | An allocated node's stat lines, a variant node's from its pick. |
| `migrateVariantChoices` | An allocation saved when a node was a variant, read against data where it is a pick-one parent (Path Seeker). |
| `withVariantPicks` | The allocated ids plus each variant node's pick, as unlock constraints read them. |

**Text**

| Export | Purpose |
| --- | --- |
| `plainText` | GGG's markup reduced to what the player reads: `[Armour\|Armour]` and `<tag>{text}` to their text. |
| `markedName`, `markedStats` | A name or stat lines as the player reads them, and as written where they carry markup (`nameMarkup`, `statsMarkup`). |

All types are exported from the main entry as well (`TreeData`, `TreeNode`,
`PassiveNode`, `BuildAllocation`, `WeaponSet`, `AllocMode`,
`WeaponSetAllocation`, `TreeGraph`, and the rest). The GGG raw shape `GggTreeJson` is exported from the
`@poe2-toolkit/tree-core/ggg` subpath.

## Design principles

- **Rules here, geometry elsewhere.** Allocation rules change with the game, the
  geometry with its art: each has its own package.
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

The allocation rules and the node kinds follow the conventions
established by [Path of Building Community](https://github.com/PathOfBuildingCommunity),
the reference open-source Path of Exile tool.
