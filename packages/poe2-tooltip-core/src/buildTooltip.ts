/**
 * Builds a tooltip from what it is given. The layout follows the game: which header a node kind draws, which colour each
 * part is in. The game's client decides these, not its data, so they are set here and checked against the game.
 */

import { classifyNode } from '@poe2-toolkit/tree-core';
import type { NodeKind } from '@poe2-toolkit/tree-core';

import { augmentTooltip } from './augmentTooltip.js';
import { TOOLTIP_COLOURS } from './colours.js';
import { gemTooltip } from './gemTooltip.js';
import { itemTooltip } from './itemTooltip.js';
import { markupLines } from './markup.js';
import { TooltipInputError } from './problems.js';
import type { TooltipProblem } from './problems.js';
import { resolveItem } from './resolvedItem.js';
import { clientString } from './strings.js';
import type { Line, PassiveFrame, Tooltip, TooltipData, TooltipInput, TooltipNode, TooltipOption, TooltipQuestReward } from './types.js';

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


/**
 * The tooltip for a passive tree node, a quest's passive, a gem, an augment, an item or a keyword popup. A linked word in it carries the key of its popup
 * ({@link Span.keyword}): `buildTooltip({ kind: 'keyword', id })` builds that one the same way.
 *
 * @throws when a keyword id is not in `data.keywords`, when a gem's or an augment's tooltip, or that of a quest reward with choices, needs a game text
 * `data.strings` lacks, when a gem's corruption changes its level to one its data lacks, when an augment's or an item's needs a frame `data.frames` lacks, or when an item gives a mod
 * values without the `descriptions` to render them. For an item the error is a {@link TooltipInputError}, its reasons in `problems`; a mod or a skill of
 * the item that fails throws nothing: it is left out, and listed in {@link Tooltip.problems}.
 */
export function buildTooltip(input: TooltipInput, data: TooltipData): Tooltip {
  switch (input.kind) {
    case 'node':
      return nodeTooltip(input.node, data);
    case 'questReward':
      return questRewardTooltip(input, data);
    case 'gem':
      return gemTooltip(input, data);
    case 'augment':
      return augmentTooltip(input, data);
    case 'item':
      return itemTooltip(resolveItem(input), data);
    default:
      return keywordTooltip(input.id, data);
  }
}

function statLines(node: Pick<TooltipNode, 'stats' | 'statsMarkup'>, colour: string, data: TooltipData): Line[] {
  return (node.statsMarkup ?? node.stats).flatMap((stat) => markupLines(stat, colour, data));
}

/**
 * A quest reward's: that of a small passive, and one with choices has them all as numbered options, named by the picked
 * one ("Venom Draught of the Veil"), as in the game. The game has "???" for one not found yet, which a build does not tell.
 */
function questRewardTooltip({ reward, choices = [], picked }: Extract<TooltipInput, { kind: 'questReward' }>, data: TooltipData): Tooltip {
  if (choices.length === 0) {
    return nodeTooltip(reward, data);
  }

  const item = (choice: TooltipQuestReward, index: number): TooltipOption => {
    const isPicked = choice.skill === picked?.skill;

    return { number: index + 1, picked: isPicked, lines: statLines(choice, isPicked ? TOOLTIP_COLOURS.nodeStats : TOOLTIP_COLOURS.optionUnpicked, data) };
  };

  return {
    ...nodeTooltip({ ...(picked ?? reward), stats: [], statsMarkup: [] }, data),
    sections: [markupLines(clientString('selectOption', data), TOOLTIP_COLOURS.optionsHint, data, { italic: true })],
    sectionStyles: [{ align: 'center' }],
    options: { items: choices.map(item), ...(data.art.options ? { art: data.art.options } : {}) },
  };
}

function nodeTooltip(node: TooltipNode, data: TooltipData): Tooltip {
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

function keywordTooltip(id: string, data: TooltipData): Tooltip {
  if (!Object.hasOwn(data.keywords, id)) {
    throw new TooltipInputError(`no keyword popup "${id}"`, [{ severity: 'error', code: 'unknown-id', path: 'id', id }]);
  }

  const keyword = data.keywords[id]!;

  return {
    frame: null,
    header: null,
    title: [{ text: keyword.term, colour: TOOLTIP_COLOURS.keywordTitle }],
    sections: [markupLines(keyword.definition, TOOLTIP_COLOURS.keywordText, data)],
    anointment: [],
    align: 'center',
  };
}

/** Whether a tooltip can be built, and what is wrong or not certain about its input. */
export interface TooltipCheck {
  canBuild: boolean;
  problems: readonly TooltipProblem[];
}

/**
 * Checks a tooltip's input without drawing it. `canBuild` is whether {@link buildTooltip} gives one: what of an item, a gem
 * or an augment fails is only left out of it, unless there is nothing to draw without it (an unknown id of the tooltip's
 * own, data that lacks what it reads). `problems` are those the tooltip has, or where there is none, the error's.
 */
export function checkTooltip(input: TooltipInput, data: TooltipData): TooltipCheck {
  try {
    return { canBuild: true, problems: buildTooltip(input, data).problems ?? [] };
  } catch (error) {
    if (error instanceof TooltipInputError) {
      return { canBuild: false, problems: error.problems };
    }

    throw error;
  }
}
