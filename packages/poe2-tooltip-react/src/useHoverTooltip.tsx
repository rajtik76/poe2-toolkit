/**
 * A tooltip on what the pointer or the focus is on, placed beside it and never over it, as the game's: what a view of a
 * game panel (a paper doll, the skills window) needs of its tooltips. Held by Alt or its pin ({@link useTooltipPin}), or
 * opened by a tap, it stays and takes the pointer.
 */

import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject, SyntheticEvent } from 'react';

import { clipBounds, EDGE_MARGIN } from './popupPlacement.js';
import { POPUP_CLOSE_DELAY, TooltipView } from './TooltipView.js';
import type { TooltipViewProps } from './TooltipView.js';
import { useTooltipPin } from './useTooltipPin.js';

/** A box in CSS pixels. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Room between the tooltip and what it is about. */
const GAP = 4;

/** `value` kept between `low` and `high`; `low` where they cross. */
function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high));
}

/**
 * Where the tooltip goes, by its size, beside what it is about (`anchor`) and never over it, as the game's: to its right
 * or its left (first the side of the panel with more room), else below or above it, the first that fits in the area it
 * can be seen in (`area`); slid along that side to stay in the area. Where none fits, the side with the most room, moved
 * into the area as far as it goes: over what it is about rather than out of sight.
 */
export function placeTooltip(anchor: Rect, size: { width: number; height: number }, area: Rect, rightFirst: boolean): { left: number; top: number } {
  const right = area.left + area.width;
  const bottom = area.top + area.height;
  const besideY = clamp(anchor.top, area.top, bottom - size.height);
  const overX = clamp(anchor.left, area.left, right - size.width);
  const sides = [
    { room: right - (anchor.left + anchor.width + GAP), need: size.width, at: { left: anchor.left + anchor.width + GAP, top: besideY } },
    { room: anchor.left - GAP - area.left, need: size.width, at: { left: anchor.left - GAP - size.width, top: besideY } },
    { room: bottom - (anchor.top + anchor.height + GAP), need: size.height, at: { left: overX, top: anchor.top + anchor.height + GAP } },
    { room: anchor.top - GAP - area.top, need: size.height, at: { left: overX, top: anchor.top - GAP - size.height } },
  ];
  const order = rightFirst ? sides : [sides[1]!, sides[0]!, sides[2]!, sides[3]!];
  const fits = order.find((side) => side.room >= side.need);

  if (fits !== undefined) {
    return fits.at;
  }

  const { at } = order.reduce((best, side) => (side.room - side.need > best.room - best.need ? side : best));

  return { left: clamp(at.left, area.left, right - size.width), top: clamp(at.top, area.top, bottom - size.height) };
}

/** Places the tooltip in the root's own pixels, no wider than the area it can be seen in: the anchor and the area measured on the page. */
function placeIn(root: HTMLElement, popup: HTMLElement, anchor: Rect, rightFirst: boolean, scale: number): void {
  const origin = root.getBoundingClientRect();
  const bounds = clipBounds(popup);
  const area = {
    left: bounds.left - origin.left + EDGE_MARGIN,
    top: bounds.top - origin.top + EDGE_MARGIN,
    width: bounds.right - bounds.left - 2 * EDGE_MARGIN,
    height: bounds.bottom - bounds.top - 2 * EDGE_MARGIN,
  };
  // Its own width, or the app's, may be more than there is on a phone: held to the area then. Its box is laid out before it
  // is scaled.
  popup.style.maxWidth = '';

  if (popup.getBoundingClientRect().width > area.width) {
    popup.style.maxWidth = `${Math.max(0, area.width) / scale}px`;
  }

  // Its box as drawn: scaled, it takes its scaled size.
  const drawn = popup.getBoundingClientRect();
  const { left, top } = placeTooltip(anchor, { width: drawn.width, height: drawn.height }, area, rightFirst);

  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
}

/** What the tooltips of a view are drawn with. */
export interface HoverTooltipLook {
  /** tooltip-extractor's data. */
  data: TooltipData;
  /** The URL of a tooltip image's PNG, given its reference. */
  artUrl: (reference: string) => string;
  /** Added to the tooltip's own class. */
  className?: string;
  /** The tooltip of a gem a line links, as {@link TooltipView} takes it. */
  gemTooltip?: TooltipViewProps['gemTooltip'];
}

