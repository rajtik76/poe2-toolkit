/** The line of a corrupted item or gem. */

import { TOOLTIP_COLOURS } from './colours.js';
import { markupInline } from './markup.js';
import { clientString } from './strings.js';
import type { Line, TooltipData } from './types.js';

/** "Corrupted", or "Twice Corrupted" for one corrupted a second time, the keyword linked; none for one that is neither. */
export function corruptedLines({ corrupted, twiceCorrupted }: { corrupted?: boolean | undefined; twiceCorrupted?: boolean | undefined }, data: TooltipData): Line[] {
  if (!corrupted && !twiceCorrupted) {
    return [];
  }

  return [markupInline(clientString(twiceCorrupted ? 'twiceCorrupted' : 'corrupted', data), TOOLTIP_COLOURS.itemCorrupted, data)];
}
