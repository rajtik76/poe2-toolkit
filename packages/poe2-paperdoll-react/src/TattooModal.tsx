/** The panel of the runes on the body over the whole doll, as high as the doll lets it, so that a finger hits a socket on a phone too. */

import { useEffect, useRef } from 'react';

import { TattooPanel } from './TattooPanel.js';
import type { TattooPanelProps } from './TattooPanel.js';

/** How much of the doll's height the panel takes. */
const HEIGHT = 0.94;

export interface TattooModalProps extends Omit<TattooPanelProps, 'width' | 'className'> {
  /** The doll it covers, on the page. */
  size: { width: number; height: number };
  onClose: () => void;
}

export function TattooModal({ size, onClose, ...panel }: TattooModalProps) {
  const closer = useRef<HTMLButtonElement>(null);
  const { width, height } = panel.tattoos.panel;

  // The focus goes in with it and back to where it was: the button on the doll.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;

    closer.current!.focus({ preventScroll: true });

    return () => before?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', escape);

    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);

  return (
    <div
      className="poe2-tattoos-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Tattooed Runes"
      style={{ position: 'absolute', inset: 0, zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--poe2-tattoos-backdrop, rgb(0 0 0 / 70%))' }}
      // Beside the panel, not on it.
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div style={{ position: 'relative' }}>
        <TattooPanel {...panel} width={Math.min(size.width, (size.height * HEIGHT * width) / height)} />
        <button
          ref={closer}
          type="button"
          className="poe2-tattoos-close"
          aria-label="Close"
          style={{ position: 'absolute', top: 0, left: '100%', width: 44, height: 44, padding: 0, border: 0, background: 'none', color: 'var(--poe2-tattoos-close, #e8dcc0)', fontSize: 28, lineHeight: 1 }}
          onClick={onClose}
        >
          ×
        </button>
      </div>
    </div>
  );
}
