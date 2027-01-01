/**
 * Interactive allocation, modelled on Path of Building's PassiveSpec: a click allocates the shortest path to a node or
 * removes a node with what depended on it, and after every change whatever lost its connection to a start is pruned.
 * Pure graph logic, the page owns the state.
 *
 * The rules, each named after the PoB function it follows:
 * - Connectivity (`FindStartFromNode`, `CanPathThroughAllocMode`): a basic node reaches a start through basic nodes
 *   alone, a weapon-set node through basic nodes and its own set. Unlock constraints don't matter here.
 * - Starts: the class start; for ascendancy nodes their ascendancy's start; for the main tree also an allocated
 *   ascendancy node that links into it (0.5's "Path of the Warrior") or opens another class's start (1.0's picked
 *   Pathfinder path, PoB's `AlternateClassStart`). Free nodes (`isFreeAllocate`) and quest rewards always stay,
 *   but for the free nodes of the Atlas: those lie at the end of a path and go with it.
 * - Pruning (`BuildAllDependsAndPaths`): every allocated node that is not connected goes, after every change.
 * - Removal (`DeallocNode`): the node, the conditional nodes it helps unlock, then the pruning above.
 * - Allocation (`BuildNodePathsToRootNodes`, `GetEffectiveAllocationPath`): the shortest path from any allocated node
 *   the paint mode may root at, never entering a locked conditional node. A basic path may root at a weapon-set node:
 *   that set's branch back to the basic tree is promoted to basic. Keystones, jewel sockets and ascendancy nodes are
 *   always basic: a set path never steps on an unallocated keystone or socket nor ends on one, so a set click on a
 *   socket allocates nothing (PoB's `isUnallocGlobalNode`, since its #2624).
 * - Multiple choice (`AllocNode`): allocating an option drops its allocated siblings.
 */

import type { AllocMode, BuildAllocation, TreeData, TreeNode, WeaponSet } from '../types.js';
import { ascendancyNodeOwner } from './ascendancy.js';
import { isClosedPick } from './attributes.js';
import { alternateClassStarts, effectivePick, withVariantPicks } from './variants.js';
import type { VariantChoices } from './variants.js';
import { WEAPON_SETS } from './weaponSets.js';

export type TreeGraph = Map<number, Set<number>>;

export interface WeaponSetAllocation {
  allocated: number[];
  weaponSets: Record<number, WeaponSet>;
  /** Picks of the allocated variant and attribute nodes, see {@link BuildAllocation.variantChoices}. Kept only for allocated nodes. */
  variantChoices?: Record<number, number>;
}

type WeaponSets = Readonly<Record<number, WeaponSet>>;

/** What pruning reads besides the allocated ids: the weapon-set tags and the variant picks (a Pathfinder path roots). */
interface Picks {
  weaponSets: WeaponSets;
  variantChoices?: VariantChoices;
}

/** Shared empty set, so the common (unblocked) path avoids an allocation. */
const EMPTY_SET: ReadonlySet<number> = new Set();

/** Switching class must deactivate everything (the old tree and ascendancy are meaningless under a new start). */
export function freshAllocation(classId: number): BuildAllocation {
  return { classId, allocated: [] };
}

/**
 * Whether a conditional node (GGG `unlockConstraint`) is open: ALL its unlock nodes are allocated, as in PoB's
 * checkUnlockConstraints. One without unlock nodes never opens. Every other node is always open. Some 1.0 nodes unlock
 * on a variant pick rather than a node: pass `allocated` through {@link withVariantPicks} for those.
 */
export function isUnlocked(node: TreeNode, allocated: ReadonlySet<number>): boolean {
  return !node.conditional || (node.unlockNodes !== undefined && node.unlockNodes.every((id) => allocated.has(id)));
}

/**
 * A main-tree node a path can step on: no mastery, ascendancy node or hidden socket, and not the synthetic centre node
 * (`root`, parses to NaN) that wires every start through the hub. With `activeStart`, every other class's start is
 * excluded too, or a path could bridge the gateways flanking a foreign start by stepping through it.
 */
function isWalkable(node: TreeNode, activeStart?: number): boolean {
  if (Number.isNaN(node.skill) || node.ascendancyName || node.isMastery) {
    return false;
  }

  if (node.noRadius && node.isJewelSocket) {
    return false;
  }

  return activeStart === undefined || !node.classesStart?.length || node.skill === activeStart;
}

