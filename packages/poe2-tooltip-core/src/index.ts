/** `@poe2-toolkit/tooltip-core`: the game's tooltips as data. One call gives the text, its colours and its art; no DOM. */

export type {
  AnointmentItem,
  HeaderArt,
  Keyword,
  Line,
  PassiveFrame,
  Span,
  Tooltip,
  TooltipArt,
  TooltipData,
  TooltipInput,
  TooltipNode,
} from './types.js';

export { buildTooltip, NODE_FRAMES, TOOLTIP_COLOURS } from './buildTooltip.js';
export { markupLines } from './markup.js';
