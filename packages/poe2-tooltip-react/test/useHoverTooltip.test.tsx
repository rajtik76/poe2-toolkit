/** The hover tooltip on a small view of two parts: what it opens, holds, places and closes. */

import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { placeTooltip, POPUP_CLOSE_DELAY, useHoverTooltip } from '../src/index.js';
import type { HoverTooltipOptions } from '../src/index.js';
import { resized } from './setup.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });
const term = (text: string) => ({ term: text, definition: 'A part of the view.' });
const DATA: TooltipData = {
  colours: { title: '#e7b478' },
  keywords: { left: term('left'), right: term('right') },
  art: {
    passive: { headers: { normal: header('normal'), notable: header('notable'), keystone: header('keystone'), jewel: header('jewel') } },
    gem: { title: 'gem-title', titleLineage: 'gem-title-lineage', background: 'gem-bg', statLine: 'gem-band', separator: 'gem-sep', iconFrame: 'gem-frame', tabActive: header('tab-on'), tabInactive: header('tab-off'), tabDivider: 'tab-line' },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {},
  strings: {},
  images: {},
  frames: {},
};
const TOOLTIP = (id: string): Tooltip => buildTooltip({ kind: 'keyword', id }, DATA);

let host: HTMLDivElement;
let root: Root;
let states: { held: boolean; alt: boolean }[];

function View(options: Partial<HoverTooltipOptions<string>>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { hover, popup } = useHoverTooltip<string>({
    rootRef,
    width: 400,
    look: { data: DATA, artUrl: (reference) => `/art/${reference}` },
    tooltip: (pointed, state) => {
      states.push(state);

      return pointed === 'none' ? null : TOOLTIP(pointed);
    },
    anchor: (pointed) => ({ left: pointed === 'left' ? 10 : 350, top: 20, width: 40, height: 40 }),
    className: 'tip',
    ...options,
  });

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      {['left', 'right', 'none'].map((part) => (
        <button key={part} type="button" id={part} {...hover(part)} />
      ))}
      {popup}
    </div>
  );
}