/**
 * Undirected adjacency of walkable main-tree nodes. Class-start edges are kept (unlike in the drawn scene) so paths can
 * root there. Conditional nodes join once `allocated` unlocks them; without it they stay out. The functions below add
 * what a graph lacks and block what got locked since, so a caller may keep one graph per class.
 */
export function buildTreeGraph(data: TreeData, activeStart?: number, allocated?: ReadonlySet<number>): TreeGraph {
  return graphOf(data, (node) => isWalkable(node, activeStart) && isUnlocked(node, allocated ?? EMPTY_SET));
}

/** Self-contained subgraph of one ascendancy (start node as root): ascendancy points are separate from the main tree. */
export function buildAscendancyGraph(data: TreeData, ascendancy: string): TreeGraph {
  const owner = ascendancyNodeOwner(data, ascendancy);

  return graphOf(data, (node) => node.ascendancyName === owner);
}

/** The pathing root of an ascendancy panel, or undefined when the data has none. */
export function ascendancyStartNode(data: TreeData, ascendancy: string): number | undefined {
  const owner = ascendancyNodeOwner(data, ascendancy);

  for (const node of Object.values(data.nodes)) {
    if (node.isAscendancyStart && node.ascendancyName === owner) {
      return node.skill;
    }
  }

  return undefined;
}

/** Undirected adjacency of the nodes `include` admits, linked wherever both ends are admitted. */
function graphOf(data: TreeData, include: (node: TreeNode) => boolean): TreeGraph {
  const graph: TreeGraph = new Map();
  const linksOf = (id: number): Set<number> => {
    let set = graph.get(id);

    if (!set) {
      set = new Set();
      graph.set(id, set);
    }

    return set;
  };

  for (const node of Object.values(data.nodes)) {
    if (!include(node)) {
      continue;
    }

    const links = linksOf(node.skill);

    for (const conn of node.connections) {
      const target = data.nodes[conn.id];

      if (target && include(target)) {
        links.add(conn.id);
        linksOf(conn.id).add(node.skill);
      }
    }
  }

  return graph;
}

/** BFS path from any of `sources` to `target`, excluding the sources, including the target. `[]` if the target is a source, `null` if unreachable. `blocked` nodes are never traversed. */
export function pathToNode(
  graph: TreeGraph,
  sources: ReadonlySet<number>,
  target: number,
  blocked: ReadonlySet<number> = EMPTY_SET,
): number[] | null {
  return search(graph, sources, target, (id) => !blocked.has(id))?.path ?? null;
}

/** Nodes of `allowed` connected to `roots` through `allowed` nodes (the roots themselves excluded). */
export function reachable(graph: TreeGraph, roots: Iterable<number>, allowed: ReadonlySet<number>): Set<number> {
  const kept = new Set<number>();
  const seen = new Set<number>();
  const queue: number[] = [];

  for (const root of roots) {
    seen.add(root);
    queue.push(root);
  }

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;

    for (const next of graph.get(current) ?? []) {
      if (seen.has(next) || !allowed.has(next)) {
        continue;
      }

      seen.add(next);
      kept.add(next);
      queue.push(next);
    }
  }

  return kept;
}

/**
 * BFS from `sources` (tried in order, so an earlier source wins a tie) to `target`, stepping only where `canEnter`
 * allows. Returns the path (sources excluded, target included) and the source it starts from.
 */
function search(
  graph: TreeGraph,
  sources: Iterable<number>,
  target: number,
  canEnter: (id: number) => boolean,
): { path: number[]; root: number } | null {
  const roots = new Set(sources);

  if (roots.has(target)) {
    return { path: [], root: target };
  }

  const prev = new Map<number, number>();
  const seen = new Set<number>(roots);
  const queue: number[] = [...roots];

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;

    for (const next of graph.get(current) ?? []) {
      if (seen.has(next) || !canEnter(next)) {
        continue;
      }

      seen.add(next);
      prev.set(next, current);

      if (next === target) {
        const path: number[] = [];
        let step = target;

        while (!roots.has(step)) {
          path.push(step);
          step = prev.get(step)!;
        }

        return { path: path.reverse(), root: step };
      }

      queue.push(next);
    }
  }

  return null;
}

