/** Dragging a support to another socket, or a skill to another slot: the pointer followed over the scene, by its boxes. */

import type { SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** How far the pointer moves, held, before it drags a gem rather than clicks it, in CSS pixels. */
export const DRAG_SLOP = 4;

/** What is dragged and where to: a support socket, or a slot (`index` unset) with the skill in it. */
export interface GemPlace {
  skill: number;
  index?: number;
}

export interface GemDragOptions {
  scene: SkillPanelScene;
  rootRef: RefObject<HTMLElement | null>;
  /** CSS pixels a reference pixel, and how far the rows are scrolled, in reference pixels. */
  scale: number;
  scroll: number;
  /** Whether it may go there. */
  accepts: (from: GemPlace, to: GemPlace) => boolean;
  /** Called where it is let go on a place that takes it. */
  onDrop: (from: GemPlace, to: GemPlace) => void;
}

/** A gem on the move. */
export interface GemDragged {
  from: GemPlace;
  /** Where the pointer is on the window, in reference pixels. */
  at: { x: number; y: number };
  /** The socket under it, or for a skill the row, another than its own. */
  over: GemPlace | null;
}

export interface GemDrag {
  dragged: GemDragged | null;
  /** Starts a drag: for the `pointerdown` of what holds the gem. */
  start: (from: GemPlace) => (event: ReactPointerEvent) => void;
  /** Whether a click is the end of a drag, which picks nothing. */
  endsDrag: () => boolean;
}

export const samePlace = (a: GemPlace, b: GemPlace): boolean => a.skill === b.skill && a.index === b.index;

export function useGemDrag(options: GemDragOptions): GemDrag {
  const [dragged, setDragged] = useState<GemDragged | null>(null);
  // The pointer's listeners outlive the render that started the drag: they read the view as it is now.
  const latest = useRef(options);
  const stop = useRef<(() => void) | null>(null);
  const moved = useRef(false);
  /** Looks again at what is under the pointer, which stays where it is while the window moves under it. */
  const again = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    latest.current = options;
  });
  useLayoutEffect(() => again.current?.(), [options.scene, options.scale, options.scroll]);
  // None is left listening once the window is gone.
  useEffect(() => () => stop.current?.(), []);

  /** The pointer on the window, in reference pixels, and what is under it, where the viewport shows it. */
  const locate = (event: PointerEvent, from: GemPlace): GemDragged => {
    const { scene, rootRef, scale, scroll } = latest.current;
    // The drag started on a button inside it.
    const root = rootRef.current!.getBoundingClientRect();
    const at = { x: (event.clientX - root.left) / scale, y: (event.clientY - root.top) / scale };
    const { viewport } = scene;
    const inside = at.y >= viewport.y && at.y <= viewport.y + viewport.height;
    const x = at.x - viewport.x;
    const y = at.y - viewport.y + scroll;
    // A support goes in a socket, a skill on the whole of a row.
    const places: GemPlace[] =
      from.index === undefined
        ? scene.rows.filter((row) => x >= row.x && x <= row.x + row.width && y >= row.y && y <= row.y + row.height).map((row) => ({ skill: row.index }))
        : scene.rows.flatMap((row) =>
            row.supports
              .filter((socket) => Math.hypot(x - socket.x - socket.width / 2, y - socket.y - socket.height / 2) <= socket.width / 2)
              .map((socket) => ({ skill: row.index, index: socket.index })),
          );

    return { from, at, over: (inside ? places.find((place) => !samePlace(place, from)) : undefined) ?? null };
  };

  const start = (from: GemPlace) => (event: ReactPointerEvent) => {
    // Ctrl and a click is a Mac's right click: its menu may keep the release.
    if (event.button !== 0 || event.ctrlKey) {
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
      window.removeEventListener('scroll', scrolled, true);
      stop.current = null;
      again.current = null;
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
        again.current = () => setDragged(locate(next, from));
        again.current();
      }
    };
    // The page scrolled, the window with it.
    const scrolled = () => again.current?.();
    const up = (last: PointerEvent) => {
      if (last.pointerId !== held) {
        return;
      }

      const over = moved.current && !givenUp ? locate(last, from).over : null;
      const { accepts, onDrop } = latest.current;

      // First, so the drag is over whatever the app's own code does.
      finish();

      if (over !== null && accepts(from, over)) {
        onDrop(from, over);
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
        again.current = null;
        setDragged(null);
      }
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', scrolled, true);
    stop.current = finish;
  };

  return { dragged, start, endsDrag: () => moved.current };
}
