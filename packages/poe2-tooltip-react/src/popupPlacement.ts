/**
 * Where a keyword popup goes so it stays in view: below its word, moved left, narrowed or opened above when it would
 * leave the area it can be seen in. That area is the window less the app's insets, cut down by every ancestor that clips its content
 * (`overflow` other than visible): a tooltip in a scrolling panel keeps its popups inside the panel.
 */

export interface PopupPlacement {
  /** Pixels to move the popup left from the word's left edge (0 or less). */
  shiftX: number;
  /** Open above the word instead of below. */
  above: boolean;
  /** A width the popup is held to when the area is narrower than the popup; none otherwise. */
  maxWidth?: number;
}

/** A box in window coordinates. */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Room kept between the popup and the edge of the area. */
export const EDGE_MARGIN = 8;

const CLIPPING = /(hidden|auto|scroll|clip)/;

/**
 * What the app's own bars take of the window (`--poe2-tooltip-inset-top`, `-bottom`), in pixels. A custom property is
 * computed as the text it was set to, `calc(3rem + 4px)`: a real one, which moves nothing here, has the browser work it out.
 * With no transition meanwhile: under the app's `transition: all` it would still be at its old value.
 */
function inset(element: Element, side: 'top' | 'bottom'): number {
  const { style } = element as HTMLElement | SVGElement;
  const property = `scroll-margin-${side}`;
  const own = [property, 'transition-property'].map((name) => [name, style.getPropertyValue(name)] as const);

  style.setProperty('transition-property', 'none');
  style.setProperty(property, `var(--poe2-tooltip-inset-${side}, 0px)`);

  // None where the browser knows no such property (jsdom).
  const length = Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;

  own.forEach(([name, value]) => style.setProperty(name, value));

  return length;
}

/**
 * The part of the window `element` can be seen in: the window less its scrollbars (the root's client area) and the app's
 * insets, cut down by each ancestor that clips its content.
 */
export function clipBounds(element: Element): Bounds {
  const root = document.documentElement;
  let bounds: Bounds = { left: 0, top: inset(element, 'top'), right: root.clientWidth, bottom: root.clientHeight - inset(element, 'bottom') };

  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);

    if (CLIPPING.test(`${style.overflowX} ${style.overflowY}`)) {
      const box = parent.getBoundingClientRect();

      bounds = {
        left: Math.max(bounds.left, box.left),
        top: Math.max(bounds.top, box.top),
        right: Math.min(bounds.right, box.right),
        bottom: Math.min(bounds.bottom, box.bottom),
      };
    }
  }

  return bounds;
}

/**
 * From the popup's box as it opened (below the word, at its left edge) and the area it can be seen in. Wider than the
 * area, it is held to the area's width at its left edge; otherwise it moves left by what overflows the right edge,
 * never past the left one. It opens above the word when it overflows the bottom and fits above.
 */
export function placePopup(
  popup: { left: number; right: number; top: number; bottom: number; height: number },
  word: { top: number },
  bounds: Bounds,
): PopupPlacement {
  const room = bounds.right - bounds.left - 2 * EDGE_MARGIN;
  const toLeftEdge = popup.left - (bounds.left + EDGE_MARGIN);
  const above = popup.bottom > bounds.bottom - EDGE_MARGIN && word.top - popup.height >= bounds.top + EDGE_MARGIN;

  if (popup.right - popup.left > room) {
    return { shiftX: -toLeftEdge, above, maxWidth: Math.max(0, room) };
  }

  const overflowRight = popup.right - (bounds.right - EDGE_MARGIN);
  const shiftX = overflowRight > 0 ? -Math.min(overflowRight, Math.max(0, toLeftEdge)) : 0;

  return { shiftX, above };
}
