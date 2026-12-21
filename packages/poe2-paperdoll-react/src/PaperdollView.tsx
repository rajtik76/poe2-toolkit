/**
 * Draws a {@link PaperdollScene} from `@poe2-toolkit/paperdoll-core`: the panel's art, each item's art in its slot, its
 * sockets over it (the ring, then what the augment shows in it), its jewel sockets (the ring, then the jewel's fill), the
 * locked charm slots, the weapon set tabs and the
 * small slots with the other set's items. While the pointer or the focus is on an item, its tooltip shows beside it; on a
 * socket, the augment's, both drawn by `@poe2-toolkit/tooltip-react`. It lays out nothing: every box is the scene's.
 *
 * Every box is in the scene's reference pixels; the panel is drawn `width` wide and every box scaled alike. The tooltip
 * keeps the page's text size, scaled by `tooltipScale` (the doll's zoom, to scale it with the doll), beside what it is
 * about and in the area it can be seen in. Restyle from the app's stylesheet: `.poe2-paperdoll` and its
 * `-item`, `-socket`, `-jewel`, `-tab`, `-other` and `-tooltip` parts.
 */

import type { DollArt, DollBox, PaperdollScene, SceneItem, SceneJewelSocket, SceneSlot, SceneSocket } from '@poe2-toolkit/paperdoll-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { clipBounds, EDGE_MARGIN, POPUP_CLOSE_DELAY, TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import type { TooltipViewProps } from '@poe2-toolkit/tooltip-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/** What a tooltip is asked for: an item in its slot, an augment in one of its sockets, or a jewel in a jewel socket. */
export type PaperdollTarget =
  | { kind: 'item'; slot: string; item: SceneItem }
  | { kind: 'augment'; slot: string; item: SceneItem; socket: SceneSocket; index: number }
  | { kind: 'jewel'; slot: string; item: SceneItem; socket: SceneJewelSocket; index: number };

/** What a click picks: an item, a socketed augment, or a slot with no item drawn in it (to put one there). */
export type PaperdollSelection = PaperdollTarget | { kind: 'slot'; slot: string };

export interface PaperdollTooltips {
  /** tooltip-extractor's data, what the tooltips are drawn with. */
  data: TooltipData;
  /** The URL of a tooltip image's PNG, given its reference (tooltip-react's `artUrl`). */
  artUrl: (reference: string) => string;
  /**
   * The tooltip of an item, of an augment in its socket or of a jewel in its jewel socket (tooltip-core's
   * `buildTooltip`), or null for none. A jewel's shows beside its item's, as the game shows both. `alt`: Alt is down,
   * which in the game both holds the tooltip and shows its advanced view: build it with `advanced: alt`. `held`: the
   * tooltip is held, by Alt or by its pin.
   */
  tooltip: (target: PaperdollTarget, state: { held: boolean; alt: boolean }) => Tooltip | null;
  /** Added to the tooltip's own class (tooltip-react's `TooltipView`), for an app's own tooltip styles. */
  className?: string;
  /** The tooltip of a gem a line links ("Grants Skill"), as tooltip-react's `TooltipView` takes it. */
  gemTooltip?: TooltipViewProps['gemTooltip'];
}

export interface PaperdollViewProps {
  scene: PaperdollScene;
  /** The URL of an image's PNG, given a DDS path or a UIImages sprite name (the extractors name each file `iconFile(reference)`). */
  artUrl: (reference: string) => string;
  /** The panel's width on the page, in CSS pixels; the scene's own when unset. */
  width?: number;
  /** Draws the panel's 4K art (`image4k`), for a panel drawn larger than the game's reference. */
  hiRes?: boolean;
  /** Called with the weapon set a tab picks. Without it, the tabs are drawn but do nothing. */
  onWeaponSet?: (set: 1 | 2 | 3) => void;
  /** Without it, no tooltips. */
  tooltips?: PaperdollTooltips;
  /**
   * Called with the item or the socketed augment a click or Enter picks, or an empty slot (`kind: 'slot'`): with it, a
   * slot with no item drawn is a button too.
   */
  onSelect?: (target: PaperdollSelection) => void;
  /** The app's own drawing over a slot (a badge, a clear button), in the slot's box; `null` for none. */
  slotOverlay?: (slot: SceneSlot) => ReactNode;
  /** The ids of the slots to highlight, an outline over each (`.poe2-paperdoll-highlight`). */
  highlighted?: readonly string[];
  /**
   * How big the tooltip is drawn against the page's text: 1 by default. Give the doll's zoom to scale the tooltip with
   * the doll, as the game scales both alike.
   */
  tooltipScale?: number;
  /** The name an item is read out by (its `aria-label`): the item's unique or base by default. */
  itemLabel?: (item: SceneItem) => string;
  className?: string;
}

