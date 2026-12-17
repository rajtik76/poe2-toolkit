/**
 * Draws a {@link PaperdollScene} from `@poe2-toolkit/paperdoll-core`: the panel's art, each item's art in its slot, its
 * sockets over it (the ring, then what the augment shows in it), the locked charm slots, the weapon set tabs and the
 * small slots with the other set's items. While the pointer or the focus is on an item, its tooltip shows beside it; on a
 * socket, the augment's, both drawn by `@poe2-toolkit/tooltip-react`. It lays out nothing: every box is the scene's.
 *
 * Every box is in the scene's reference pixels; the panel is drawn `width` wide and every box scaled alike. The tooltip
 * is not scaled: its text keeps the page's size, and it is moved to stay in the area it can be seen in. Restyle from the app's stylesheet: `.poe2-paperdoll` and its
 * `-item`, `-socket`, `-tab`, `-other` and `-tooltip` parts.
 */

import type { DollArt, DollBox, PaperdollScene, SceneItem, SceneSocket } from '@poe2-toolkit/paperdoll-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { clipBounds, EDGE_MARGIN, TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/** What a tooltip is asked for: an item in its slot, or an augment in one of its sockets. */
export type PaperdollTarget =
  | { kind: 'item'; slot: string; item: SceneItem }
  | { kind: 'augment'; slot: string; item: SceneItem; socket: SceneSocket; index: number };

