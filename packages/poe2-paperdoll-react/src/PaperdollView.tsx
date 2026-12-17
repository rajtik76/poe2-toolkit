/**
 * Draws a {@link PaperdollScene} from `@poe2-toolkit/paperdoll-core`: the panel's art, each item's art in its slot, its
 * sockets over it (the ring, then what the augment shows in it), the locked charm slots, the weapon set tabs and the
 * small slots with the other set's items. While the pointer or the focus is on an item, its tooltip shows beside it; on a
 * socket, the augment's, both drawn by `@poe2-toolkit/tooltip-react`. It lays out nothing: every box is the scene's.
 *
 * Every box is in the scene's reference pixels; the panel is drawn `width` wide and every box scaled alike. The tooltip
 * is not scaled: its text keeps the page's size, and it is moved to stay in the area it can be seen in. Restyle from the app's stylesheet: `.poe2-paperdoll` and its
 * `-item`, `-socket`, `-tab`, `-other`, `-tooltip` parts, and `--poe2-paperdoll-icon-inset` (how far in from the ring
 * an augment's own art is drawn, 18%).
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

/** What a socket shows: the ring, then the augment's socket art over it, or its own art inside the ring where it has none. */
/**
 * Moves the tooltip by what it overflows the area it can be seen in (tooltip-react's `clipBounds`): left by what
 * overflows the right edge, up by what overflows the bottom, never past the left or the top.
 */
function keepInView(popup: HTMLElement): void {
  popup.style.transform = '';

  const box = popup.getBoundingClientRect();
  const bounds = clipBounds(popup);
  const shift = (start: number, end: number, from: number, to: number) => {
    const over = end - (to - EDGE_MARGIN);

    return over > 0 ? -Math.min(over, Math.max(0, start - (from + EDGE_MARGIN))) : 0;
  };
  const x = shift(box.left, box.right, bounds.left, bounds.right);
  const y = shift(box.top, box.bottom, bounds.top, bounds.bottom);

  popup.style.transform = x === 0 && y === 0 ? '' : `translate(${x}px, ${y}px)`;
}

function SocketArt({ socket, artUrl }: { socket: SceneSocket; artUrl: (reference: string) => string }) {
  const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
  const inset = 'var(--poe2-paperdoll-icon-inset, 18%)';

  return (
    <>
      <img src={artUrl(socket.ring)} alt="" draggable={false} style={fill} />
      {socket.art !== null && <img src={artUrl(socket.art)} alt="" draggable={false} style={fill} />}
      {socket.art === null && socket.icon !== null && (
        <img src={artUrl(socket.icon)} alt="" draggable={false} style={{ position: 'absolute', inset, width: `calc(100% - 2 * ${inset})`, height: `calc(100% - 2 * ${inset})` }} />
      )}
    </>
  );
}

export function PaperdollView({ scene, artUrl, width = scene.width, hiRes = false, onWeaponSet, tooltips, onSelect, itemLabel = nameOf, className }: PaperdollViewProps) {
  const [target, setTarget] = useState<PaperdollTarget | null>(null);
  const pin = useTooltipPin();
  const popupRef = useRef<HTMLDivElement>(null);
  const scale = width / scene.width;
  const show = (next: PaperdollTarget) => () => {
    if (!pin.held) {
      setTarget(next);
    }
  };
  const hide = () => {
    if (!pin.held) {
      setTarget(null);
    }
  };
  const tooltip = target === null || tooltips === undefined ? null : tooltips.tooltip(target);

  // Kept in view each time it opens on something else.
  useLayoutEffect(() => {
    if (popupRef.current !== null) {
      keepInView(popupRef.current);
    }
  }, [target, tooltip]);
  const hover = (next: PaperdollTarget) => ({ onPointerEnter: show(next), onPointerLeave: hide, onFocus: show(next), onBlur: hide, onClick: () => onSelect?.(next) });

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
              <button type="button" className="poe2-paperdoll-item" aria-label={itemLabel(item)} style={{ ...placed(item), padding: 0, border: 0, background: 'none' }} {...hover({ kind: 'item', slot: slot.id, item })}>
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
                    {...hover({ kind: 'augment', slot: slot.id, item, socket, index })}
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