/** A box as absolute CSS, in reference pixels. */
function placed(box: DollBox): CSSProperties {
  return { position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height };
}

/** The name of an item: its unique's, else its base's. */
function nameOf(item: SceneItem): string {
  return item.item.unique ?? item.item.base;
}

function Art({ art, hiRes, artUrl, box }: { art: DollArt; hiRes: boolean; artUrl: (reference: string) => string; box: DollBox }) {
  return <img className="poe2-paperdoll-art" src={artUrl(hiRes ? art.image4k : art.image)} alt="" draggable={false} style={placed(box)} />;
}

/** A box in CSS pixels. */
interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Room between the tooltip and what it is about. */
const GAP = 4;

/** How far past a socket's ring, in reference pixels, the pointer still is on it: a rune is not lost by a pixel off it. */
export const SOCKET_REACH = 8;

/** `value` kept between `low` and `high`; `low` where they cross. */
function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high));
}

/**
 * Where the tooltip goes, by its size, beside what it is about (`anchor`) and never over it, as the game's: to its right
 * or its left (first the side of the panel with more room), else below or above it, the first that fits in the area it
 * can be seen in (`area`); slid along that side to stay in the area. Where none fits, the side with the most room, moved
 * into the area as far as it goes: over what it is about rather than out of sight (a jewel's tooltip beside its item's).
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

/** Places the tooltip in the root's own pixels: the anchor and the area it can be seen in measured on the page. */
function placeIn(root: HTMLElement, popup: HTMLElement, anchor: Rect, rightFirst: boolean): void {
  const origin = root.getBoundingClientRect();
  const bounds = clipBounds(popup);
  const area = {
    left: bounds.left - origin.left + EDGE_MARGIN,
    top: bounds.top - origin.top + EDGE_MARGIN,
    width: bounds.right - bounds.left - 2 * EDGE_MARGIN,
    height: bounds.bottom - bounds.top - 2 * EDGE_MARGIN,
  };
  // Its box as drawn: scaled, it takes its scaled size.
  const drawn = popup.getBoundingClientRect();
  const { left, top } = placeTooltip(anchor, { width: drawn.width, height: drawn.height }, area, rightFirst);

  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
}

/** A socket's box widened by its reach. */
function reach(box: DollBox): DollBox {
  return { x: box.x - SOCKET_REACH, y: box.y - SOCKET_REACH, width: box.width + 2 * SOCKET_REACH, height: box.height + 2 * SOCKET_REACH };
}

/**
 * What a tooltip is about, in the root's pixels (the view's top left its origin): an item's slot, or a socket's reach. A
 * jewel's shows beside its item's: the two go beside the item's slot, never over the item.
 */
function anchorOf(scene: PaperdollScene, target: PaperdollTarget, scale: number): Rect {
  const box = target.kind === 'augment' ? reach(target.socket) : scene.slots.find((slot) => slot.id === target.slot)!;

  return { left: (box.x - scene.view.x) * scale, top: (box.y - scene.view.y) * scale, width: box.width * scale, height: box.height * scale };
}

/** What the pointer or the focus is on: a slot's item, one of its sockets or one of its jewel sockets by its index. */
interface Pointed {
  slot: string;
  socket: number | null;
  jewel?: number;
}

/** A pointed item or socket in the scene as it is: none where the scene no longer has it. */
function resolve(scene: PaperdollScene, pointed: Pointed): PaperdollTarget | null {
  const item = scene.slots.find((slot) => slot.id === pointed.slot)?.item ?? null;

  if (item === null) {
    return null;
  }

  if (pointed.jewel !== undefined) {
    const socket = item.jewelSockets[pointed.jewel];

    return socket === undefined || socket.jewel === null ? null : { kind: 'jewel', slot: pointed.slot, item, socket, index: pointed.jewel };
  }

  if (pointed.socket === null) {
    return { kind: 'item', slot: pointed.slot, item };
  }

  const socket = item.sockets[pointed.socket];

  return socket === undefined || socket.augment === null ? null : { kind: 'augment', slot: pointed.slot, item, socket, index: pointed.socket };
}