/** Keystones, jewel sockets and socket holders: shared by every weapon set, so a set path cannot go through them. */
function isGlobalNode(node: TreeNode | undefined): boolean {
  return !!(node && (node.isKeystone || node.isJewelSocket || node.containJewelSocket));
}

/** Keystones, jewel sockets, socket holders and ascendancy nodes are always shared (mode 0), as in PoB. */
function isForcedBasic(node: TreeNode | undefined): boolean {
  return isGlobalNode(node) || !!node?.ascendancyName;
}

function modeOf(weaponSets: WeaponSets, id: number): AllocMode {
  return weaponSets[id] ?? 0;
}

interface DataIndex {
  conditionals: TreeNode[];
  /** Neighbours of every node, both ways: an edge may be listed on one end only. */
  neighbours: Map<number, Set<number>>;
  /** The quest rewards and their choices: nothing connects to them, so nothing prunes them. */
  rewards: ReadonlySet<number>;
  /** Ascendancy nodes linked to a main-tree node (Pathfinder's paths): allocated, they root main-tree paths. */
  gateways: Set<number>;
  ascendancies: Map<string, { graph: TreeGraph; start: number | undefined }>;
}

const indexCache = new WeakMap<TreeData, DataIndex>();

function indexOf(data: TreeData): DataIndex {
  let index = indexCache.get(data);

  if (!index) {
    const nodes = Object.values(data.nodes);
    const isMain = (node: TreeNode | undefined): boolean => !!node && isWalkable(node) && !node.classesStart?.length;

    const neighbours = new Map<number, Set<number>>();
    const link = (a: number, b: number): void => {
      neighbours.set(a, (neighbours.get(a) ?? new Set()).add(b));
    };

    for (const node of nodes) {
      for (const conn of node.connections) {
        link(node.skill, conn.id);
        link(conn.id, node.skill);
      }
    }

    index = {
      conditionals: nodes.filter((node) => node.conditional),
      neighbours,
      rewards: new Set((data.questRewards ?? []).map((reward) => reward.skill)),
      gateways: new Set(
        nodes
          .filter((node) => node.ascendancyName && [...(neighbours.get(node.skill) ?? [])].some((id) => isMain(data.nodes[id])))
          .map((node) => node.skill),
      ),
      ascendancies: new Map(),
    };
    indexCache.set(data, index);
  }

  return index;
}

function ascendancyOf(data: TreeData, owner: string): { graph: TreeGraph; start: number | undefined } {
  const { ascendancies } = indexOf(data);
  let entry = ascendancies.get(owner);

  if (!entry) {
    entry = { graph: buildAscendancyGraph(data, owner), start: ascendancyStartNode(data, owner) };
    ascendancies.set(owner, entry);
  }

  return entry;
}

/** Conditional nodes `allocated` leaves locked. Paths never enter them nor root at them (PoB's unlock checks). */
function lockedNodes(data: TreeData, allocated: ReadonlySet<number>): Set<number> {
  return new Set(indexOf(data).conditionals.filter((node) => !isUnlocked(node, allocated)).map((node) => node.skill));
}

/** `graph` plus the `extra` nodes it lacks, each linked to its neighbours in `graph` or `extra`. Shares unchanged sets. */
function withNodes(graph: TreeGraph, data: TreeData, extra: Iterable<number>): TreeGraph {
  const wanted = new Set([...extra].filter((id) => !graph.has(id)));

  if (wanted.size === 0) {
    return graph;
  }

  const out: TreeGraph = new Map(graph);
  const copied = new Set<number>();
  const linksOf = (id: number): Set<number> => {
    if (!copied.has(id)) {
      out.set(id, new Set(graph.get(id)));
      copied.add(id);
    }

    return out.get(id)!;
  };

  for (const id of wanted) {
    const links = linksOf(id);

    for (const neighbour of indexOf(data).neighbours.get(id) ?? []) {
      if (graph.has(neighbour) || wanted.has(neighbour)) {
        links.add(neighbour);
        linksOf(neighbour).add(id);
      }
    }
  }

  return out;
}

