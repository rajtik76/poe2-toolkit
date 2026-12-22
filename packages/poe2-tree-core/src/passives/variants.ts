/**
 * 1.0 variant nodes (Infernal Covenant, Lessons in War, ...): one node whose effect the player picks among
 * its {@link TreeNode.options}. As in PoB, an allocated variant node without a pick takes the first one.
 */

import type { BuildAllocation, NodeOption, TreeData, TreeNode } from '../types.js';

/** Node id -> skill id of the picked variant effect. */
export type VariantChoices = Readonly<Record<number, number>>;

/** PoB's `AlternateClassStart` mod: the stat a Pathfinder path grants. */
const ALTERNATE_CLASS_START = /^can allocate passive skills from the (.+)'s starting point$/i;

/**
 * The variant a variant node shows: the picked one, else the first while the node is allocated (PoB picks it on
 * allocation), else none, so an unallocated node shows itself.
 */
export function chosenVariantOption(
  node: TreeNode,
  choices: VariantChoices | undefined,
  allocated: boolean,
): NodeOption | undefined {
  if (!node.isMultipleChoiceVariant || !node.options?.length) {
    return undefined;
  }

  const choice = choices?.[node.skill];

  return node.options.find((option) => option.id === choice) ?? (allocated ? node.options[0] : undefined);
}

/** An allocated node's stat lines: a variant node's pick (else its first option), any other node its own. */
export function effectiveStats(node: TreeNode, choices: VariantChoices | undefined): string[] {
  return chosenVariantOption(node, choices, true)?.stats ?? node.stats;
}

/** The effective stat lines of the allocated nodes (each counted once), a multi-line stat split into its lines and trimmed. */
export function effectiveStatLines(data: TreeData, allocated: Iterable<number>, choices?: VariantChoices): string[] {
  return [...new Set(allocated)]
    .flatMap((id) => {
      const node = data.nodes[id];

      return node ? effectiveStats(node, choices).flatMap((stat) => stat.split('\n')) : [];
    })
    .map((line) => line.trim());
}

/** The skill id an allocated variant node counts as: its pick, else its first option. Undefined for any other node. */
export function effectivePick(data: TreeData, id: number, choices: VariantChoices | undefined): number | undefined {
  const node = data.nodes[id];

  return node ? chosenVariantOption(node, choices, true)?.id : undefined;
}

/**
 * `allocated` plus the effective pick of each of its variant nodes: what an unlock constraint checks, since 1.0 gates
 * nodes behind a pick (Lessons in War's conduits unlock on Redblade, Mutewind or Brinerot, not on the node itself).
 */
export function withVariantPicks(data: TreeData, allocated: Iterable<number>, choices: VariantChoices | undefined): Set<number> {
  const ids = new Set(allocated);

  for (const id of [...ids]) {
    const pick = effectivePick(data, id, choices);

    if (pick !== undefined) {
      ids.add(pick);
    }
  }

  return ids;
}

/** {@link chosenVariantOption} for a node of `allocation`. */
export function allocatedVariantOption(node: TreeNode, allocation: BuildAllocation | undefined): NodeOption | undefined {
  return chosenVariantOption(node, allocation?.variantChoices, !!allocation?.allocated.includes(node.skill));
}

/** Whether two nodes of the data are linked, in either direction. */
function linked(data: TreeData, a: number, b: number): boolean {
  return [[a, b], [b, a]].some(([from, to]) => data.nodes[from!]!.connections.some((conn) => conn.id === to));
}

/**
 * The nodes that were variants and became the parent of a pick-one set, each with the pick it took unpicked: the first
 * of its variant effects then. Pathfinder's Path Seeker (16433) until 1.0.0.4, its first effect the Sorceress's path
 * (12795). The data it changed in no longer says which was first, so the old order is kept here.
 */
const FORMER_FIRST_PICK: Readonly<Record<number, number>> = { 16433: 12795 };

/**
 * An allocation saved against data where a node was a variant, read against data where that node became the parent of
 * a pick-one set instead. Pathfinder's Path Seeker changed so in 1.0.0.5: its paths, once its variant effects, are now
 * nodes of their own (`isMultipleChoiceOption`) linked to it, and a build allocates the path it takes. A pick stored for
 * such a node is replaced by its path allocated, when the node is allocated and no other option of it is; the pick goes
 * either way. Such a node allocated with no pick and no option took its first variant effect ({@link FORMER_FIRST_PICK}),
 * which is allocated likewise. Picks of nodes that are still variants, or that the data cannot place, stay. Returns
 * `allocation` itself when nothing changes.
 */
export function migrateVariantChoices<T extends Pick<BuildAllocation, 'allocated' | 'variantChoices'>>(data: TreeData, allocation: T): T {
  const stored = Object.entries(allocation.variantChoices ?? {}).map(([node, pick]) => [Number(node), pick] as const);
  const unpicked = Object.entries(FORMER_FIRST_PICK)
    .map(([node, pick]) => [Number(node), pick] as const)
    .filter(([node]) => allocation.allocated.includes(node) && !stored.some(([picked]) => picked === node));
  const picks = [...stored, ...unpicked];
  const moved = picks.filter(
    ([node, pick]) =>
      data.nodes[node]?.isMultipleChoice === true &&
      data.nodes[pick]?.isMultipleChoiceOption === true &&
      linked(data, node, pick),
  );

  if (moved.length === 0) {
    return allocation;
  }

  const allocated = new Set(allocation.allocated);

  for (const [node, pick] of moved) {
    const taken = [...allocated].some((id) => id !== node && data.nodes[id]?.isMultipleChoiceOption && linked(data, node, id));

    if (allocated.has(node) && !taken) {
      allocated.add(pick);
    }
  }

  const gone = new Set(moved.map(([node]) => node));
  const variantChoices = Object.fromEntries(stored.filter(([node]) => !gone.has(node)));

  return { ...allocation, allocated: [...allocated], variantChoices };
}

/**
 * Class starts the allocated nodes open to pathing ("Can Allocate Passive Skills from the Warrior's starting point"),
 * read off each node's effective stats: a variant node's pick, else its own lines.
 */
export function alternateClassStarts(data: TreeData, allocated: Iterable<number>, choices: VariantChoices | undefined): number[] {
  const starts = new Set<number>();

  for (const id of allocated) {
    const node = data.nodes[id];

    if (!node) {
      continue;
    }

    for (const line of effectiveStats(node, choices)) {
      const className = ALTERNATE_CLASS_START.exec(line.trim())?.[1];
      const start = data.classes.find((cls) => cls.name.toLowerCase() === className?.toLowerCase())?.startNode;

      if (start !== undefined) {
        starts.add(start);
      }
    }
  }

  return [...starts];
}
