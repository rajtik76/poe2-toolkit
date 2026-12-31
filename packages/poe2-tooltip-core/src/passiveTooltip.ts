/**
 * The tooltips of a passive and of a quest's reward. The layout follows the game: which header a node kind draws, which
 * colour each part is in. The game's client decides these, not its data, so they are set here and checked against the game.
 */

import { classifyNode } from '@poe2-toolkit/tree-core';
import type { NodeKind, QuestPassive, QuestReward } from '@poe2-toolkit/tree-core';

import { TOOLTIP_COLOURS } from './colours.js';
import { markupLines } from './markup.js';
import { checkNode, checkQuestReward } from './passiveCheck.js';
import type { CheckedPassive } from './passiveCheck.js';
import { withProblems } from './problems.js';
import { clientString } from './strings.js';
import type { Line, PassiveFrame, PassiveTooltipInput, Tooltip, TooltipData, TooltipNode, TooltipOption } from './types.js';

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

/**
 * A quest reward's: that of a small passive, and one with choices has them all as numbered options, named by the picked
 * one ("Venom Draught of the Veil"), as in the game. The game has "???" for one not found yet, which a build does not tell.
 */
function drawnReward({ reward, choices, picked }: QuestPassive, data: TooltipData): Tooltip {
  if (choices.length === 0) {
    return drawnNode(reward, data);
  }

  const item = (choice: QuestReward, index: number): TooltipOption => {
    const isPicked = choice.skill === picked?.skill;

    return { number: index + 1, picked: isPicked, lines: statLines(choice, isPicked ? TOOLTIP_COLOURS.nodeStats : TOOLTIP_COLOURS.optionUnpicked, data) };
  };

  return {
    ...drawnNode({ ...(picked ?? reward), stats: [], statsMarkup: [] }, data),
    sections: [markupLines(clientString('selectOption', data), TOOLTIP_COLOURS.optionsHint, data, { italic: true })],
    sectionStyles: [{ align: 'center' }],
    options: { items: choices.map(item), ...(data.art.options ? { art: data.art.options } : {}) },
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
  return drawn(checkNode(input), drawnNode, data);
}

/** @throws {TooltipInputError} for an id that is no quest reward of the tree, and without a game text its choices need. */
export function questRewardTooltip(input: PassiveTooltipInput, data: TooltipData): Tooltip {
  return drawn(checkQuestReward(input), drawnReward, data);
}
