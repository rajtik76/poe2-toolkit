import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** The least and the most the doll is zoomed, against the width that fills the stage. */
export const ZOOM_LIMITS = { min: 0.5, max: 4 } as const;

/** How much one notch of the wheel (100 px of delta) zooms: by about a tenth. */
const WHEEL_STEP = 0.001;

/** How far the pointer moves, held, before it drags the stage rather than clicks. */
const DRAG_SLOP = 4;

/** A point of the stage's content kept under the pointer while the zoom changes: where it is as a part of the width. */
interface Anchor {
  part: { x: number; y: number };
  pointer: { x: number; y: number };
}

/**
 * The width the doll is drawn at and its zoom: the width that fills the stage's inside at the panel's proportions
 * (`aspect`, its width over its height), followed as the stage resizes, times the zoom. The wheel zooms about the
 * pointer, a held pointer drags the stage (a click after a drag picks nothing), a double click fills the stage again.
 * `fallback` until the stage is measured (a page with no layout). Not `zoomable`, it only fills the stage: the wheel and the
 * pointer are left to what is in it.
 */
export function useFitWidth(stage: RefObject<HTMLElement | null>, aspect: number, fallback: number, zoomable = true): { width: number; zoom: number } {
  const [fit, setFit] = useState(fallback);
  const [zoom, setZoom] = useState(1);
  const anchor = useRef<Anchor | null>(null);
  const width = Math.round(fit * zoom);

  useEffect(() => {
    const element = stage.current!;
    // The stage's box with the room its scrollbars take: measured without it, a zoom that just overflows the stage
    // brings a scrollbar, the smaller inside fits a smaller doll, the scrollbar goes, and the doll jumps back and forth.
    const measure = () => {
      const style = getComputedStyle(element);
      const px = (...values: string[]) => values.reduce((sum, value) => sum + (parseFloat(value) || 0), 0);
      const width = element.offsetWidth - px(style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth);
      const height = element.offsetHeight - px(style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth);
      const filled = Math.min(width, height * aspect);

      setFit(filled > 0 ? filled : fallback);
    };
    // The wheel zooms the doll, not the page: the listener is not passive, so it can keep the page from scrolling.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();

      const box = element.getBoundingClientRect();
      const pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      const content = { width: element.scrollWidth || 1, height: element.scrollHeight || 1 };

      anchor.current = { part: { x: (element.scrollLeft + pointer.x) / content.width, y: (element.scrollTop + pointer.y) / content.height }, pointer };
      setZoom((now) => Math.min(ZOOM_LIMITS.max, Math.max(ZOOM_LIMITS.min, now * Math.exp(-event.deltaY * WHEEL_STEP))));
    };
    const reset = () => setZoom(1);
    let drag: { x: number; y: number; left: number; top: number; moved: boolean } | null = null;
    const down = (event: PointerEvent) => {
      if (event.button === 0) {
        drag = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, moved: false };
      }
    };
    const move = (event: PointerEvent) => {
      if (drag === null) {
        return;
      }

      // No button held: it was let go where no pointerup reached the window (outside it). The drag is over.
      if (event.buttons === 0) {
        drag = null;

        return;
      }

      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;

      drag.moved ||= Math.hypot(dx, dy) > DRAG_SLOP;

      if (drag.moved) {
        element.scrollLeft = drag.left - dx;
        element.scrollTop = drag.top - dy;
      }
    };
    const up = () => {
      // The click that ends a drag comes after this: it is let through only when there was none.
      setTimeout(() => (drag = null));
    };
    const click = (event: MouseEvent) => {
      if (drag?.moved) {
        event.stopPropagation();
        event.preventDefault();
      }
    };
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(element);

    if (!zoomable) {
      return () => observer.disconnect();
    }

    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('dblclick', reset);
    element.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    // A touch the browser takes over (a scroll, a pinch) ends the drag without a pointerup.
    window.addEventListener('pointercancel', up);
    element.addEventListener('click', click, true);

    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
      element.removeEventListener('dblclick', reset);
      element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      element.removeEventListener('click', click, true);
    };
  }, [stage, aspect, fallback, zoomable]);

  // Zoomed by the wheel: the point it was over stays under the pointer.
  useLayoutEffect(() => {
    const element = stage.current;
    const at = anchor.current;

    if (element !== null && at !== null) {
      element.scrollLeft = at.part.x * element.scrollWidth - at.pointer.x;
      element.scrollTop = at.part.y * element.scrollHeight - at.pointer.y;
      anchor.current = null;
    }
  }, [stage, width]);

  return { width, zoom };
}
