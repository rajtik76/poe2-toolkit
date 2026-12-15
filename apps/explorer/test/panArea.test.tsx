import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PanArea, clampOffset } from '../src/tooltips/PanArea';
import type { Offset } from '../src/tooltips/PanArea';
import { layOutStage, render, translation, unmountAll } from './dom';

const rect = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height);

const offsetOf = (host: HTMLElement): Offset => translation(host.querySelector<HTMLElement>('.tooltip-frame')!);

beforeEach(() => {
  layOutStage();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function pointer(target: Element, type: string, x: number, y: number, init: PointerEventInit = {}) {
  act(() => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: y, ...init }));
  });
}

function wheel(target: Element, init: WheelEventInit): WheelEvent {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });

  act(() => {
    target.dispatchEvent(event);
  });

  return event;
}

function mount() {
  const clicked = vi.fn();
  const host = render(
    <PanArea>
      <button type="button" onClick={clicked}>
        pin
      </button>
    </PanArea>,
  );

  return { host, area: host.querySelector('.tooltip-pan')!, button: host.querySelector('button')!, clicked };
}

describe('clampOffset', () => {
  const stage = rect(0, 0, 800, 600);
  const frame = rect(300, 250, 200, 100);

  it('keeps an offset that leaves the frame in the stage', () => {
    expect(clampOffset({ x: 120, y: -80 }, frame, stage, { x: 0, y: 0 })).toEqual({ x: 120, y: -80 });
  });

  it('keeps 48 px of the frame inside, on every side, from where the frame sits with no offset', () => {
    expect(clampOffset({ x: 9999, y: 9999 }, frame, stage, { x: 0, y: 0 })).toEqual({ x: 452, y: 302 });
    expect(clampOffset({ x: -9999, y: -9999 }, frame, stage, { x: 0, y: 0 })).toEqual({ x: -452, y: -302 });
    // The frame already moved by 100, 50: the limits stay where they were.
    expect(clampOffset({ x: 9999, y: -9999 }, rect(400, 300, 200, 100), stage, { x: 100, y: 50 })).toEqual({ x: 452, y: -302 });
  });
});

describe('PanArea', () => {
  it('drags the tooltip once the pointer moves past the threshold, and swallows the click the drag ends in', () => {
    const { host, area, button, clicked } = mount();

    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointermove', 102, 101);
    expect(offsetOf(host)).toEqual({ x: 0, y: 0 });
    expect(area.classList.contains('dragging')).toBe(false);

    pointer(button, 'pointermove', 160, 130);
    expect(offsetOf(host)).toEqual({ x: 60, y: 30 });
    expect(area.classList.contains('dragging')).toBe(true);
    // Past the stage, followed on the window, it stops with the frame's edge still in.
    pointer(document.body, 'pointermove', 5000, 130);
    expect(offsetOf(host)).toEqual({ x: 452, y: 30 });

    pointer(button, 'pointerup', 5000, 130);
    expect(area.classList.contains('dragging')).toBe(false);
    act(() => button.click());
    expect(clicked).not.toHaveBeenCalled();
    // The next click is a click again.
    act(() => button.click());
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('leaves a click that barely moves a click, and ignores other buttons and other pointers', () => {
    const { host, button, clicked } = mount();

    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointermove', 101, 102);
    pointer(button, 'pointerup', 101, 102);
    act(() => button.click());
    expect(clicked).toHaveBeenCalledTimes(1);

    pointer(button, 'pointerdown', 100, 100, { button: 2 });
    pointer(button, 'pointermove', 200, 200);
    expect(offsetOf(host)).toEqual({ x: 0, y: 0 });
    // Letting go of a press that was no drag swallows nothing.
    pointer(button, 'pointerup', 200, 200, { button: 2 });
    act(() => button.click());
    expect(clicked).toHaveBeenCalledTimes(2);

    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointermove', 200, 200, { pointerId: 2 });
    pointer(button, 'pointerup', 200, 200, { pointerId: 2 });
    expect(offsetOf(host)).toEqual({ x: 0, y: 0 });
    // The press is still followed: a second one replaces it.
    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointercancel', 100, 100);
    pointer(button, 'pointermove', 200, 200);
    expect(offsetOf(host)).toEqual({ x: 0, y: 0 });
  });

  it('forgets a drag let go outside, so the next press clicks', () => {
    const { button, clicked } = mount();

    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointermove', 200, 100);
    pointer(button, 'pointerup', 200, 100);
    // No click followed the drag: the next press starts afresh.
    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointerup', 100, 100);
    act(() => button.click());
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('pans with the wheel, in pixels or in lines, and leaves Ctrl with the wheel to the browser', () => {
    const { host, area } = mount();

    const pixels = wheel(area, { deltaX: 10, deltaY: 40 });
    expect(pixels.defaultPrevented).toBe(true);
    expect(offsetOf(host)).toEqual({ x: -10, y: -40 });

    wheel(area, { deltaY: 2, deltaMode: WheelEvent.DOM_DELTA_LINE });
    expect(offsetOf(host)).toEqual({ x: -10, y: -72 });

    const zoom = wheel(area, { deltaY: 100, ctrlKey: true });
    expect(zoom.defaultPrevented).toBe(false);
    expect(offsetOf(host)).toEqual({ x: -10, y: -72 });
  });

  it('centres the tooltip on a double click on the empty stage, not on the tooltip', () => {
    const { host, area, button } = mount();

    wheel(area, { deltaX: 30, deltaY: 30 });
    act(() => {
      button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(offsetOf(host)).toEqual({ x: -30, y: -30 });

    act(() => {
      area.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(offsetOf(host)).toEqual({ x: 0, y: 0 });
  });


  it('stops following a press when it goes mid-drag', () => {
    const { button } = mount();
    const removed = vi.spyOn(window, 'removeEventListener');

    pointer(button, 'pointerdown', 100, 100);
    pointer(button, 'pointermove', 200, 100);
    unmountAll();
    expect(removed.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']));
  });
});
