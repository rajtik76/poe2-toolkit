import { act, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFitWidth, ZOOM_LIMITS } from '../src/paperdoll/useFitWidth';
import { render, unmountAll } from './dom';

/** The stage's box, as a browser lays it out: jsdom lays nothing out. */
function layOut(width: number, height: number, scroll = { width: 2000, height: 1000 }): void {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scroll.width);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scroll.height);
}

function Stage({ onChild, zoomable }: { onChild?: () => void; zoomable?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const { width, zoom } = useFitWidth(stage, 2, 490, zoomable);

  return (
    <div className="stage" ref={stage} style={{ padding: '10px', border: '2px solid' }}>
      <button type="button" className="fit" data-zoom={zoom} onClick={onChild}>
        {width}
      </button>
    </div>
  );
}

const stage = (host: HTMLElement) => host.querySelector<HTMLElement>('.stage')!;
const fit = (host: HTMLElement) => host.querySelector<HTMLElement>('.fit')!;
const wheel = (host: HTMLElement, deltaY: number) =>
  act(() => {
    stage(host).dispatchEvent(new WheelEvent('wheel', { deltaY, clientX: 100, clientY: 50, bubbles: true, cancelable: true }));
  });
/** A pointer event; a move with the main button held unless `buttons` says otherwise. */
const pointer = (target: EventTarget, type: string, clientX: number, button = 0, buttons = type === 'pointermove' ? 1 : 0) =>
  act(() => {
    target.dispatchEvent(new PointerEvent(type, { clientX, clientY: 0, button, buttons, bubbles: true }));
  });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useFitWidth', () => {
  it('draws at the fallback width until the stage is laid out', () => {
    expect(fit(render(<Stage />)).textContent).toBe('490');
  });

  it("fills the stage's box less its padding and border, the scrollbars' room in it, at the panel's proportions", () => {
    layOut(1000, 300);

    // 1000 - 2 x 12 wide, (300 - 2 x 12) x 2 by the height: the height holds it.
    expect(fit(render(<Stage />)).textContent).toBe(String((300 - 24) * 2));
  });

  it('zooms by the wheel about the pointer, between its limits, and fills the stage again on a double click', () => {
    layOut(1000, 1000);
    const host = render(<Stage />);
    const event = new WheelEvent('wheel', { deltaY: -100, cancelable: true });

    act(() => {
      stage(host).dispatchEvent(event);
    });
    // The page does not scroll: the wheel is the doll's.
    expect(event.defaultPrevented).toBe(true);
    expect(Number(fit(host).dataset['zoom'])).toBeCloseTo(Math.exp(0.1));

    wheel(host, -100_000);
    expect(Number(fit(host).dataset['zoom'])).toBe(ZOOM_LIMITS.max);
    wheel(host, 100_000);
    expect(Number(fit(host).dataset['zoom'])).toBe(ZOOM_LIMITS.min);

    act(() => {
      stage(host).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(fit(host).dataset['zoom']).toBe('1');
  });

  it('leaves the wheel to what is in the stage when it is not zoomable', () => {
    layOut(1000, 1000);
    const host = render(<Stage zoomable={false} />);
    const event = new WheelEvent('wheel', { deltaY: -100, cancelable: true });

    act(() => {
      stage(host).dispatchEvent(event);
    });
    expect([event.defaultPrevented, fit(host).dataset['zoom']]).toEqual([false, '1']);
    unmountAll();
  });

  it('keeps the point under the pointer there while it zooms', () => {
    layOut(1000, 1000);
    const host = render(<Stage />);

    // 100 px into 2000: a 20th of the content, which stays 100 px from the stage's left.
    wheel(host, -100);
    expect(stage(host).scrollLeft).toBe(0);
    // With no content laid out yet, no division by nothing.
    layOut(1000, 1000, { width: 0, height: 0 });
    wheel(host, -100);
    expect(Number.isFinite(stage(host).scrollLeft)).toBe(true);
  });

  it('drags the stage by a held pointer, and a click that ends a drag picks nothing', () => {
    vi.useFakeTimers();
    layOut(1000, 1000);
    const onChild = vi.fn();
    const host = render(<Stage onChild={onChild} />);

    // A move with no pointer held, or held by another button, drags nothing.
    pointer(window, 'pointermove', 50);
    pointer(stage(host), 'pointerdown', 100, 2);
    pointer(window, 'pointermove', 50);

    // Held: a move within the slop is still a click.
    pointer(stage(host), 'pointerdown', 100);
    pointer(window, 'pointermove', 102);
    pointer(window, 'pointerup', 102);
    act(() => fit(host).click());
    expect(onChild).toHaveBeenCalledTimes(1);
    act(() => vi.runAllTimers());

    pointer(stage(host), 'pointerdown', 100);
    pointer(window, 'pointermove', 40);
    pointer(window, 'pointerup', 40);
    act(() => fit(host).click());
    expect(onChild).toHaveBeenCalledTimes(1);

    // The drag over, a click picks again.
    act(() => vi.runAllTimers());
    act(() => fit(host).click());
    expect(onChild).toHaveBeenCalledTimes(2);
  });

  it('ends a drag let go outside the window, or taken over by the browser, so a plain move then scrolls nothing', () => {
    vi.useFakeTimers();
    layOut(1000, 1000);
    const host = render(<Stage />);

    // Held, a drag scrolls the stage.
    pointer(stage(host), 'pointerdown', 100);
    pointer(window, 'pointermove', 40);
    expect(stage(host).scrollLeft).toBe(60);
    pointer(window, 'pointerup', 40);
    act(() => vi.runAllTimers());
    stage(host).scrollLeft = 0;

    // Let go outside the window: no pointerup, and the next move has no button held.
    pointer(stage(host), 'pointerdown', 100);
    pointer(window, 'pointermove', 100, 0, 0);
    pointer(window, 'pointermove', 40);
    expect(stage(host).scrollLeft).toBe(0);

    // A touch the browser takes over: pointercancel.
    pointer(stage(host), 'pointerdown', 100);
    pointer(window, 'pointercancel', 100);
    act(() => vi.runAllTimers());
    pointer(window, 'pointermove', 40);
    expect(stage(host).scrollLeft).toBe(0);
  });
});
