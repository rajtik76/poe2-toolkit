/**
 * 1.0 variant nodes (Pathfinder's "Path Seeker", Infernal Covenant, ...): one node whose effect the player picks among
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