export interface HoverTooltipOptions<P> {
  /** The view the tooltip is placed in, positioned (`position: relative`). */
  rootRef: RefObject<HTMLElement | null>;
  /** The view's width, in CSS pixels: a tooltip opens to the side with more room. */
  width: number;
  /** What the tooltips are drawn with; none are shown without it. */
  look: HoverTooltipLook | undefined;
  /**
   * The tooltip of what is pointed at, as the view is now; null for none. `alt`: Alt is down, the game's advanced view.
   * `held`: the tooltip is held, by Alt or by its pin.
   */
  tooltip: (pointed: P, state: { held: boolean; alt: boolean }) => Tooltip | null;
  /** The box of what is pointed at, in the root's pixels; asked for only where there is a tooltip. */
  anchor: (pointed: P) => Rect;
  /** How big the tooltip is drawn against the page's text: 1 by default. */
  scale?: number;
  /** The class of the element that places it. */
  className?: string;
}

/** What makes a part of the view open its tooltip: spread it on the part's element. */
export interface HoverTooltipProps {
  onPointerEnter: (event: SyntheticEvent<Element>) => void;
  onPointerLeave: (event: ReactPointerEvent) => void;
  onPointerCancel: () => void;
  onFocus: (event: SyntheticEvent<Element>) => void;
  onBlur: () => void;
}

export interface HoverTooltip<P> {
  /** The handlers of a part, by what is pointed at there: a key of the view's own, looked up anew at every render. */
  hover: (pointed: P) => HoverTooltipProps;
  /** The tooltip, to draw last in the root; null while none is open. */
  popup: ReactNode;
}

