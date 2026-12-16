/** A tooltip's "Label: value" row, shared by the kinds that draw one. */

import { markupInline } from './markup.js';
import type { Line, TooltipData } from './types.js';

/** "Label: value", the label in `labelColour`, the value in `valueColour`, each with its keyword links. */
export function labelledRow(label: string, value: string, labelColour: string, valueColour: string, data: TooltipData): Line {
  return [...markupInline(label, labelColour, data), ...markupInline(value, valueColour, data)];
}
