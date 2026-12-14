/** `@poe2-toolkit/tooltip-core`: the game's tooltips as data. One call gives the text, its colours and its art; no DOM. */

export type {
  AnointmentItem,
  GemArt,
  HeaderArt,
  Keyword,
  Line,
  PassiveFrame,
  SectionStyle,
  Span,
  Tooltip,
  TooltipArt,
  TooltipData,
  TooltipGem,
  TooltipGemRequirement,
  TooltipGemScaling,
  TooltipGrantedSkill,
  TooltipInput,
  TooltipNode,
  TooltipRangeNumber,
  TooltipSkill,
  TooltipSkillLevel,
  TooltipSkillRange,
  TooltipTab,
  TooltipWeaponRequirement,
} from './types.js';
export type { TooltipString } from './strings.js';

export { buildTooltip, NODE_FRAMES } from './buildTooltip.js';
export { TOOLTIP_COLOURS } from './colours.js';
export { markupLines } from './markup.js';
export { clientString, TOOLTIP_STRINGS } from './strings.js';
