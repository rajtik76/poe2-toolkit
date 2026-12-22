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
    // Ctrl and a click is a Mac's right click: its menu may keep the release.
    if (event.button !== 0 || event.ctrlKey || options.onMove === undefined) {
      return;
    }

    stop.current?.();
    moved.current = false;

    const { pointerId: held, clientX, clientY } = event;
    // Escape gives the drag up, yet the pointer is still down: its release picks nothing.
    let givenUp = false;

    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      stop.current = null;
      setDragged(null);
      // The click that ends a drag comes after this, and is the last it swallows.
      setTimeout(() => (moved.current = false));
    };
    const move = (next: PointerEvent) => {
      if (next.pointerId !== held || givenUp) {
        return;
      }

      // Let go where no release reached the page.
      if (next.buttons === 0) {
        finish();

        return;
      }

      moved.current ||= Math.hypot(next.clientX - clientX, next.clientY - clientY) > DRAG_SLOP;

      if (moved.current) {
        setDragged(locate(next, from));
      }
    };
    const up = (last: PointerEvent) => {
      if (last.pointerId !== held) {
        return;
      }

      const over = moved.current && !givenUp ? locate(last, from).over : null;
      const { canMove, onMove } = latest.current;

      // First, so the drag is over whatever the app's own code does.
      finish();

      if (over !== null && (canMove?.(from, over) ?? true)) {
        onMove?.(from, over);
      }
    };
    const cancel = (last: PointerEvent) => {
      if (last.pointerId === held) {
        finish();
      }
    };
    const key = (pressed: KeyboardEvent) => {
      if (pressed.key === 'Escape') {
        givenUp = true;
        setDragged(null);
      }
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    stop.current = finish;
  };

  return { dragged, start, endsDrag: () => moved.current };
}
