/**
 * Draws a {@link PaperdollScene} from `@poe2-toolkit/paperdoll-scene`: the panel's art, each item's art in its slot, its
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

import type { DollArt, DollBox, DollTattooButton, PaperdollScene, SceneItem, SceneJewelSocket, SceneSlot, SceneSocket } from '@poe2-toolkit/paperdoll-scene';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { useHoverTooltip } from '@poe2-toolkit/tooltip-react';
import type { HoverTooltipLook, HoverTooltipProps, Rect } from '@poe2-toolkit/tooltip-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { TattooModal } from './TattooModal.js';
import type { TattooPanelProps } from './TattooPanel.js';

/** What a tooltip is asked for: an item in its slot, an augment in one of its sockets, or a jewel in a jewel socket. */
export type PaperdollTarget =
  | { kind: 'item'; slot: string; item: SceneItem }
  | { kind: 'augment'; slot: string; item: SceneItem; socket: SceneSocket; index: number }
  | { kind: 'jewel'; slot: string; item: SceneItem; socket: SceneJewelSocket; index: number };

/** What a click picks: an item, a socketed augment, or a slot with no item drawn in it (to put one there). */
export type PaperdollSelection = PaperdollTarget | { kind: 'slot'; slot: string };

/** What the tooltips are drawn with (tooltip-extractor's data, where the images are), and what each says. */
export interface PaperdollTooltips extends HoverTooltipLook {
  /**
   * The tooltip of an item, of an augment in its socket or of a jewel in its jewel socket (tooltip-core's
   * `buildTooltip`), or null for none: only that of what the pointer is on, a jewel's alone. `alt`: Alt is down,
   * which in the game both holds the tooltip and shows its advanced view: build it with `advanced: alt`. `held`: the
   * tooltip is held, by Alt or by its pin.
   */
  tooltip: (target: PaperdollTarget, state: { held: boolean; alt: boolean }) => Tooltip | null;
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
  /** The panel of the runes on the body, which the button on the doll opens over it: the tooltips of its runes, what a click on a socket does. */
  tattoos?: Pick<TattooPanelProps, 'onSelect' | 'tooltips'>;
  /** Called by that button in place of opening the panel: for an app that draws `TattooPanel` itself. */
  onTattoos?: () => void;
  className?: string;
}

/** A box as absolute CSS, in reference pixels. */
function placed(box: DollBox): CSSProperties {
  return { position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height };
}

/** The name of an item: its unique's, else its base's. */
function nameOf(item: SceneItem): string {
  return item.name;
}

function Art({ art, hiRes, artUrl, box }: { art: DollArt; hiRes: boolean; artUrl: (reference: string) => string; box: DollBox }) {
  return <img className="poe2-paperdoll-art" src={artUrl(hiRes ? art.image4k : art.image)} alt="" draggable={false} style={placed(box)} />;
}

/** How far past a socket's ring, in reference pixels, a finger still is on it. A mouse is on the ring alone, which leaves it the item under the sockets. */
export const SOCKET_REACH = 8;

/** A socket's box widened by its reach. */
function reach(box: DollBox): DollBox {
  return { x: box.x - SOCKET_REACH, y: box.y - SOCKET_REACH, width: box.width + 2 * SOCKET_REACH, height: box.height + 2 * SOCKET_REACH };
}

const COARSE_POINTER = '(pointer: coarse)';

/** No `matchMedia` (jsdom) reads as a mouse. */
function onPointerChange(changed: () => void): () => void {
  const query = window.matchMedia?.(COARSE_POINTER);

  query?.addEventListener('change', changed);

  return () => query?.removeEventListener('change', changed);
}

/** Whether the main pointer is a finger, as it is now: a tablet given a mouse changes it. On a server, a mouse. */
function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    onPointerChange,
    () => window.matchMedia?.(COARSE_POINTER).matches ?? false,
    () => false,
  );
}

/** What a tooltip is about, in the root's pixels (the view's top left its origin): an item's slot, or a socket's reach. */
function anchorOf(scene: PaperdollScene, target: PaperdollTarget, scale: number): Rect {
  const box = target.kind === 'item' ? scene.slots.find((slot) => slot.id === target.slot)! : reach(target.socket);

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
      <SocketButton key={index} className="poe2-paperdoll-jewel" socket={socket} artUrl={artUrl} hover={hover(index, socket)} />
    ),
  );
}