export interface PaperdollTooltips {
  /** tooltip-extractor's data, what the tooltips are drawn with. */
  data: TooltipData;
  /** The URL of a tooltip image's PNG, given its reference (tooltip-react's `artUrl`). */
  artUrl: (reference: string) => string;
  /** The tooltip of an item or of an augment in its socket (tooltip-core's `buildTooltip`), or null for none. */
  tooltip: (target: PaperdollTarget) => Tooltip | null;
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
  onWeaponSet?: (set: 1 | 2) => void;
  /** Without it, no tooltips. */
  tooltips?: PaperdollTooltips;
  /** Called with the item or the socketed augment a click or Enter picks. */
  onSelect?: (target: PaperdollTarget) => void;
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

/**
 * How far to move a box along one axis to keep it between `from` and `to`, an edge margin in from each: back by what it
 * overflows the far edge, never past the near one; forward by what it overflows the near edge, never past the far one.
 */
function shift(start: number, end: number, from: number, to: number): number {
  const near = from + EDGE_MARGIN;
  const far = to - EDGE_MARGIN;

  if (end > far) {
    return -Math.min(end - far, Math.max(0, start - near));
  }

  return start < near ? Math.min(near - start, Math.max(0, far - end)) : 0;
}

/** Moves the tooltip by what it overflows the area it can be seen in (tooltip-react's `clipBounds`), on either axis. */
function keepInView(popup: HTMLElement): void {
  popup.style.transform = '';

  const box = popup.getBoundingClientRect();
  const bounds = clipBounds(popup);
  const x = shift(box.left, box.right, bounds.left, bounds.right);
  const y = shift(box.top, box.bottom, bounds.top, bounds.bottom);

  popup.style.transform = x === 0 && y === 0 ? '' : `translate(${x}px, ${y}px)`;
}

/** What a socket shows: the ring, and the augment's socket art over it. */
/** What the pointer or the focus is on: a slot's item, or one of its sockets by its index. */
interface Pointed {
  slot: string;
  socket: number | null;
}

/** A pointed item or socket in the scene as it is: none where the scene no longer has it. */
function resolve(scene: PaperdollScene, pointed: Pointed): PaperdollTarget | null {
  const item = scene.slots.find((slot) => slot.id === pointed.slot)?.item ?? null;

  if (item === null) {
    return null;
  }

  if (pointed.socket === null) {
    return { kind: 'item', slot: pointed.slot, item };
  }

  const socket = item.sockets[pointed.socket];

  return socket === undefined || socket.augment === null ? null : { kind: 'augment', slot: pointed.slot, item, socket, index: pointed.socket };
}

function SocketArt({ socket, artUrl }: { socket: SceneSocket; artUrl: (reference: string) => string }) {
  const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

  return (
    <>
      <img src={artUrl(socket.ring)} alt="" draggable={false} style={fill} />
      {socket.art !== null && <img src={artUrl(socket.art)} alt="" draggable={false} style={fill} />}
    </>
  );
}

export function PaperdollView({ scene, artUrl, width = scene.width, hiRes = false, onWeaponSet, tooltips, onSelect, itemLabel = nameOf, className }: PaperdollViewProps) {
  const pin = useTooltipPin();
  // What the tooltip is on, and what the pointer or the focus is on now: while the tooltip is held they differ.
  const [shown, setShown] = useState<Pointed | null>(null);
  const [under, setUnder] = useState<Pointed | null>(null);
  const [wasHeld, setWasHeld] = useState(pin.held);
  const popupRef = useRef<HTMLDivElement>(null);
  const scale = width / scene.width;

  // Let go (Alt released, the pin's cross, Escape): the tooltip goes back to what the pointer is on, or closes.
  if (wasHeld !== pin.held) {
    setWasHeld(pin.held);

    if (!pin.held) {
      setShown(under);
    }
  }

  const enter = (pointed: Pointed) => () => {
    setUnder(pointed);

    if (!pin.held) {
      setShown(pointed);
    }
  };
  const leave = () => {
    setUnder(null);

    if (!pin.held) {
      setShown(null);
    }
  };
  // Looked up in the scene as it is now: a scene built anew (another weapon set, another item) shows its own.
  const target = shown === null ? null : resolve(scene, shown);
  const tooltip = target === null || tooltips === undefined ? null : tooltips.tooltip(target);
  const key = target === null ? '' : `${target.slot}/${target.kind === 'augment' ? target.index : ''}`;

  // Kept in view each time it opens on something else, at another size, or pinned (its pin's popups move it).
  useLayoutEffect(() => {
    if (popupRef.current !== null) {
      keepInView(popupRef.current);
    }
  }, [key, scale, pin.pinned]);
  const hover = (pointed: Pointed, next: PaperdollTarget) => ({
    onPointerEnter: enter(pointed),
    onPointerLeave: leave,
    onFocus: enter(pointed),
    onBlur: leave,
    onClick: () => onSelect?.(next),
  });

  let popup: ReactNode = null;

  if (tooltip !== null && target !== null) {
    const box = target.kind === 'item' ? target.item : target.socket;
    // Beside the box, on the side of the panel with more room.
    const right = box.x + box.width / 2 < scene.width / 2;
    const side: CSSProperties = right ? { left: (box.x + box.width) * scale } : { right: (scene.width - box.x) * scale };

    popup = (
      <div ref={popupRef} className="poe2-paperdoll-tooltip" style={{ position: 'absolute', top: box.y * scale, zIndex: 1, ...side }}>
        <TooltipView tooltip={tooltip} data={tooltips!.data} artUrl={tooltips!.artUrl} pin={{ pinned: pin.pinned, onToggle: pin.toggle }} />
      </div>
    );
  }

  return (
    <div className={['poe2-paperdoll', className].filter(Boolean).join(' ')} style={{ position: 'relative', width, height: scene.height * scale }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: scene.width, height: scene.height, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <Art art={scene.background} hiRes={hiRes} artUrl={artUrl} box={{ x: 0, y: 0, width: scene.width, height: scene.height }} />
        {scene.pieces.map((piece) => (
          <Art key={piece.id} art={piece} hiRes={hiRes} artUrl={artUrl} box={piece} />
        ))}
        {scene.slots.map((slot) => {
          const item = slot.item;

          if (item === null) {
            return slot.locked === null ? null : <Art key={slot.id} art={slot.locked} hiRes={hiRes} artUrl={artUrl} box={slot} />;
          }

          return (
            <div key={slot.id} data-slot={slot.id}>
              <button type="button" className="poe2-paperdoll-item" aria-label={itemLabel(item)} style={{ ...placed(item), padding: 0, border: 0, background: 'none' }} {...hover({ slot: slot.id, socket: null }, { kind: 'item', slot: slot.id, item })}>
                {item.image !== null && <img src={artUrl(item.image)} alt="" draggable={false} style={{ width: '100%', height: '100%' }} />}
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
                    style={{ ...placed(socket), padding: 0, border: 0, background: 'none' }}
                    {...hover({ slot: slot.id, socket: index }, { kind: 'augment', slot: slot.id, item, socket, index })}
                  >
                    <SocketArt socket={socket} artUrl={artUrl} />
                  </button>
                ),
              )}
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
          <div key={small.side} data-slot={small.slot}>
            <Art art={small} hiRes={hiRes} artUrl={artUrl} box={small} />
            {small.item !== null && small.item.image !== null && (
              <img className="poe2-paperdoll-other" src={artUrl(small.item.image)} alt={itemLabel(small.item)} draggable={false} style={placed(small.item)} />
            )}
          </div>
        ))}
      </div>
      {popup}
    </div>
  );
}