/** Allocated ascendancy nodes connected to their ascendancy's start, the start itself when allocated (PoB allocates it), the character's allocated free nodes, and quest rewards. */
function ascendancyKept(data: TreeData, allocated: ReadonlySet<number>): Set<number> {
  const byOwner = new Map<string, Set<number>>();
  const kept = new Set<number>();

  for (const id of allocated) {
    const owner = data.nodes[id]?.ascendancyName;

    if (owner) {
      byOwner.set(owner, (byOwner.get(owner) ?? new Set()).add(id));
    }
  }

  for (const [owner, ids] of byOwner) {
    const { graph, start } = ascendancyOf(data, owner);

    // Data without the ascendancy's start node can't say what is connected: its nodes stay as they are.
    const connectedIds = start === undefined ? ids : new Set([...reachable(graph, [start], ids), ...(ids.has(start) ? [start] : [])]);

    for (const id of connectedIds) {
      kept.add(id);
    }
  }

  for (const id of allocated) {
    const node = data.nodes[id];

    if ((node?.isFreeAllocate && !node.atlasTree) || indexOf(data).rewards.has(id)) {
      kept.add(id);
    }
  }

  return kept;
}

/** The allocated nodes still connected to a start under PoB's rules (see the module doc). Locks play no part. */
function connected(data: TreeData, graph: TreeGraph, startNode: number, allocated: ReadonlySet<number>, picks: Picks): Set<number> {
  const { weaponSets } = picks;
  const kept = ascendancyKept(data, allocated);
  // Main-tree roots an allocated ascendancy node opens: a node linked into the main tree, or another class's start.
  const gates = [...[...kept].filter((id) => indexOf(data).gateways.has(id)), ...alternateClassStarts(data, kept, picks.variantChoices)];
  const conditionals = [...allocated].filter((id) => {
    const node = data.nodes[id];

    return node?.conditional && isWalkable(node, startNode);
  });
  const walk = withNodes(graph, data, [...conditionals, ...gates]);
  const roots = [startNode, ...gates];
  const basic = new Set<number>();
  const sets = new Map(WEAPON_SETS.map((set) => [set, new Set<number>()]));

  for (const id of allocated) {
    if (data.nodes[id]?.ascendancyName) {
      continue;
    }

    const mode = modeOf(weaponSets, id);
    (mode === 0 ? basic : sets.get(mode)!).add(id);
  }

  const viaBasic = reachable(walk, roots, basic);

  for (const id of viaBasic) {
    kept.add(id);
  }

  for (const own of sets.values()) {
    for (const id of reachable(walk, roots, new Set([...viaBasic, ...own]))) {
      kept.add(id);
    }
  }

  if (allocated.has(startNode)) {
    kept.add(startNode);
  }

  return kept;
}

/**
 * `allocated` less `removed`, then pruned to what stays connected, repeated until stable. A conditional node goes with
 * any unlock node that goes (PoB adds it to the unlock node's `depends`); one that was already locked stays.
 */
function settle(
  data: TreeData,
  graph: TreeGraph,
  startNode: number,
  allocated: ReadonlySet<number>,
  picks: Picks,
  removed: Iterable<number> = [],
): Set<number> {
  // A variant node that goes takes its pick with it: the nodes that pick unlocked go too.
  const picksOf = (ids: Iterable<number>): number[] =>
    [...ids].flatMap((id) => {
      const pick = effectivePick(data, id, picks.variantChoices);

      return pick === undefined ? [] : [pick];
    });
  const gone = new Set([...removed, ...picksOf(removed)]);
  let keep = new Set([...allocated].filter((id) => !gone.has(id)));

  for (;;) {
    const kept = connected(data, graph, startNode, keep, picks);
    const dropped = [...keep].filter((id) => !kept.has(id));

    for (const id of [...dropped, ...picksOf(dropped)]) {
      gone.add(id);
    }

    const unlockedByGone = [...kept].filter((id) => data.nodes[id]?.unlockNodes?.some((unlock) => gone.has(unlock)));

    if (dropped.length === 0 && unlockedByGone.length === 0) {
      return kept;
    }

    for (const id of unlockedByGone) {
      gone.add(id);
      kept.delete(id);
    }

    keep = kept;
  }
}

