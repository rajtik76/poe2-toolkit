/**
 * The tooltips of a passive and of a quest's reward. The layout follows the game: which header a node kind draws, which
 * colour each part is in. The game's client decides these, not its data, so they are set here and checked against the game.
 */

import { chosenVariantOption, classifyNode } from '@poe2-toolkit/tree-core';
import type { NodeKind, QuestPassive, QuestReward, TreeNode } from '@poe2-toolkit/tree-core';

import { TOOLTIP_COLOURS } from './colours.js';
import { markupLines } from './markup.js';
import type { MarkupData } from './markup.js';
import { own } from './own.js';
import { checkNode, checkQuestReward } from './passiveCheck.js';
import type { CheckedPassive } from './passiveCheck.js';
import { withProblems } from './problems.js';
import { clientString, hasClientString } from './strings.js';
import type { Line, PassiveFrame, PassiveTooltipInput, Tooltip, TooltipData, TooltipNode, TooltipOption, TooltipOptions } from './types.js';

/**
 * The header each node kind draws, as `PassiveSkillTreeNodeFrameArt.Header` has it for the kind's frame: normal, notable,
 * keystone and jewel sockets have art of their own, an ascendancy node draws the notable or the normal header (checked in
 * game too). The table has no row for a mastery, an attribute or a class start: they draw the normal one.
 */
export const NODE_FRAMES: Readonly<Record<NodeKind, PassiveFrame>> = {
  normal: 'normal',
  notable: 'notable',
  keystone: 'keystone',
  mastery: 'normal',
  jewel: 'jewel',
  attribute: 'normal',
  classStart: 'normal',
  ascendancyStart: 'normal',
  ascendancyNormal: 'normal',
  ascendancyNotable: 'notable',
};

function statLines(node: Pick<QuestReward, 'stats' | 'statsMarkup'>, colour: string, data: TooltipData): Line[] {
  return (node.statsMarkup ?? node.stats).flatMap((stat) => markupLines(stat, colour, data));
}

/** Numbered options to pick one of, the picked one lit. */
function optionRows(choices: readonly Pick<QuestReward, 'stats' | 'statsMarkup'>[], picked: number, data: TooltipData): TooltipOptions {
  const items = choices.map((choice, index): TooltipOption => ({
    number: index + 1,
    picked: index === picked,
    lines: statLines(choice, index === picked ? TOOLTIP_COLOURS.nodeStats : TOOLTIP_COLOURS.optionUnpicked, data),
  }));

  return { items, ...(data.art.options ? { art: data.art.options } : {}) };
}

/**
 * An Atlas passive's with a choice: its own lines, then all its options, as the game shows it. An allocated one has
 * the name of its option ("Divined Blessing: Seeking Shrine"), which is lit.
 */
function drawnAtlasChoice(node: TooltipNode, { allocation }: PassiveTooltipInput, data: TooltipData): Tooltip {
  const isAllocated = allocation?.allocated.includes(node.skill) ?? false;
  const picked = isAllocated ? chosenVariantOption(node as TreeNode, allocation!.variantChoices, true) : undefined;
  const tooltip = drawnNode(picked ? { ...node, nameMarkup: picked.name } : node, data);
  // Tooltip data from before the Atlas lacks the text: the options are then listed without it.
  const hint = hasClientString('reselectOption', data) ? [markupLines(clientString('reselectOption', data), TOOLTIP_COLOURS.optionsHint, data, { italic: true })] : [];

  return {
    ...tooltip,
    sections: [...tooltip.sections, ...hint],
    sectionStyles: [...tooltip.sections.map(() => ({ align: 'left' as const })), ...hint.map(() => ({ align: 'center' as const }))],
    options: optionRows(node.options!, node.options!.findIndex((option) => option === picked), data),
  };
}

/**
 * A quest reward's: that of a small passive, and one with choices has them all as numbered options, named by the picked
 * one ("Venom Draught of the Veil"), as in the game. The game has "???" for one not found yet, which a build does not tell.
 */
function drawnReward({ reward, choices, picked }: QuestPassive, data: TooltipData): Tooltip {
  if (choices.length === 0) {
    return drawnNode(reward, data);
  }

  return {
    ...drawnNode({ ...(picked ?? reward), stats: [], statsMarkup: [] }, data),
    sections: [markupLines(clientString('selectOption', data), TOOLTIP_COLOURS.optionsHint, data, { italic: true })],
    sectionStyles: [{ align: 'center' }],
    options: optionRows(choices, choices.findIndex(({ skill }) => skill === picked?.skill), data),
  };
}

/** The tooltip of a passive as the build shows it. */
function drawnNode(node: TooltipNode, data: TooltipData): Tooltip {
  const frame = NODE_FRAMES[classifyNode(node)];
  const stats = statLines(node, TOOLTIP_COLOURS.nodeStats, data);
  const flavour = node.flavourText ? markupLines(node.flavourText, TOOLTIP_COLOURS.nodeFlavour, data, { italic: true }) : [];

  return {
    frame,
    header: data.art.passive.headers[frame],
    title: markupLines(node.nameMarkup ?? node.name, TOOLTIP_COLOURS.nodeTitle, data).flat(),
    sections: [stats, flavour].filter((section) => section.length > 0),
    anointment: (node.recipe ?? []).flatMap((name) => (Object.hasOwn(data.anointments, name) ? [data.anointments[name]!] : [])),
    align: 'left',
  };
}

/** The tooltip with a section of the placeholders under it, where there are some. */
function withPlaceholders(tooltip: Tooltip, placeholders: readonly string[]): Tooltip {
  const { sections, sectionStyles } = tooltip;

  return placeholders.length === 0
    ? tooltip
    : {
      ...tooltip,
      sections: [...sections, placeholders.map((text) => [{ text, colour: TOOLTIP_COLOURS.nodeStats }])],
      ...(sectionStyles && { sectionStyles: [...sectionStyles, { align: 'center' }] }),
    };
}

const drawn = <T>({ shown, problems, placeholders }: CheckedPassive<T>, draw: (shown: T, data: TooltipData) => Tooltip, data: TooltipData): Tooltip =>
  withProblems(problems, () => withPlaceholders(draw(shown, data), placeholders));

/** @throws {TooltipInputError} for an id the tree does not have. */
export function nodeTooltip(input: PassiveTooltipInput, data: TooltipData): Tooltip {
  const passed = checkNode(input);
  const node = own(input.tree.nodes, String(input.id));

  if (node?.atlasTree === undefined) {
    return drawn(passed, drawnNode, data);
  }

  const withItems: MarkupData = { ...data, linkedItems: data.keywordItems };

  // On the character's tree a passive with a choice shows its pick alone, as an importer names it.
  const tooltip = node.isMultipleChoiceVariant
    ? drawn({ ...passed, shown: node }, (shown) => drawnAtlasChoice(shown, input, withItems), withItems)
    : drawn(passed, drawnNode, withItems);
  const { allocation } = input;

  // Without an allocation nobody asked what is allocated; tooltip data from before the line lacks its text.
  return allocation && !allocation.allocated.includes(node.skill) && hasClientString('unallocated', data)
    ? { ...tooltip, foot: markupLines(clientString('unallocated', data), TOOLTIP_COLOURS.unallocated, data) }
    : tooltip;
}

/** @throws {TooltipInputError} for an id that is no quest reward of the tree, and without a game text its choices need. */
export function questRewardTooltip(input: PassiveTooltipInput, data: TooltipData): Tooltip {
  return drawn(checkQuestReward(input), drawnReward, data);
}
