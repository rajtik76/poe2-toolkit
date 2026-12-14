/**
 * The game's way to keep a tooltip open: while Alt is held (Option on a Mac) the tooltip holds still and takes the
 * pointer, so its links and its pin can be reached; the pin keeps it open until its cross closes it, or Escape does.
 * The app reads {@link TooltipPin.held} to stop moving the tooltip with the pointer and to keep it when the pointer
 * leaves the node.
 */

import { useCallback, useEffect, useState } from 'react';

export interface TooltipPin {
  /** Alt is down. */
  frozen: boolean;
  /** The pin was clicked: the tooltip stays open until {@link TooltipPin.unpin}. */
  pinned: boolean;
  /** Frozen or pinned: hold the tooltip where it is and let the pointer onto it. */
  held: boolean;
  /** For the pin button: pins an open tooltip, closes a pinned one. */
  toggle: () => void;
  unpin: () => void;
}

export function useTooltipPin(): TooltipPin {
  const [frozen, setFrozen] = useState(false);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const down = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') {
        // The browser's own use of Alt (the menu bar on Windows and Linux) would take the focus away.
        event.preventDefault();
        setFrozen(true);
      } else if (event.key === 'Escape') {
        setPinned(false);
      }
    };
    const up = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') {
        setFrozen(false);
      }
    };
    // A key let go in another window never reaches this one.
    const blur = (): void => setFrozen(false);

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);

    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const toggle = useCallback(() => setPinned((value) => !value), []);
  const unpin = useCallback(() => setPinned(false), []);

  return { frozen, pinned, held: frozen || pinned, toggle, unpin };
}
