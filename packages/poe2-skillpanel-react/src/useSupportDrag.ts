/** Dragging a support from its socket to another: the pointer followed over the scene's sockets, by their boxes. */

import type { SkillPanelScene, SupportPlace } from '@poe2-toolkit/skillpanel-scene';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** How far the pointer moves, held, before it drags a support rather than clicks it, in CSS pixels. */
export const DRAG_SLOP = 4;

export interface SupportDragOptions {
  scene: SkillPanelScene;
  rootRef: RefObject<HTMLElement | null>;
  /** CSS pixels a reference pixel, and how far the rows are scrolled, in reference pixels. */
  scale: number;
  scroll: number;
  canMove: ((from: SupportPlace, to: SupportPlace) => boolean) | undefined;
  onMove: ((from: SupportPlace, to: SupportPlace) => void) | undefined;
}

/** A support on the move. */
export interface SupportDragged {
  from: SupportPlace;
  /** Where the pointer is on the window, in reference pixels. */
  at: { x: number; y: number };
  /** The socket under it, another than its own. */
  over: SupportPlace | null;
}

export interface SupportDrag {
  dragged: SupportDragged | null;
  /** Starts a drag: for the `pointerdown` of a socket that holds a support. */
  start: (from: SupportPlace) => (event: ReactPointerEvent) => void;
  /** Whether a click is the end of a drag, which picks nothing. */
  endsDrag: () => boolean;
}

const same = (a: SupportPlace, b: SupportPlace): boolean => a.skill === b.skill && a.index === b.index;

export function useSupportDrag(options: SupportDragOptions): SupportDrag {
  const [dragged, setDragged] = useState<SupportDragged | null>(null);
  // The pointer's listeners outlive the render that started the drag: they read the view as it is now.
  const latest = useRef(options);
  const stop = useRef<(() => void) | null>(null);
  const moved = useRef(false);

  useLayoutEffect(() => {
    latest.current = options;
  });
  // None is left listening once the window is gone.
  useEffect(() => () => stop.current?.(), []);

  /** The pointer on the window, in reference pixels, and the socket under it, where the viewport shows it. */
  const locate = (event: PointerEvent, from: SupportPlace): SupportDragged => {
    const { scene, rootRef, scale, scroll } = latest.current;
    // The drag started on a button inside it.
    const root = rootRef.current!.getBoundingClientRect();
    const at = { x: (event.clientX - root.left) / scale, y: (event.clientY - root.top) / scale };
    const { viewport } = scene;
    const inside = at.y >= viewport.y && at.y <= viewport.y + viewport.height;
    const x = at.x - viewport.x;
    const y = at.y - viewport.y + scroll;
    const places = scene.rows.flatMap((row) =>
      row.supports
        .filter((socket) => Math.hypot(x - socket.x - socket.width / 2, y - socket.y - socket.height / 2) <= socket.width / 2)
        .map((socket) => ({ skill: row.index, index: socket.index })),
    );
    const over = inside ? places.find((place) => !same(place, from)) : undefined;

    return { from, at, over: over ?? null };
  };

  const start = (from: SupportPlace) => (event: ReactPointerEvent) => {
    if (event.button !== 0 || options.onMove === undefined) {
      return;
    }

    stop.current?.();
    moved.current = false;

    const origin = { x: event.clientX, y: event.clientY };
    const move = (next: PointerEvent) => {
      moved.current ||= Math.hypot(next.clientX - origin.x, next.clientY - origin.y) > DRAG_SLOP;

      if (moved.current) {
        setDragged(locate(next, from));
      }
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', key);
      stop.current = null;
      setDragged(null);
    };
    const up = (last: PointerEvent) => {
      const { over } = locate(last, from);
      const { canMove, onMove } = latest.current;

      end();

      if (moved.current && over !== null && (canMove?.(from, over) ?? true)) {
        onMove?.(from, over);
      }

      // The click that ends a drag comes after this.
      setTimeout(() => (moved.current = false));
    };
    const key = (pressed: KeyboardEvent) => {
      if (pressed.key === 'Escape') {
        end();
      }
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', key);
    stop.current = end;
  };

  return { dragged, start, endsDrag: () => moved.current };
}