/** `alloc` cut down to `keep`, its weapon-set tags and variant picks included. An attribute node's pick goes with the passive that opened it. */
function keepOnly(data: TreeData, alloc: WeaponSetAllocation, keep: ReadonlySet<number>): WeaponSetAllocation {
  const weaponSets: Record<number, WeaponSet> = {};
  const variantChoices: Record<number, number> = {};

  for (const id of alloc.allocated) {
    if (keep.has(id) && alloc.weaponSets[id] !== undefined) {
      weaponSets[id] = alloc.weaponSets[id]!;
    }

    const pick = alloc.variantChoices?.[id];

    if (keep.has(id) && pick !== undefined && !isClosedPick(data, id, pick, keep)) {
      variantChoices[id] = pick;
    }
  }

  return {
    allocated: alloc.allocated.filter((id) => keep.has(id)),
    weaponSets,
    ...(alloc.variantChoices ? { variantChoices } : {}),
  };
}

interface Plan {
  /** The current allocation, pruned as PoB keeps it. */
  base: WeaponSetAllocation;
  /** New nodes, in path order. */
  add: number[];
  /** Weapon-set nodes a basic path promotes to basic. */
  promote: number[];
}

/** The path a click on the unallocated `target` takes in paint `mode`, or null when nothing reaches it. */
function plan(
  data: TreeData,
  graph: TreeGraph,
  startNode: number,
  current: WeaponSetAllocation,
  target: number,
  mode: AllocMode,
): Plan | null {
  const node = data.nodes[target];
  const kept = settle(data, graph, startNode, new Set(current.allocated), current);
  const base = keepOnly(data, current, kept);
  const locked = lockedNodes(data, withVariantPicks(data, kept, base.variantChoices));

  if (!node || target === startNode || node.isAscendancyStart || kept.has(target) || locked.has(target)) {
    return null;
  }

  const open = base.allocated.filter((id) => !locked.has(id));
  // A set path never steps on an unallocated keystone or socket, nor ends on one (PoB's isUnallocGlobalNode).
  const canEnter = (id: number): boolean => !kept.has(id) && !locked.has(id) && !(mode > 0 && isGlobalNode(data.nodes[id]));

  if (node.ascendancyName) {
    const { graph: ascGraph, start } = ascendancyOf(data, node.ascendancyName);
    const own = open.filter((id) => data.nodes[id]?.ascendancyName === node.ascendancyName);
    const found = start === undefined ? null : search(ascGraph, [start, ...own], target, canEnter);

    return found ? { base, add: found.path, promote: [] } : null;
  }

  const index = indexOf(data);
  const gates = [...open.filter((id) => index.gateways.has(id)), ...alternateClassStarts(data, open, base.variantChoices)];
  const unlocked = index.conditionals.filter((cond) => !locked.has(cond.skill) && isWalkable(cond, startNode)).map((cond) => cond.skill);
  const walk = withNodes(graph, data, [...unlocked, ...gates]);
  const main = open.filter((id) => !data.nodes[id]?.ascendancyName);
  const inMode = (set: AllocMode): number[] => main.filter((id) => modeOf(base.weaponSets, id) === set);
  const basicRoots = [startNode, ...gates, ...inMode(0)];
  // A basic path may root anywhere, preferring the basic tree on a tie (PoB's preferNormalRoot); a set path roots at the
  // basic tree or its own set only.
  const sources = mode === 0 ? [...basicRoots, ...WEAPON_SETS.flatMap(inMode)] : [...basicRoots, ...inMode(mode)];
  const found = search(walk, sources, target, canEnter);

  if (!found) {
    return null;
  }

  const rootMode = modeOf(base.weaponSets, found.root);

  if (mode !== 0 || rootMode === 0) {
    return { base, add: found.path, promote: [] };
  }

  // A basic path rooted on a weapon-set branch promotes that branch, back to the basic tree, to basic.
  const branch = search(walk, basicRoots, found.root, (id) => kept.has(id) && !locked.has(id) && modeOf(base.weaponSets, id) === rootMode);

  return { base, add: found.path, promote: branch?.path ?? [found.root] };
}

