/** Builds a tooltip from what it is given, or only checks that. */

import { augmentTooltip } from './augmentTooltip.js';
import { TOOLTIP_COLOURS } from './colours.js';
import { gemTooltip } from './gemTooltip.js';
import { itemTooltip } from './itemTooltip.js';
import { markupLines } from './markup.js';
import { nodeTooltip, questRewardTooltip } from './passiveTooltip.js';
import { entryOf, TooltipInputError } from './problems.js';
import type { TooltipProblem } from './problems.js';
import { resolveItem } from './resolvedItem.js';
import type { Tooltip, TooltipData, TooltipInput } from './types.js';

/**
 * The tooltip for a passive tree node, a quest's passive, a gem, an augment, an item or a keyword popup. A linked word in it carries the key of its popup
 * ({@link Span.keyword}): `buildTooltip({ kind: 'keyword', id })` builds that one the same way.
 *
 * @throws {TooltipInputError} when the data has nothing under the tooltip's own id, when a gem's or an augment's tooltip, or that of a quest reward with choices, needs a game text
 * `data.strings` lacks, when a gem's corruption changes its level to one its data lacks, when an augment's or an item's needs a frame `data.frames` lacks, or when an item gives a mod
 * values without the `descriptions` to render them. For an item the error is a {@link TooltipInputError}, its reasons in `problems`; a mod or a skill of
 * the item that fails throws nothing: it is left out, and listed in {@link Tooltip.problems}.
 */
export function buildTooltip(input: TooltipInput, data: TooltipData): Tooltip {
  switch (input.kind) {
    case 'node':
      return nodeTooltip(input, data);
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

function keywordTooltip(id: string, data: TooltipData): Tooltip {
  const keyword = entryOf(data.keywords, id, 'keyword popup');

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
