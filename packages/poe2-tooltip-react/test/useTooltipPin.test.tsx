import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useTooltipPin } from '../src/index.js';
import type { TooltipPin } from '../src/index.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let pin: TooltipPin;

function Probe({ onPin }: { onPin: (value: TooltipPin) => void }) {
  const value = useTooltipPin();

  useEffect(() => onPin(value));

  return null;
}

beforeEach(() => {
  host = document.createElement('div');
  root = createRoot(host);
  act(() =>
    root.render(
      <Probe
        onPin={(value) => {
          pin = value;
        }}
      />,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
});

const key = (type: 'keydown' | 'keyup', name: string): KeyboardEvent => {
  const event = new KeyboardEvent(type, { key: name, cancelable: true });
  act(() => window.dispatchEvent(event));

  return event;
};

describe('useTooltipPin', () => {
  it('holds the tooltip while Alt is down and lets go when it comes up', () => {
    expect(pin).toMatchObject({ frozen: false, pinned: false, held: false });

    const down = key('keydown', 'Alt');
    expect(down.defaultPrevented).toBe(true);
    expect(pin).toMatchObject({ frozen: true, held: true });

    key('keyup', 'Alt');
    expect(pin).toMatchObject({ frozen: false, held: false });
  });

  it('lets go when the window loses focus with Alt down', () => {
    key('keydown', 'Alt');
    act(() => window.dispatchEvent(new Event('blur')));

    expect(pin.frozen).toBe(false);
  });

  it('pins with the button until the cross, Escape or unpin closes it', () => {
    act(() => pin.toggle());
    expect(pin).toMatchObject({ pinned: true, held: true });

    act(() => pin.toggle());
    expect(pin.pinned).toBe(false);

    act(() => pin.toggle());
    key('keydown', 'Escape');
    expect(pin.pinned).toBe(false);

    act(() => pin.toggle());
    act(() => pin.unpin());
    expect(pin.pinned).toBe(false);
  });

  it('ignores other keys', () => {
    key('keydown', 'Shift');
    key('keyup', 'Shift');

    expect(pin).toMatchObject({ frozen: false, pinned: false });
  });
});