/** The outline over a highlighted slot, restyled by `--poe2-paperdoll-highlight`. */
const HIGHLIGHT: CSSProperties = { pointerEvents: 'none', boxSizing: 'border-box', boxShadow: 'var(--poe2-paperdoll-highlight, inset 0 0 0 3px #e7b478)' };

/** A two-handed weapon's ghost in its empty off hand: its art dimmed, as the game draws it (`--poe2-paperdoll-ghost-opacity`). */
function Ghost({ ghost, artUrl }: { ghost: SceneItem; artUrl: (reference: string) => string }) {
  return ghost.image === null ? null : (
    <img className="poe2-paperdoll-ghost" src={artUrl(ghost.image)} alt="" draggable={false} style={{ ...placed(ghost), opacity: 'var(--poe2-paperdoll-ghost-opacity, 0.35)', pointerEvents: 'none' }} />
  );
}

/**
 * An item's jewel sockets, each its ring and the jewel's fill: an empty one the item's own, as the pointer goes through
 * it to the item; one holding a jewel a target of its own (`hover`), which the small slots do not give.
 */
function JewelSockets({ item, artUrl, hover }: { item: SceneItem; artUrl: (reference: string) => string; hover?: (index: number, socket: SceneJewelSocket) => HoverProps }) {
  return item.jewelSockets.map((socket, index) =>
    socket.jewel === null || hover === undefined ? (
      <span key={index} className="poe2-paperdoll-jewel" style={{ ...placed(socket), pointerEvents: 'none' }}>
        <SocketArt socket={socket} artUrl={artUrl} />
      </span>
    ) : (
      <button
        key={index}
        type="button"
        className="poe2-paperdoll-jewel"
        aria-label={socket.jewel.unique ?? socket.jewel.base}
        style={{ ...placed(reach(socket)), padding: SOCKET_REACH, border: 0, background: 'none', boxSizing: 'border-box' }}
        {...hover(index, socket)}
      >
        <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%' }}>
          <SocketArt socket={socket} artUrl={artUrl} />
        </span>
      </button>
    ),
  );
}

/** What makes a part of the doll a target: the pointer or the focus on it, a click. */
interface HoverProps {
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onClick: () => void;
}

/** What a socket shows: the ring, and over it the augment's socket art or the jewel's fill. */
function SocketArt({ socket, artUrl }: { socket: Pick<SceneSocket | SceneJewelSocket, 'ring' | 'art'>; artUrl: (reference: string) => string }) {
  const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

  return (
    <>
      <img src={artUrl(socket.ring)} alt="" draggable={false} style={fill} />
      {socket.art !== null && <img src={artUrl(socket.art)} alt="" draggable={false} style={fill} />}
    </>
  );
}

