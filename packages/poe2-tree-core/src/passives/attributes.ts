/**
 * What a generic +attribute node grants: Strength, Dexterity or Intelligence, or an option a passive opens (the
 * Pathfinder's Traveller's Wisdom: Damage, Defences, Cost Efficiency).
 */

import type { AttributeChoice, BuildAllocation, ConditionalOption, NodeOption, TreeData, TreeNode } from '../types.js';

const ATTRIBUTE_OPTION_NAME: Readonly<Record<AttributeChoice, string>> = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' };

/** What a build stores of its attribute nodes' picks. */
export type AttributePicks = Pick<BuildAllocation, 'allocated' | 'attributeChoices' | 'variantChoices'>;

function isOpen({ unlockNodes }: ConditionalOption, allocated: ReadonlySet<number>): boolean {
  return unlockNodes.every((id) => allocated.has(id));
}

/** The options an attribute node may take with these nodes allocated: Str/Dex/Int, then the ones a passive opens. None for any other node. */
export function attributeOptions(node: TreeNode, allocated: Iterable<number>): NodeOption[] {
  if (!node.isAttribute) {
    return [];
  }

  const ids = new Set(allocated);

  return [...(node.options ?? []), ...(node.conditionalOptions ?? []).filter((option) => isOpen(option, ids))];
}

/** The option a build picked for an attribute node, if any: one a passive opens while it is open, else its Str/Dex/Int. */
export function chosenAttributeOption(node: TreeNode, allocation: BuildAllocation | undefined): NodeOption | undefined {
  if (!node.isAttribute || !allocation) {
    return undefined;
  }

  const pick = allocation.variantChoices?.[node.skill];
  const extra = pick === undefined ? undefined : node.conditionalOptions?.find((option) => option.id === pick);

  if (extra && isOpen(extra, new Set(allocation.allocated))) {
    return extra;
  }

  const choice = allocation.attributeChoices?.[node.skill];

  return choice && node.options?.find((option) => option.name === ATTRIBUTE_OPTION_NAME[choice]);
}

/**
 * Picks `option`, one of {@link attributeOptions}, for the attribute node `node`: Str/Dex/Int goes to `attributeChoices`,
 * an option a passive opens to `variantChoices`, and the node's other pick goes. Returns `allocation` itself for a node
 * that is not allocated or an option it may not take.
 */
export function chooseAttribute<T extends AttributePicks>(data: TreeData, allocation: T, node: number, option: number): T {
  const target = data.nodes[node];
  const picked = target && allocation.allocated.includes(node) ? attributeOptions(target, allocation.allocated).find(({ id }) => id === option) : undefined;

  if (!picked) {
    return allocation;
  }

  const attribute = (Object.keys(ATTRIBUTE_OPTION_NAME) as AttributeChoice[]).find((key) => target?.options?.includes(picked) && ATTRIBUTE_OPTION_NAME[key] === picked.name);
  const attributeChoices = { ...allocation.attributeChoices };
  const variantChoices = { ...allocation.variantChoices };

  delete attributeChoices[node];
  delete variantChoices[node];

  if (attribute) {
    attributeChoices[node] = attribute;
  } else {
    variantChoices[node] = option;
  }

  return { ...allocation, attributeChoices, variantChoices };
}

/** Whether the pick stored for `node` is an attribute option its passive no longer opens: it goes with that passive. */
export function isClosedPick(data: TreeData, node: number, pick: number, allocated: ReadonlySet<number>): boolean {
  const option = data.nodes[node]?.conditionalOptions?.find(({ id }) => id === pick);

  return option !== undefined && !isOpen(option, allocated);
}