const draw = (options: Partial<HoverTooltipOptions<string>> = {}) => act(() => root.render(<View {...options} />));
/** React hears a pointer entering through `pointerover`, leaving through `pointerout`. */
const pointer = (type: 'over' | 'out', id: string) => act(() => void host.querySelector(`#${id}`)!.dispatchEvent(new MouseEvent(`pointer${type}`, { bubbles: true })));
const key = (type: 'keydown' | 'keyup', name: string) => act(() => void window.dispatchEvent(new KeyboardEvent(type, { key: name, cancelable: true })));
const wait = () => act(() => void vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
const tip = () => host.querySelector<HTMLElement>('.tip');

beforeEach(() => {
  vi.useFakeTimers();
  states = [];
  resized.length = 0;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('useHoverTooltip', () => {
  it('opens beside what the pointer or the focus is on, and closes a moment after it leaves', () => {
    draw();
    expect(tip()).toBeNull();
    pointer('over', 'left');
    expect(tip()!.textContent).toContain('left');
    // On the left half, so to its right: 10 + 40 and the gap.
    expect([tip()!.style.left, tip()!.style.pointerEvents, tip()!.style.transform]).toEqual(['54px', 'none', '']);
    pointer('out', 'left');
    expect(tip()).not.toBeNull();
    wait();
    expect(tip()).toBeNull();
    act(() => host.querySelector<HTMLElement>('#right')!.focus());
    expect(tip()!.textContent).toContain('right');
  });

  it('shows none where there is none, or nothing to draw it with', () => {
    draw();
    pointer('over', 'none');
    expect(tip()).toBeNull();
    draw({ look: undefined });
    pointer('over', 'left');
    expect(tip()).toBeNull();
  });

  it('stays while Alt holds it and takes the pointer, then goes to what the pointer is on', () => {
    draw();
    pointer('over', 'left');
    pointer('out', 'left');
    key('keydown', 'Alt');
    wait();
    expect(tip()!.style.pointerEvents).toBe('auto');
    expect(states.at(-1)).toEqual({ held: true, alt: true });
    pointer('over', 'right');
    expect(tip()!.textContent).toContain('left');
    pointer('out', 'right');
    pointer('over', 'right');
    key('keyup', 'Alt');
    expect(tip()!.textContent).toContain('right');
  });

  it('takes its scale and the classes of the app, and places itself again when its size changes', () => {
    draw({ scale: 1.5, look: { data: DATA, artUrl: (reference) => reference, className: 'mine', gemTooltip: () => null } });
    pointer('over', 'left');
    expect(tip()!.style.transform).toBe('scale(1.5)');
    expect(tip()!.querySelector('.mine')).not.toBeNull();
    tip()!.style.left = '0px';
    act(() => resized.at(-1)!.callback([], {} as ResizeObserver));
    expect(tip()!.style.left).toBe('54px');
    pointer('out', 'left');
    wait();
    expect(resized.at(-1)!.disconnected).toBe(true);
  });

  it('holds a tooltip wider than the area to it, before its scale, and leaves the others their width', () => {
    const area = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(412);
    const drawn = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 100));

    draw({ scale: 2 });
    pointer('over', 'left');
    // 412 less a margin of 8 on each side.
    expect(tip()!.style.maxWidth).toBe('198px');
    drawn.mockReturnValue(new DOMRect(0, 0, 300, 100));
    act(() => resized.at(-1)!.callback([], {} as ResizeObserver));
    expect(tip()!.style.maxWidth).toBe('');
    area.mockRestore();
    drawn.mockRestore();
  });

  describe('by a touch', () => {
    /** The events of a finger on a part, whose box is empty at (0, 0): `x` off 0 is off the part. */
    const touch = (type: string, target: EventTarget, x = 0) =>
      act(() => void target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX: x })));
    const part = (id: string) => host.querySelector(`#${id}`)!;
    /** As iOS gives them: no focus, the leave before the click. */
    const tap = (id: string) => ['pointerover', 'pointerdown', 'pointerup', 'pointerout'].forEach((type) => touch(type, part(id)));

    it('stays after a tap, goes to the next part tapped, and closes by a touch elsewhere', () => {
      draw();
      tap('left');
      wait();
      expect(tip()!.textContent).toContain('left');
      tap('right');
      wait();
      expect(tip()!.textContent).toContain('right');
      touch('pointerdown', tip()!.firstElementChild!);
      wait();
      expect(tip()).not.toBeNull();
      touch('pointerdown', document.body);
      wait();
      expect(tip()).toBeNull();
    });

    it('takes the finger once the tap is over, so its links and its pin can be tapped, and its cross closes it', () => {
      const press = (target: HTMLElement) => {
        touch('pointerdown', target);
        // A browser takes the focus off the part before the click.
        act(() => part('left').dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
        act(() => target.click());
        wait();
      };
      const pin = () => tip()!.querySelector<HTMLElement>('button')!;

      draw();
      tap('left');
      // Android gives the part the focus after the finger has left it. The click is still to come.
      act(() => part('left').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
      expect(tip()!.style.pointerEvents).toBe('none');
      wait();
      expect(tip()!.style.pointerEvents).toBe('auto');
      press(tip()!.firstElementChild as HTMLElement);
      expect(tip()!.style.pointerEvents).toBe('auto');
      press(pin());
      touch('pointerdown', document.body);
      wait();
      expect(tip()!.textContent).toContain('left');
      press(pin());
      expect(tip()).toBeNull();
      // A mouse after it: the pointer goes through again.
      pointer('over', 'right');
      expect(tip()!.style.pointerEvents).toBe('none');
    });

    it('closes when the focus moves on from the part, as to an editor the tap opened', () => {
      draw();
      tap('left');
      act(() => part('left').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
      wait();
      act(() => part('left').dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
      wait();
      expect(tip()).toBeNull();
    });

    it('is over once the cross of its pin closes it: the focus after it opens and closes as ever', () => {
      draw();
      tap('left');
      wait();

      const toggle = () => {
        const pin = tip()!.querySelector<HTMLElement>('button')!;

        touch('pointerdown', pin);
        act(() => pin.click());
      };

      toggle();
      toggle();

      expect(tip()).toBeNull();
      act(() => part('left').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
      expect(tip()!.style.pointerEvents).toBe('none');
      act(() => part('left').dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
      wait();
      expect(tip()).toBeNull();
    });

    it('closes by a mouse pressed elsewhere too, which never came over the part; one it did keeps to its leave', () => {
      const press = () => act(() => void document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })));

      draw();
      tap('left');
      press();
      wait();
      expect(tip()).toBeNull();
      pointer('over', 'left');
      press();
      wait();
      expect(tip()).not.toBeNull();
    });

    it('closes when the finger is lifted off the part, or the browser takes it to scroll', () => {
      draw();
      touch('pointerover', part('left'));
      touch('pointerout', part('left'), 50);
      wait();
      expect(tip()).toBeNull();
      touch('pointerover', part('left'));
      touch('pointercancel', part('left'));
      touch('pointerout', part('left'));
      wait();
      expect(tip()).toBeNull();
    });
  });

  it('lets go of a pinned tooltip whose part is gone, so the next one opens', () => {
    draw();
    pointer('over', 'left');
    act(() => host.querySelector<HTMLElement>('.tip button')!.click());
    pointer('out', 'left');
    wait();
    expect(tip()!.style.pointerEvents).toBe('auto');

    const without: Partial<HoverTooltipOptions<string>> = { tooltip: (pointed) => (pointed === 'left' ? null : TOOLTIP(pointed)) };

    draw(without);
    expect(tip()).toBeNull();
    pointer('over', 'right');
    expect(tip()!.textContent).toContain('right');
  });

  it('needs no class', () => {
    function Bare() {
      const rootRef = useRef<HTMLDivElement>(null);
      const { hover, popup } = useHoverTooltip<string>({ rootRef, width: 100, look: { data: DATA, artUrl: String }, tooltip: TOOLTIP, anchor: () => ({ left: 0, top: 0, width: 1, height: 1 }) });

      return <div ref={rootRef}><button type="button" id="left" {...hover('left')} />{popup}</div>;
    }

    act(() => root.render(<Bare />));
    pointer('over', 'left');
    expect(host.querySelector('#left')!.nextElementSibling!.hasAttribute('class')).toBe(false);
  });
});

describe('placeTooltip', () => {
  const area = { left: 0, top: 0, width: 1000, height: 800 };
  const anchor = (left: number, top: number) => ({ left, top, width: 50, height: 50 });

  it('puts it right of what it is about, or left first, level with its top', () => {
    expect(placeTooltip(anchor(100, 100), { width: 200, height: 100 }, area, true)).toEqual({ left: 154, top: 100 });
    // No room on the left: the right.
    expect(placeTooltip(anchor(100, 100), { width: 200, height: 100 }, area, false)).toEqual({ left: 154, top: 100 });
    expect(placeTooltip(anchor(900, 100), { width: 200, height: 100 }, area, true)).toEqual({ left: 696, top: 100 });
  });

  it('slides it up the side to stay in the area', () => {
    expect(placeTooltip(anchor(100, 750), { width: 200, height: 100 }, area, true)).toEqual({ left: 154, top: 700 });
  });

  it('puts one too wide for either side below, else above, slid along to stay in the area', () => {
    expect(placeTooltip(anchor(400, 100), { width: 960, height: 100 }, area, true)).toEqual({ left: 40, top: 154 });
    expect(placeTooltip(anchor(400, 700), { width: 960, height: 200 }, area, true)).toEqual({ left: 40, top: 496 });
  });

  it('puts one that fits nowhere on the side with the most room, moved into the area: over what it is about, not out of sight', () => {
    expect(placeTooltip(anchor(400, 400), { width: 990, height: 790 }, area, true)).toEqual({ left: 10, top: 0 });
    // Too wide for any side: on the left, its left edge at the area's.
    expect(placeTooltip(anchor(500, 100), { width: 600, height: 750 }, area, true)).toEqual({ left: 0, top: 50 });
  });
});
