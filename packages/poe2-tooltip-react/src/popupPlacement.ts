/** Where a keyword popup goes so it stays on screen: below its word, moved left or above when it would overflow. */

export interface PopupPlacement {
  /** Pixels to move the popup left from the word's left edge (0 or less). */
  shiftX: number;
  /** Open above the word instead of below. */
  above: boolean;
}

/** Room kept between the popup and the edge of the window. */
export const EDGE_MARGIN = 8;

/**
 * From the popup's box as it opened (below the word, at its left edge) and the window's size. It moves left by what
 * overflows the right edge, never past the left edge, and opens above the word when it overflows the bottom and fits
 * above it.
 */
export function placePopup(
  popup: { left: number; right: number; top: number; bottom: number; height: number },
  word: { top: number },
  viewport: { width: number; height: number },
): PopupPlacement {
  const overflowRight = popup.right - (viewport.width - EDGE_MARGIN);
  const shiftX = overflowRight > 0 ? -Math.min(overflowRight, Math.max(0, popup.left - EDGE_MARGIN)) : 0;
  const above = popup.bottom > viewport.height - EDGE_MARGIN && word.top - popup.height >= EDGE_MARGIN;

  return { shiftX, above };
}