/** Applies `p` in paint `mode`: tags the new nodes, promotes, drops sibling choices, then prunes. */
function apply(data: TreeData, graph: TreeGraph, startNode: number, p: Plan, mode: AllocMode): WeaponSetAllocation {
  const weaponSets: Record<number, WeaponSet> = { ...p.base.weaponSets };

  for (const id of p.add) {
    if (mode === 0 || isForcedBasic(data.nodes[id])) {
      delete weaponSets[id];
    } else {
      weaponSets[id] = mode;
    }
  }

  for (const id of p.promote) {
    delete weaponSets[id];
  }

  const next: WeaponSetAllocation = { ...p.base, allocated: [...p.base.allocated, ...p.add], weaponSets };
  const ids = new Set(next.allocated);
  const siblings = p.add
    .filter((id) => data.nodes[id]?.isMultipleChoiceOption)
    .flatMap((id) => choiceSiblings(data, id))
    .filter((id) => ids.has(id));

  return keepOnly(data, next, settle(data, graph, startNode, ids, next, siblings));
}

/** The other options of every multiple-choice parent `option` hangs off. */
function choiceSiblings(data: TreeData, option: number): number[] {
  const { neighbours } = indexOf(data);
  const siblings = new Set<number>();

  // An option comes from a found path, so it has edges, and indexOf registers every edge both ways.
  for (const parent of neighbours.get(option)!) {
    if (!data.nodes[parent]?.isMultipleChoice) {
      continue;
    }

    for (const id of neighbours.get(parent)!) {
      if (id !== option && data.nodes[id]?.isMultipleChoiceOption) {
        siblings.add(id);
      }
    }
  }

  return [...siblings];
}

/** Everything a click changes, for a hover preview: see {@link allocationOutcome} and {@link ascendancyOutcome}. */
export interface AllocationOutcome {
  /** New nodes, in path order. */
  add: number[];
  /** Allocated nodes the click drops: sibling choices, what depended on a removed node, anything unconnected. */
  remove: number[];
  /** Weapon-set nodes a basic path roots on, which turn basic. */
  promote: number[];
}

/**
 * What a click on the unallocated main-tree `target` does in paint `mode`, or `null` when it changes nothing (an
 * allocated target is a removal: see {@link weaponSetRemovalSet}). Exactly what {@link toggleAllocationInMode} does,
 * so a hover preview can show it: a keystone or jewel socket the click would prune at once (on a weapon-set branch)
 * is not in `add`, and a click that adds nothing may still `remove` a stale import's unconnected nodes.
 */
export function allocationOutcome(
  data: TreeData,
  startNode: number,
  current: WeaponSetAllocation,
  target: number,
  mode: AllocMode,
  graph: TreeGraph = buildTreeGraph(data, startNode, new Set(current.allocated)),
): AllocationOutcome | null {
  if (current.allocated.includes(target) || data.nodes[target]?.ascendancyName) {
    return null;
  }

  const p = plan(data, graph, startNode, current, target, mode);
  const next = p ? apply(data, graph, startNode, p, mode) : toggle(data, graph, startNode, current, target, mode, false);

  return outcomeOf(current, next, p?.promote ?? []);
}

/** The nodes a click on the unallocated `target` adds: {@link allocationOutcome}'s `add`, or `null` when there are none. */
export function allocationPath(
  data: TreeData,
  startNode: number,
  current: WeaponSetAllocation,
  target: number,
  mode: AllocMode,
  graph: TreeGraph = buildTreeGraph(data, startNode, new Set(current.allocated)),
): number[] | null {
  const add = allocationOutcome(data, startNode, current, target, mode, graph)?.add ?? [];

  return add.length > 0 ? add : null;
}

/**
 * What a click on `target` in `ascendancy`'s panel does, an allocation or a removal alike, or `null` when it changes
 * nothing. Exactly what {@link toggleAscendancyAllocation} does, so `remove` lists the main-tree nodes that go with an
 * ascendancy node too (the Oracle's unlocked cluster, what a Pathfinder path connected).
 */
export function ascendancyOutcome(
  data: TreeData,
  ascendancy: string,
  current: WeaponSetAllocation,
  target: number,
  mainStart: number,
  graph: TreeGraph = buildTreeGraph(data, mainStart, new Set(current.allocated)),
): AllocationOutcome | null {
  return outcomeOf(current, toggleAscendancyAllocation(data, ascendancy, current, target, mainStart, graph), []);
}

