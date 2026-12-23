/**
 * What a node shows under a build: a class or ascendancy override, then an attribute or variant pick. Geometry and kind
 * flags always stay the base node's.
 */

import type { BuildAllocation, NodeOption, TreeData, TreeNode } from '../types.js';
import { activeOverrides } from './ascendancy.js';
import { allocatedVariantOption } from './variants.js';

const ATTRIBUTE_OPTION_NAME = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' } as const;

/** The attribute option a build assigned to a generic +attribute node, if any. */
export function chosenAttributeOption(node: TreeNode, allocation: BuildAllocation | undefined): NodeOption | undefined {
  if (!node.isAttribute || !node.options) {
    return undefined;
  }

  const choice = allocation?.attributeChoices?.[node.skill];

  if (!choice) {
    return undefined;
  }

  const wanted = ATTRIBUTE_OPTION_NAME[choice];

  return node.options.find((option) => option.name === wanted);
}

/**
 * `node` showing `source`'s name and stat lines: their marked-up forms, the skill it grants, its flavour text and its anointment recipe go
 * with them, or none when it has none.
 */
function withText(node: TreeNode, source: TreeNode | NodeOption): TreeNode {
  const shown: TreeNode = { ...node, name: source.name, stats: source.stats };
  const nameMarkup = 'nameMarkup' in source ? source.nameMarkup : undefined;
  const recipe = 'recipe' in source ? source.recipe : undefined;

  if (source.flavourText) {
    shown.flavourText = source.flavourText;
  } else {
    delete shown.flavourText;
  }

  if (nameMarkup) {
    shown.nameMarkup = nameMarkup;
  } else {
    delete shown.nameMarkup;
  }

  if (recipe) {
    shown.recipe = recipe;
  } else {
    delete shown.recipe;
  }

  if (source.statsMarkup) {
    shown.statsMarkup = source.statsMarkup;
  } else {
    delete shown.statsMarkup;
  }

  if (source.statIds) {
    shown.statIds = source.statIds;
  } else {
    delete shown.statIds;
  }

  if (source.grantedSkill) {
    shown.grantedSkill = source.grantedSkill;
  } else {
    delete shown.grantedSkill;
  }

  return shown;
}

function withOverride(data: TreeData, node: TreeNode, target: number | undefined): TreeNode {
  const override = target !== undefined ? data.nodes[target] : undefined;

  if (!override) {
    return node;
  }

  // Normalisation fills a missing icon with '': keep the base node's then, or the renderer finds no sprite.
  return { ...withText(node, override), icon: override.icon || node.icon };
}

/** The node a class (or the active ascendancy over the nodes it plays on) shows at this position: the override's name/stats/icon replace the base's, geometry and kind flags stay. */
export function classOverrideNode(
  data: TreeData,
  classId: number | null | undefined,
  node: TreeNode,
  ascendId?: string | null,
): TreeNode {
  return withOverride(data, node, activeOverrides(data, classId, ascendId)(node.skill));
}

/** {@link shownNode} for many nodes of one build: resolves the build's overrides once. */
export function nodeShower(data: TreeData, allocation: BuildAllocation | undefined): (node: TreeNode) => TreeNode {
  const overrideOf = activeOverrides(data, allocation?.classId, allocation?.ascendId);

  return (node) => {
    const shown = withOverride(data, node, overrideOf(node.skill));
    // A pick wins over the override. A node is either an attribute node or a variant node, never both.
    const pick = chosenAttributeOption(node, allocation) ?? allocatedVariantOption(node, allocation);

    return pick ? { ...withText(shown, pick), icon: pick.icon || shown.icon } : shown;
  };
}

/**
 * The node a build shows at `skill`: the class or ascendancy override (`classId`, `ascendId`), then the Str/Dex/Int
 * pick of an attribute node or the pick of an allocated variant node. Without an allocation, the base node.
 * `undefined` for an unknown id.
 */
export function shownNode(data: TreeData, skill: number, allocation?: BuildAllocation): TreeNode | undefined {
  const node = data.nodes[skill];

  return node ? nodeShower(data, allocation)(node) : undefined;
}

/** Nodes that only ever appear as some class's or ascendancy's override of another node. They are never drawn themselves. */
export function overrideTargetIds(data: TreeData): Set<number> {
  const targets = new Set<number>();

  for (const cls of data.classes) {
    for (const pairs of [cls.overridePairs, ...cls.ascendancies.map((asc) => asc.overridePairs)]) {
      for (const target of Object.values(pairs ?? {})) {
        targets.add(target);
      }
    }
  }

  return targets;
}