/** What makes a part of the doll a target: the pointer or the focus on it, a click. */
interface HoverProps extends HoverTooltipProps {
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

/**
 * A socket with an augment or a jewel in it: round as its ring is, so the pointer between two sockets is on the item. The
 * art in it takes no pointer, as its square corners would.
 */
function SocketButton({ className, socket, artUrl, hover }: { className: string; socket: SceneSocket | SceneJewelSocket; artUrl: (reference: string) => string; hover: HoverProps }) {
  const coarse = useCoarsePointer();

  return (
    <button
      type="button"
      className={className}
      aria-label={socket.name!}
      style={{ ...placed(coarse ? reach(socket) : socket), padding: coarse ? SOCKET_REACH : 0, border: 0, borderRadius: '50%', background: 'none', boxSizing: 'border-box' }}
      {...hover}
    >
      <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%', pointerEvents: 'none' }}>
        <SocketArt socket={socket} artUrl={artUrl} />
      </span>
    </button>
  );
}

/** The button of the runes on the body: the game's frame of a small button by its state, its sign over it. */
function TattooButton({ button, hiRes, artUrl, onClick }: { button: DollTattooButton; hiRes: boolean; artUrl: (reference: string) => string; onClick: () => void }) {
  const [state, setState] = useState<keyof DollTattooButton['frame']>('normal');
  const inside = { x: 0, y: 0, width: button.width, height: button.height };

  return (
    <button
      type="button"
      className="poe2-paperdoll-tattoos"
      aria-label="Tattooed Runes"
      style={{ ...placed(button), padding: 0, border: 0, background: 'none' }}
      onPointerEnter={() => setState('hover')}
      onPointerLeave={() => setState('normal')}
      onPointerDown={() => setState('pressed')}
      onPointerUp={() => setState('hover')}
      onClick={onClick}
    >
      <Art art={button.frame[state]} hiRes={hiRes} artUrl={artUrl} box={inside} />
      <Art art={button} hiRes={hiRes} artUrl={artUrl} box={inside} />
    </button>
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
  tattoos,
  onTattoos,
  className,
}: PaperdollViewProps) {
  const [tattoosOpen, setTattoosOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // The width is the view's: the panel shown from its top frame down.
  const scale = width / scene.view.width;
  const tips = useHoverTooltip<Pointed>({
    rootRef,
    width,
    look: tooltips,
    // Looked up in the scene as it is now: a scene built anew (another weapon set, another item) shows its own.
    tooltip: (pointed, state) => {
      const target = resolve(scene, pointed);

      return target === null ? null : tooltips!.tooltip(target, state);
    },
    // An item's whole slot, which its sockets are in, or a socket's reach. There is a tooltip, so there is a target.
    anchor: (pointed) => anchorOf(scene, resolve(scene, pointed)!, scale),
    scale: tooltipScale,
    className: 'poe2-paperdoll-tooltip',
  });
  const hover = (pointed: Pointed, next: PaperdollSelection): HoverProps => ({ ...tips.hover(pointed), onClick: () => onSelect?.(next) });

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
                {slot.emptyArt !== null && (
                  <img
                    className="poe2-paperdoll-empty"
                    src={artUrl(hiRes ? slot.emptyArt.image4k : slot.emptyArt.image)}
                    alt=""
                    draggable={false}
                    style={{ ...placed(slot), opacity: 'var(--poe2-paperdoll-empty-opacity, 0.35)', pointerEvents: 'none' }}
                  />
                )}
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
                        <img src={artUrl(hiRes ? (item.image4k ?? item.image) : item.image)} alt="" draggable={false} style={placed({ ...item, x: item.x - slot.x, y: item.y - slot.y })} />
                      )}
                    </button>
                    {item.sockets.map((socket, index) =>
                      socket.augment === null ? (
                        <span key={index} className="poe2-paperdoll-socket" style={{ ...placed(socket), pointerEvents: 'none' }}>
                          <SocketArt socket={socket} artUrl={artUrl} />
                        </span>
                      ) : (
                        <SocketButton
                          key={index}
                          className="poe2-paperdoll-socket"
                          socket={socket}
                          artUrl={artUrl}
                          hover={hover({ slot: slot.id, socket: index }, { kind: 'augment', slot: slot.id, item, socket, index })}
                        />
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
          {scene.tattoos !== null && (
            <TattooButton button={scene.tattoos.button} hiRes={hiRes} artUrl={artUrl} onClick={onTattoos ?? (() => setTattoosOpen(true))} />
          )}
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
      {tips.popup}
      {scene.tattoos !== null && tattoosOpen && (
        <TattooModal
          {...tattoos}
          tattoos={scene.tattoos}
          artUrl={artUrl}
          hiRes={hiRes}
          tooltipScale={tooltipScale}
          size={{ width, height: scene.view.height * scale }}
          onClose={() => setTattoosOpen(false)}
        />
      )}
    </div>
  );
}