/** The change from `current` to `next`. A node `next` keeps was never new, even if a path ran through it again. */
function outcomeOf(current: WeaponSetAllocation, next: WeaponSetAllocation, promote: number[]): AllocationOutcome | null {
  const before = new Set(current.allocated);
  const after = new Set(next.allocated);
  const add = next.allocated.filter((id) => !before.has(id));
  const remove = current.allocated.filter((id) => !after.has(id));

  return add.length + remove.length === 0 ? null : { add, remove, promote: promote.filter((id) => after.has(id)) };
}

/**
 * What a click on the allocated main-tree `target` removes under weapon-set rules, given the main-tree `graph` and the
 * class start as `startNode`: the target, the conditional nodes it helps
 * unlock, and every node then left unconnected (PoB prunes those after any change, so a stale import goes too).
 * Exposed so the hover preview shows exactly what a click removes. Pass the build's `variantChoices` when a variant
 * pick roots main-tree nodes (a Pathfinder path); without them an allocated variant node counts as its first pick.
 */
export function weaponSetRemovalSet(
  graph: TreeGraph,
  startNode: number,
  allocated: ReadonlySet<number>,
  weaponSets: WeaponSets,
  target: number,
  data: TreeData,
  variantChoices?: VariantChoices,
): Set<number> {
  if (!allocated.has(target) || isStart(data, startNode, target) || data.nodes[target]?.ascendancyName) {
    return new Set();
  }

  const keep = settle(data, graph, startNode, allocated, { weaponSets, ...(variantChoices ? { variantChoices } : {}) }, [target]);

  return new Set([...allocated].filter((id) => !keep.has(id)));
}

/** {@link weaponSetRemovalSet} for an allocation without weapon sets. Pass the build's `variantChoices` as it says. */
export function removalSet(
  graph: TreeGraph,
  startNode: number,
  allocated: ReadonlySet<number>,
  target: number,
  data: TreeData,
  variantChoices?: VariantChoices,
): Set<number> {
  return weaponSetRemovalSet(graph, startNode, allocated, {}, target, data, variantChoices);
}

/** A start roots the tree, so a click on it changes nothing, as in PoB: the class start or an ascendancy's. */
function isStart(data: TreeData, startNode: number, id: number): boolean {
  return id === startNode || !!data.nodes[id]?.isAscendancyStart;
}

/** Toggles `target` when `editable`; any other click only prunes, as PoB keeps an allocation (a stale import is cleaned on the first click). */
function toggle(
  data: TreeData,
  graph: TreeGraph,
  startNode: number,
  current: WeaponSetAllocation,
  target: number,
  mode: AllocMode,
  editable: boolean,
): WeaponSetAllocation {
  const allocated = new Set(current.allocated);

  if (editable && !isStart(data, startNode, target)) {
    if (allocated.has(target)) {
      return keepOnly(data, current, settle(data, graph, startNode, allocated, current, [target]));
    }

    const p = plan(data, graph, startNode, current, target, mode);

    if (p) {
      return apply(data, graph, startNode, p, mode);
    }
  }

  return pruneAllocation(data, startNode, current, graph);
}

/**
 * `current` cut down to what stays connected under PoB's rules (see the module doc), or `current` itself when it all
 * holds: what any click prunes first. For checking an allocation outside the editor, such as a build carried over to a
 * new patch. Unlike reachability over {@link buildTreeGraph}, which leaves other classes' starts out, it roots main-tree
 * paths at the class start a picked Pathfinder path opens. `startNode` and `graph` as for {@link toggleAllocationInMode}.
 */
export function pruneAllocation(
  data: TreeData,
  startNode: number,
  current: WeaponSetAllocation,
  graph: TreeGraph = buildTreeGraph(data, startNode, new Set(current.allocated)),
): WeaponSetAllocation {
  const allocated = new Set(current.allocated);
  const kept = settle(data, graph, startNode, allocated, current);

  const closed = Object.entries(current.variantChoices ?? {}).some(([id, pick]) => isClosedPick(data, Number(id), pick, kept));

  return kept.size === allocated.size && !closed ? current : keepOnly(data, current, kept);
}

