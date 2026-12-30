import { attributeOptions, chooseAttribute } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, NodeOption, TreeData } from '@poe2-toolkit/tree-core';

/** The options to try on an attribute node: Str/Dex/Int, and the ones a passive of the picked ascendancy opens. None for any other node. */
export function attributePicksFor(data: TreeData, node: number, ascendId: string | undefined): NodeOption[] {
  const target = data.nodes[node];
  const passives = Object.values(data.nodes).filter(({ ascendancyName }) => ascendancyName !== undefined && ascendancyName === ascendId);

  return target ? attributeOptions(target, passives.map(({ skill }) => skill)) : [];
}

/** The build with `option` picked for `node`, which it allocates with the passives the option needs; as it was for an option not on offer. */
export function withAttributePick(data: TreeData, allocation: BuildAllocation, node: number, option: number | null): BuildAllocation {
  if (option === null || !attributePicksFor(data, node, allocation.ascendId).some(({ id }) => id === option)) {
    return allocation;
  }

  const unlockNodes = data.nodes[node]!.conditionalOptions?.find(({ id }) => id === option)?.unlockNodes ?? [];

  return chooseAttribute(data, { ...allocation, allocated: [...allocation.allocated, node, ...unlockNodes] }, node, option);
}
