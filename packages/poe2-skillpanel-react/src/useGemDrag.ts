/** Dragging a support to another socket, or a skill to another slot: the pointer followed over the scene, by its boxes. */

import type { SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** How far the pointer moves, held, before it drags a gem rather than clicks it, in CSS pixels. */
export const DRAG_SLOP = 4;

/** How long a release is waited for once the button is seen up, in milliseconds. */
export const RELEASE_WAIT = 100;

/** What is dragged and where to: a support socket, or a slot (`index` unset) with the skill in it. */
export interface GemPlace {
  skill: number;
  index?: number;
}

/** What may be dragged: supports between sockets, skills between slots, and skills between a slot and a meta gem's socket. */
export interface GemMoves {
  supports: boolean;
  skills: boolean;
  socketed: boolean;
}

export interface GemDragOptions {
  scene: SkillPanelScene;
  moves: GemMoves;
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
  /** The socket or the row under it that it is aimed at, another than its own. */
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

/** Whether what is dragged from one place is aimed at the other at all, taken there or refused. */
export function aimsAt(scene: SkillPanelScene, moves: GemMoves, from: GemPlace, to: GemPlace): boolean {
  const row = scene.rows[from.skill];
  const takesSkills = scene.rows[to.skill]?.meta === true;
  // A skill in a meta gem's socket.
  const socketed = moves.socketed && from.index !== undefined && row?.supports[from.index]?.skill === true;

  if (from.index !== undefined && to.index !== undefined) {
    // On another skill's sockets it is let go on the slot under them.
    return moves.supports && !samePlace(from, to) && (!socketed || takesSkills);
  }

  if (from.skill === to.skill) {
    return false;
  }

  if (from.index === undefined && to.index === undefined) {
    return moves.skills;
  }

  // Between a slot and a socket: only a skill leaves one for a slot, and only a meta gem's takes one. Another meta gem and a
  // granted skill never go in, so they are let go on the slot.
  return from.index === undefined ? moves.socketed && takesSkills && row?.meta === false && row.skill?.source === undefined : socketed;
}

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
    const { scene, moves, rootRef, scale, scroll } = latest.current;
    // The drag started on a button inside it.
    const root = rootRef.current!.getBoundingClientRect();
    const at = { x: (event.clientX - root.left) / scale, y: (event.clientY - root.top) / scale };
    const { viewport } = scene;
    const inside = at.y >= viewport.y && at.y <= viewport.y + viewport.height;
    const x = at.x - viewport.x;
    const y = at.y - viewport.y + scroll;
    // A socket under the pointer, else the whole of its row, a slot.
    const row = scene.rows.find((each) => x >= each.x && x <= each.x + each.width && y >= each.y && y <= each.y + each.height);
    const places: GemPlace[] =
      row === undefined
        ? []
        : [
            ...row.supports
              .filter((socket) => Math.hypot(x - socket.x - socket.width / 2, y - socket.y - socket.height / 2) <= socket.width / 2)
              .map((socket) => ({ skill: row.index, index: socket.index })),
            { skill: row.index },
          ];

    return { from, at, over: (inside ? places.find((place) => aimsAt(scene, moves, from, place)) : undefined) ?? null };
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
    let waiting: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      clearTimeout(waiting);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('pointerdown', press, true);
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

      // Let go: Chrome may give a last move with the button up just before the release. With none after it, the button was let
      // go where no release reached the page.
      if (next.buttons === 0) {
        waiting ??= setTimeout(finish, RELEASE_WAIT);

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
    // Pressed anew, it was let go before with no release: the next one is this press's own.
    const press = (next: PointerEvent) => {
      if (next.pointerId === held) {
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
    // Captured, so not the press this drag starts by, which is past that by now.
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', scrolled, true);
    stop.current = finish;
  };

  return { dragged, start, endsDrag: () => moved.current };
}
