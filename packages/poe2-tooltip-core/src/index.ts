/** `@poe2-toolkit/tooltip-core`: the game's tooltips as data. One call gives the text, its colours and its art; no DOM. */

export type {
  AnointmentItem,
  AugmentSocket,
  GemArt,
  HeaderArt,
  ItemFrame,
  Keyword,
  Line,
  PassiveFrame,
  SectionStyle,
  Span,
  SupportBoxArt,
  Tooltip,
  TooltipArt,
  TooltipAugment,
  TooltipData,
  TooltipGem,
  TooltipGemRequirement,
  TooltipGemScaling,
  TooltipGrantedSkill,
  TooltipInput,
  TooltipNode,
  TooltipPanel,
  TooltipPanelRow,
  TooltipRangeNumber,
  TooltipSkill,
  TooltipSkillLevel,
  TooltipSkillRange,
  TooltipSupportPanel,
  TooltipSupportRequirement,
  TooltipSupportRow,
  TooltipTab,
  TooltipWeaponRequirement,
} from './types.js';
export type { TooltipString } from './strings.js';

export { buildTooltip, NODE_FRAMES } from './buildTooltip.js';
export { TOOLTIP_COLOURS } from './colours.js';
export { markupInline, markupLines } from './markup.js';
export { clientString, hasClientString, TOOLTIP_STRINGS } from './strings.js';
