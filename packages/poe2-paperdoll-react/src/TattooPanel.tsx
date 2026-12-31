/**
 * Draws the panel of the runes tattooed on the body ({@link SceneTattoos}): the game's panel, whose art has the empty
 * sockets, and each rune's art in its socket, its tooltip beside it. PaperdollView opens it over the doll; an app that
 * wants it elsewhere, beside the doll as in the game, draws it itself.
 */

import type { SceneTattoo, SceneTattoos } from '@poe2-toolkit/paperdoll-scene';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { useHoverTooltip } from '@poe2-toolkit/tooltip-react';
import type { HoverTooltipLook } from '@poe2-toolkit/tooltip-react';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

/** What the runes' tooltips are drawn with, and what each says. */
export interface TattooTooltips extends HoverTooltipLook {
  /** The tooltip of the rune in a socket (tooltip-core's `buildTooltip` of the augment, socketed in the socket's `slots`), or null for none. */
  tooltip: (socket: SceneTattoo, index: number, state: { held: boolean; alt: boolean }) => Tooltip | null;
}

export interface TattooPanelProps {
  tattoos: SceneTattoos;
  /** The URL of an image's PNG, given a DDS path or a UIImages sprite name. */
  artUrl: (reference: string) => string;
  /** The panel's width on the page, in CSS pixels; the scene's own when unset. */
  width?: number;
  /** Draws the panel's 4K art. */
  hiRes?: boolean;
  /** Called with the socket a click or Enter picks, by its place: with it, an empty socket is a button too. */
  onSelect?: (index: number) => void;
  tooltips?: TattooTooltips;
  tooltipScale?: number;
  className?: string;
}

/** How far past a socket's ring a press still is on it, in the panel's reference pixels: as far as the sockets beside it let it, for a finger. */
const REACH = 6;

const FILL: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

export function TattooPanel({ tattoos, artUrl, width = tattoos.panel.width, hiRes = false, onSelect, tooltips, tooltipScale = 1, className }: TattooPanelProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { panel, sockets } = tattoos;
  const scale = width / panel.width;
  const placed = ({ x, y, width: w, height: h }: SceneTattoo, reach = 0) => ({ left: (x - reach) * scale, top: (y - reach) * scale, width: (w + 2 * reach) * scale, height: (h + 2 * reach) * scale });
  const tips = useHoverTooltip<number>({
    rootRef,
    width,
    look: tooltips,
    // The sockets are the game's five, so the one pointed at is always there; its rune may be gone.
    tooltip: (index, state) => (sockets[index]!.rune === null ? null : tooltips!.tooltip(sockets[index]!, index, state)),
    anchor: (index) => placed(sockets[index]!),
    scale: tooltipScale,
    className: 'poe2-paperdoll-tooltip',
  });

  return (
    <div ref={rootRef} className={['poe2-tattoos', className].filter(Boolean).join(' ')} style={{ position: 'relative', width, height: panel.height * scale }}>
      <img src={artUrl(hiRes ? panel.image4k : panel.image)} alt="" draggable={false} style={FILL} />
      {sockets.map((socket, index) => {
        const { rune, name, art, problem, itemClass } = socket;

        return rune === null && onSelect === undefined ? null : (
          <button
            key={index}
            type="button"
            className="poe2-tattoo"
            aria-label={name ?? `Empty ${itemClass} socket`}
            data-problem={problem ?? undefined}
            style={{ position: 'absolute', ...placed(socket, REACH), padding: 0, border: 0, background: 'none' }}
            {...tips.hover(index)}
            onClick={() => onSelect?.(index)}
          >
            {art !== null && <img src={artUrl(art)} alt="" draggable={false} style={{ ...FILL, inset: REACH * scale, width: socket.width * scale, height: socket.height * scale }} />}
          </button>
        );
      })}
      {tips.popup}
    </div>
  );
}