/**
 * Toggles a main-tree node in a paint mode (0 basic, 1-3 weapon set I-III): removes an allocated one (see
 * {@link weaponSetRemovalSet}) or allocates the path to it (see {@link allocationOutcome}), tagging the new nodes with
 * the mode. Ascendancy nodes go through {@link toggleAscendancyAllocation}, which knows the active ascendancy. Pass the
 * class start as `startNode`, and a prebuilt `graph` to avoid recomputing it. The caller owns the point budget.
 */
export function toggleAllocationInMode(
  data: TreeData,
  startNode: number,
  current: WeaponSetAllocation,
  target: number,
  mode: AllocMode,
  graph: TreeGraph = buildTreeGraph(data, startNode, new Set(current.allocated)),
): WeaponSetAllocation {
  return toggle(data, graph, startNode, current, target, mode, !data.nodes[target]?.ascendancyName);
}

/**
 * {@link toggleAllocationInMode} for an allocation without weapon sets. Returns the new ids (start implicit). Pass the
 * build's `variantChoices` when it has picks: without them every allocated variant node counts as its first pick.
 */
export function toggleAllocation(
  data: TreeData,
  startNode: number,
  allocated: ReadonlySet<number>,
  target: number,
  graph: TreeGraph = buildTreeGraph(data, startNode, allocated),
  variantChoices?: VariantChoices,
): number[] {
  const current = { allocated: [...allocated], weaponSets: {}, ...(variantChoices ? { variantChoices: { ...variantChoices } } : {}) };

  return toggleAllocationInMode(data, startNode, current, target, 0, graph).allocated;
}

/**
 * Toggles a node of `ascendancy`'s panel; a node of any other ascendancy is left alone. Removing one also drops the
 * main-tree nodes that depended on it: conditional nodes it helps unlock and what Pathfinder's paths connected.
 * `mainStart` is the class start and `graph` the main-tree graph, as for {@link toggleAllocationInMode}.
 */
export function toggleAscendancyAllocation(
  data: TreeData,
  ascendancy: string,
  current: WeaponSetAllocation,
  target: number,
  mainStart: number,
  graph: TreeGraph = buildTreeGraph(data, mainStart, new Set(current.allocated)),
): WeaponSetAllocation {
  const editable = data.nodes[target]?.ascendancyName === ascendancyNodeOwner(data, ascendancy);

  return toggle(data, graph, mainStart, current, target, 0, editable);
}

/**
 * Drops every allocated node of `ascendancy` and what depended on them, as {@link toggleAscendancyAllocation} does. Called
 * with the OLD ascendancy before activating a new one. Unlike PoB, which keeps a conditional node the old ascendancy
 * unlocked (hidden, yet allocated), this drops it.
 */
export function clearAscendancyAllocation(
  data: TreeData,
  current: WeaponSetAllocation,
  ascendancy: string,
  mainStart: number,
): WeaponSetAllocation {
  const owner = ascendancyNodeOwner(data, ascendancy);
  const allocated = new Set(current.allocated);
  const removed = current.allocated.filter((id) => data.nodes[id]?.ascendancyName === owner);

  return keepOnly(data, current, settle(data, buildTreeGraph(data, mainStart, allocated), mainStart, allocated, current, removed));
}

/**
 * Picks `effect` (one of its `options`) for the variant node `node`, then prunes what the old pick rooted: a Pathfinder
 * path's main-tree nodes go when another path is picked, as PoB's `SwitchVariantNode` + rebuild does. `node` must be
 * allocated (it starts on its first pick); anything else changes nothing. `mainStart` and `graph` as for
 * {@link toggleAllocationInMode}.
 */
export function chooseVariant(
  data: TreeData,
  current: WeaponSetAllocation,
  node: number,
  effect: number,
  mainStart: number,
  graph: TreeGraph = buildTreeGraph(data, mainStart, new Set(current.allocated)),
): WeaponSetAllocation {
  const variant = data.nodes[node];

  if (
    !variant?.isMultipleChoiceVariant ||
    !variant.options?.some((option) => option.id === effect) ||
    !current.allocated.includes(node)
  ) {
    return current;
  }

  const next = { ...current, variantChoices: { ...current.variantChoices, [node]: effect } };
  // The old pick goes, so do the nodes it unlocked.
  const old = effectivePick(data, node, current.variantChoices);

  return keepOnly(data, next, settle(data, graph, mainStart, new Set(next.allocated), next, old !== effect && old !== undefined ? [old] : []));
}
