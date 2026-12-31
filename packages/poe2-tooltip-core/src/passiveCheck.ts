/** The check of a passive's and a quest reward's input: its id, and the build's pick on it, held to the tree. */

import { attributeOptions, chosenAttributeOption, questPassives, shownNode } from '@poe2-toolkit/tree-core';
import type { QuestPassive, TreeData } from '@poe2-toolkit/tree-core';

import { own } from './own.js';
import { entryOf } from './problems.js';
import type { TooltipProblem } from './problems.js';
import type { PassiveTooltipInput, TooltipNode, TooltipTree } from './types.js';

/** A passive's input that passed, as the build shows it: a pick the tree does not have is left out. */
export interface CheckedPassive<T> {
  shown: T;
  problems: TooltipProblem[];
  /** A line for each pick left out: none, unless the input has `showProblems`. */
  placeholders: string[];
}

/** The tree as tree-core takes it: of the nodes, what is asked of it here reads only what a {@link TooltipNode} has. */
const treeData = ({ nodes, classes = [], questRewards = [] }: TooltipTree): TreeData => ({ nodes, classes, questRewards }) as unknown as TreeData;

const wrongPick = (code: TooltipProblem['code'], field: 'attributeChoices' | 'variantChoices', skill: number, pick: string | number): TooltipProblem =>
  ({ severity: 'error', code, path: `allocation.${field}[${skill}]`, id: String(pick) });

function checked<T>(shown: T, problems: TooltipProblem[], showProblems = false): CheckedPassive<T> {
  return { shown, problems, placeholders: showProblems ? problems.map(({ id }) => `Invalid choice: ${id}`) : [] };
}

/** What is wrong with the build's picks on a node: one it does not offer, or one no allocated passive opens. */
function pickProblems(node: TooltipNode, tree: TreeData, { allocation }: PassiveTooltipInput): TooltipProblem[] {
  const { skill } = node;
  const attribute = allocation?.attributeChoices?.[skill];
  const pick = allocation?.variantChoices?.[skill];
  const problems: TooltipProblem[] = [];

  if (attribute !== undefined && chosenAttributeOption(tree.nodes[skill]!, { allocated: [], attributeChoices: { [skill]: attribute } }) === undefined) {
    problems.push(wrongPick('unknown-id', 'attributeChoices', skill, attribute));
  }

  if (pick !== undefined) {
    const has = (options: readonly { id: number }[] = []): boolean => options.some(({ id }) => id === pick);
    const conditional = has(node.conditionalOptions);

    // An attribute's own options are picked by `attributeChoices`.
    if (!conditional && !(node.isMultipleChoiceVariant && has(node.options))) {
      problems.push(wrongPick('unknown-id', 'variantChoices', skill, pick));
    } else if (conditional && !has(attributeOptions(tree.nodes[skill]!, allocation!.allocated))) {
      problems.push(wrongPick('locked-choice', 'variantChoices', skill, pick));
    }
  }

  return problems;
}

/**
 * A passive as the build shows it (tree-core's `shownNode`), or a notable a jewel puts in place of one of the tree's.
 *
 * @throws {TooltipInputError} without an id the tree has.
 */
export function checkNode(input: PassiveTooltipInput): CheckedPassive<TooltipNode> {
  const { id, tree, allocation, showProblems } = input;
  const jewels = own(tree.nodes, String(id)) === undefined ? tree.jewelPassives : undefined;
  const entry = entryOf<TooltipNode>(jewels ?? tree.nodes, id, 'passive');
  const data = treeData(tree);
  // Each passive a jewel puts there is a notable (Undying Hate's), which its entry does not say.
  const shown = jewels === undefined ? shownNode(data, id, allocation)! : { ...entry, isNotable: true };

  return checked(shown, pickProblems(entry, data, input), showProblems);
}

/**
 * A quest's reward as the build has it (tree-core's `questPassives`).
 *
 * @throws {TooltipInputError} without an id of a reward: one of its choices is none.
 */
export function checkQuestReward({ id, tree, allocation, showProblems }: PassiveTooltipInput): CheckedPassive<QuestPassive> {
  const rewards = Object.fromEntries(questPassives(treeData(tree), allocation).map((passive) => [passive.skill, passive]));
  const reward = entryOf(rewards, id, 'quest reward');
  const pick = allocation?.variantChoices?.[id];
  const known = pick === undefined || reward.choices.some(({ skill }) => skill === pick);

  return checked(reward, known ? [] : [wrongPick('unknown-id', 'variantChoices', id, pick)], showProblems);
}