export function PaperdollView({
  scene,
  artUrl,
  width = scene.width,
  hiRes = false,
  onWeaponSet,
  tooltips,
  onSelect,
  slotOverlay,
  highlighted = [],
  tooltipScale = 1,
  itemLabel = nameOf,
  className,
}: PaperdollViewProps) {
  const pin = useTooltipPin();
  // What the tooltip is on, and what the pointer or the focus is on now: while the tooltip is held they differ.
  const [shown, setShown] = useState<Pointed | null>(null);
  const [under, setUnder] = useState<Pointed | null>(null);
  const [wasHeld, setWasHeld] = useState(pin.held);
  const rootRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The width is the view's: the panel shown from its top frame down.
  const scale = width / scene.view.width;

  // Let go (Alt released, the pin's cross, Escape): the tooltip goes back to what the pointer is on, or closes.
  if (wasHeld !== pin.held) {
    setWasHeld(pin.held);

    if (!pin.held) {
      setShown(under);
    }
  }

  const enter = (pointed: Pointed) => () => {
    clearTimeout(closing.current);
    setUnder(pointed);

    if (!pin.held) {
      setShown(pointed);
    }
  };
  // It closes a moment after the pointer leaves, so a pointer a pixel off an item or a rune does not make it blink.
  const leave = () => {
    setUnder(null);

    if (!pin.held) {
      clearTimeout(closing.current);
      closing.current = setTimeout(() => setShown(null), POPUP_CLOSE_DELAY);
    }
  };

  // Held, it stays: a close the pointer started is dropped. And none is left running once the doll is gone.
  useEffect(() => {
    if (pin.held) {
      clearTimeout(closing.current);
    }
  }, [pin.held]);
  useEffect(() => () => clearTimeout(closing.current), []);
  // Looked up in the scene as it is now: a scene built anew (another weapon set, another item) shows its own.
  const target = shown === null ? null : resolve(scene, shown);
  const state = { held: pin.held, alt: pin.frozen };
  const tooltip = target === null || tooltips === undefined ? null : tooltips.tooltip(target, state);
  // A jewel's tooltip shows beside its item's, as the game shows both.
  const host = target?.kind === 'jewel' && tooltip !== null ? tooltips!.tooltip({ kind: 'item', slot: target.slot, item: target.item }, state) : null;

  // What the tooltip is about, in the root's pixels: an item's whole slot, which its sockets are in, or a socket's reach.
  const anchor = target === null ? null : anchorOf(scene, target, scale);

  // Placed beside it after every render it is drawn in: one that opens, moves to something else, or changes its size (its
  // data arriving, the item rolled anew while it is pinned) is never left where it was.
  const place = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    place.current = () => {
      if (popupRef.current !== null && rootRef.current !== null && anchor !== null) {
        placeIn(rootRef.current, popupRef.current, anchor, anchor.left + anchor.width / 2 < width / 2);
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
  const hover = (pointed: Pointed, next: PaperdollSelection): HoverProps => ({
    onPointerEnter: enter(pointed),
    onPointerLeave: leave,
    onFocus: enter(pointed),
    onBlur: leave,
    onClick: () => onSelect?.(next),
  });

  let popup: ReactNode = null;

  if (tooltip !== null) {
    const view = (shownTooltip: Tooltip) => (
      <TooltipView
        tooltip={shownTooltip}
        data={tooltips!.data}
        artUrl={tooltips!.artUrl}
        pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
        {...(tooltips!.className !== undefined && { className: tooltips!.className })}
        {...(tooltips!.gemTooltip !== undefined && { gemTooltip: tooltips!.gemTooltip })}
      />
    );

    // It takes no pointer, as the game's: the pointer stays on the item or the rune under it. Held, it does: its links.
    popup = (
      <div
        ref={popupRef}
        className="poe2-paperdoll-tooltip"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          // As wide as its tooltips, never squeezed to the room left in the doll: measured whole, it is placed beside
          // what it is about, not over it.
          width: 'max-content',
          zIndex: 1,
          pointerEvents: pin.held ? 'auto' : 'none',
          ...(tooltipScale !== 1 && { transform: `scale(${tooltipScale})`, transformOrigin: '0 0' }),
        }}
      >
        {host === null ? (
          view(tooltip)
        ) : (
          // The item's on the left, the jewel's on the right, side by side at their tops.
          <div className="poe2-paperdoll-tooltip-pair" style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
            {view(host)}
            {view(tooltip)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={['poe2-paperdoll', className].filter(Boolean).join(' ')} style={{ position: 'relative', width, height: scene.view.height * scale }}>
      {/* The view cut out of the panel: the tooltip, outside it, is not cut with it. */}
      <div className="poe2-paperdoll-view" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: -scene.view.x * scale,
            top: -scene.view.y * scale,
            width: scene.width,
            height: scene.height,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
          }}
        >
          <Art art={scene.background} hiRes={hiRes} artUrl={artUrl} box={{ x: 0, y: 0, width: scene.width, height: scene.height }} />
          {scene.pieces.map((piece) => (
            <Art key={piece.id} art={piece} hiRes={hiRes} artUrl={artUrl} box={piece} />
          ))}
          {scene.slots.map((slot) => {
            const item = slot.item;

            return (
              <div key={slot.id} data-slot={slot.id}>
                {slot.frame !== null && <Art art={slot.frame} hiRes={hiRes} artUrl={artUrl} box={slot.frame} />}
                {item === null && slot.locked !== null && <Art art={slot.locked} hiRes={hiRes} artUrl={artUrl} box={slot} />}
                {slot.ghost !== null && <Ghost ghost={slot.ghost} artUrl={artUrl} />}
                {item === null && onSelect !== undefined && (
                  <button
                    type="button"
                    className="poe2-paperdoll-slot"
                    aria-label={slot.id}
                    style={{ ...placed(slot), padding: 0, border: 0, background: 'none' }}
                    onClick={() => onSelect({ kind: 'slot', slot: slot.id })}
                  />
                )}
                {item !== null && (
                  <>
                    {/* The whole slot is the item's: its frame too, as in the game. */}
                    <button
                      type="button"
                      className="poe2-paperdoll-item"
                      aria-label={itemLabel(item)}
                      style={{ ...placed(slot), padding: 0, border: 0, background: 'none' }}
                      {...hover({ slot: slot.id, socket: null }, { kind: 'item', slot: slot.id, item })}
                    >
                      {item.image !== null && (
                        <img src={artUrl(item.image)} alt="" draggable={false} style={placed({ ...item, x: item.x - slot.x, y: item.y - slot.y })} />
                      )}
                    </button>
                    {item.sockets.map((socket, index) =>
                      socket.augment === null ? (
                        <span key={index} className="poe2-paperdoll-socket" style={{ ...placed(socket), pointerEvents: 'none' }}>
                          <SocketArt socket={socket} artUrl={artUrl} />
                        </span>
                      ) : (
                        <button
                          key={index}
                          type="button"
                          className="poe2-paperdoll-socket"
                          aria-label={socket.augment}
                          style={{ ...placed(reach(socket)), padding: SOCKET_REACH, border: 0, background: 'none', boxSizing: 'border-box' }}
                          {...hover({ slot: slot.id, socket: index }, { kind: 'augment', slot: slot.id, item, socket, index })}
                        >
                          <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%' }}>
                            <SocketArt socket={socket} artUrl={artUrl} />
                          </span>
                        </button>
                      ),
                    )}
                    <JewelSockets
                      item={item}
                      artUrl={artUrl}
                      hover={(index, socket) =>
                        hover({ slot: slot.id, socket: null, jewel: index }, { kind: 'jewel', slot: slot.id, item, socket, index })
                      }
                    />
                  </>
                )}
                {highlighted.includes(slot.id) && <span className="poe2-paperdoll-highlight" style={{ ...placed(slot), ...HIGHLIGHT }} />}
                {slotOverlay !== undefined && <div className="poe2-paperdoll-overlay" style={{ ...placed(slot), pointerEvents: 'none' }}>{slotOverlay(slot)}</div>}
              </div>
            );
          })}
          {scene.tabs.map((tab) => (
            <button
              key={`${tab.side}-${tab.set}`}
              type="button"
              className="poe2-paperdoll-tab"
              aria-label={`Weapon set ${tab.set}`}
              aria-pressed={tab.active}
              style={{ ...placed(tab), padding: 0, border: 0, background: 'none' }}
              onClick={() => onWeaponSet?.(tab.set)}
            >
              <img src={artUrl(hiRes ? tab.art.image4k : tab.art.image)} alt="" draggable={false} style={{ width: '100%', height: '100%' }} />
            </button>
          ))}
          {scene.otherSetSlots.map((small) => (
            <div key={`${small.side}-${small.slot}`} data-slot={small.slot}>
              <Art art={small} hiRes={hiRes} artUrl={artUrl} box={small} />
              {small.item !== null && small.item.image !== null && (
                <img className="poe2-paperdoll-other" src={artUrl(small.item.image)} alt={itemLabel(small.item)} draggable={false} style={placed(small.item)} />
              )}
              {small.ghost !== null && <Ghost ghost={small.ghost} artUrl={artUrl} />}
              {/* Its sockets, small with it, as the game draws them there. */}
              {small.item?.sockets.map((socket, index) => (
                <span key={index} className="poe2-paperdoll-socket" style={{ ...placed(socket), pointerEvents: 'none' }}>
                  <SocketArt socket={socket} artUrl={artUrl} />
                </span>
              ))}
              {small.item !== null && <JewelSockets item={small.item} artUrl={artUrl} />}
            </div>
          ))}
        </div>
      </div>
      {popup}
    </div>
  );
}
