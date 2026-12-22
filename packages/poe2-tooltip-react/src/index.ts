/** `@poe2-toolkit/tooltip-react`: draws what `@poe2-toolkit/tooltip-core` built. No layout of its own beyond the tooltip. */

export { POPUP_CLOSE_DELAY, spanColour, TooltipText, TooltipView } from './TooltipView.js';
export type { GemPopup, TooltipTextProps, TooltipViewProps } from './TooltipView.js';
export { clipBounds, EDGE_MARGIN } from './popupPlacement.js';
export type { Bounds } from './popupPlacement.js';
export { useTooltipPin } from './useTooltipPin.js';
export type { TooltipPin } from './useTooltipPin.js';
export { placeTooltip, useHoverTooltip } from './useHoverTooltip.js';
export type { HoverTooltip, HoverTooltipLook, HoverTooltipOptions, HoverTooltipProps, Rect } from './useHoverTooltip.js';