export function useHoverTooltip<P>({ rootRef, width, look, tooltip: tooltipOf, anchor: anchorOf, scale = 1, className }: HoverTooltipOptions<P>): HoverTooltip<P> {
  const pin = useTooltipPin();
  // What the tooltip is on, and what the pointer or the focus is on now: while the tooltip is held they differ.
  const [shown, setShown] = useState<{ on: P } | null>(null);
  const [under, setUnder] = useState<{ on: P } | null>(null);
  const [wasHeld, setWasHeld] = useState(pin.held);
  const popupRef = useRef<HTMLDivElement>(null);
  // The element last pointed at or focused: a finger put down outside it closes its tooltip.
  const part = useRef<Element | null>(null);
  // A tap keeps it open, and no leave will close it.
  const tapped = useRef(false);
  // Opened by a tap, it takes the pointer, as a finger has no Alt to hold it by: its links, its pin.
  const [reachable, setReachable] = useState(false);
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The last press was in the tapped tooltip: it takes the focus off the part, which does not close it.
  const pressedInside = useRef(false);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Let go (Alt released, the pin's cross, Escape): the tooltip goes back to what the pointer is on, or closes.
  if (wasHeld !== pin.held) {
    setWasHeld(pin.held);

    if (!pin.held) {
      setShown(under);
      setReachable(reachable && under !== null);
    }
  }

  const untap = () => {
    tapped.current = false;
    clearTimeout(settling.current);
    setReachable(false);
  };

  const enter = (pointed: P) => (event: SyntheticEvent<Element>) => {
    clearTimeout(closing.current);

    // The focus a tap gives its part, after the finger has left it, is still the tap's.
    if (event.type !== 'focus' || part.current !== event.currentTarget) {
      untap();
    }

    part.current = event.currentTarget;
    pressedInside.current = false;
    setUnder({ on: pointed });

    if (!pin.held) {
      setShown({ on: pointed });
    }
  };
  // It closes a moment after the pointer leaves, so a pointer a pixel off a part does not make it blink.
  const leave = () => {
    untap();
    setUnder(null);

    if (!pin.held) {
      clearTimeout(closing.current);
      closing.current = setTimeout(() => setShown(null), POPUP_CLOSE_DELAY);
    }
  };

  /**
   * A finger leaves a part whenever it is lifted, so a tap would close what it opened (iOS gives a tapped button no focus to
   * keep it by). One lifted on the part leaves the tooltip open until the next press elsewhere, a mouse's too; one lifted off it, after a
   * drag, does not.
   */
  const pointerLeave = (event: ReactPointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const lifted = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;

    if (event.pointerType === 'touch' && lifted) {
      tapped.current = true;
      // Not at once: the tap's click is still to come, and a tooltip that lies over its part would take it.
      clearTimeout(settling.current);
      settling.current = setTimeout(() => setReachable(true), POPUP_CLOSE_DELAY);
    } else {
      leave();
    }
  };

  const blur = () => {
    if (!pressedInside.current) {
      leave();
    }
  };

  // Set anew after every render, for the listener below.
  const away = useRef(leave);

  useLayoutEffect(() => {
    away.current = leave;
  });

  const opened = shown !== null;

  useEffect(() => {
    // Closed by its pin's cross, which no leave tells of: the tap is over with it.
    if (!opened) {
      tapped.current = false;
      clearTimeout(settling.current);

      return;
    }

    const touch = (event: PointerEvent) => {
      pressedInside.current = tapped.current && popupRef.current?.contains(event.target as Node) === true;

      const inside = [part.current, popupRef.current].some((element) => element?.contains(event.target as Node));

      if ((tapped.current || event.pointerType === 'touch') && !inside) {
        away.current();
      } else if (pressedInside.current) {
        // The finger is on the tooltip, no more on its part: the pin's cross closes it.
        setUnder(null);
      }
    };

    // Captured: a part of the app that stops the event does not keep the tooltip open.
    document.addEventListener('pointerdown', touch, true);

    return () => document.removeEventListener('pointerdown', touch, true);
  }, [opened]);

  // Held, it stays: a close the pointer started is dropped. And none is left running once the view is gone.
  useEffect(() => {
    if (pin.held) {
      clearTimeout(closing.current);
    }
  }, [pin.held]);
  useEffect(
    () => () => {
      clearTimeout(closing.current);
      clearTimeout(settling.current);
    },
    [],
  );

  const tooltip = shown === null || look === undefined ? null : tooltipOf(shown.on, { held: pin.held, alt: pin.frozen });
  const anchor = shown === null || tooltip === null ? null : anchorOf(shown.on);

  // What was pinned is gone, and the pin's cross with it: unpinned, or nothing else would ever open.
  const { pinned, unpin } = pin;
  const lost = pinned && tooltip === null;

  useEffect(() => {
    if (lost) {
      unpin();
    }
  }, [lost, unpin]);

  // Placed beside it after every render it is drawn in: one that opens, moves to something else, or changes its size (its
  // data arriving, what it is about changed while it is pinned) is never left where it was.
  const place = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    place.current = () => {
      if (popupRef.current !== null && rootRef.current !== null && anchor !== null) {
        placeIn(rootRef.current, popupRef.current, anchor, anchor.left + anchor.width / 2 < width / 2, scale);
      }
    };
    place.current();
  });
  // And again whenever it changes its size with no render of its own: a font or an image of it arriving after it opened.
  const open = tooltip !== null;

  useEffect(() => {
    if (!open || popupRef.current === null) {
      return;
    }

    // The layout effect, which runs first, has set it.
    const observer = new ResizeObserver(() => place.current!());

    observer.observe(popupRef.current);

    return () => observer.disconnect();
  }, [open]);

  return {
    hover: (pointed) => ({ onPointerEnter: enter(pointed), onPointerLeave: pointerLeave, onPointerCancel: leave, onFocus: enter(pointed), onBlur: blur }),
    popup:
      tooltip === null ? null : (
        <div
          ref={popupRef}
          {...(className !== undefined && { className })}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            // As wide as its tooltip, never squeezed to the room left in the view: measured whole, it is placed beside
            // what it is about, not over it.
            width: 'max-content',
            zIndex: 1,
            // It takes no pointer, as the game's: the pointer stays on what is under it. Held or tapped, it does: its links.
            pointerEvents: pin.held || reachable ? 'auto' : 'none',
            ...(scale !== 1 && { transform: `scale(${scale})`, transformOrigin: '0 0' }),
          }}
        >
          <TooltipView
            tooltip={tooltip}
            data={look!.data}
            artUrl={look!.artUrl}
            pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
            {...(look!.className !== undefined && { className: look!.className })}
            {...(look!.gemTooltip !== undefined && { gemTooltip: look!.gemTooltip })}
          />
        </div>
      ),
  };
}
