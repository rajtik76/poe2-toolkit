import { afterEach, describe, expect, it, vi } from 'vitest';

import { clipBounds, EDGE_MARGIN, placePopup } from '../src/popupPlacement.js';

const window1000 = { left: 0, top: 0, right: 1000, bottom: 800 };

describe('placePopup', () => {
  it('leaves a popup that fits below its word where it is', () => {
    expect(placePopup({ left: 100, right: 400, top: 120, bottom: 300, height: 180 }, { top: 100 }, window1000)).toEqual({
      shiftX: 0,
      above: false,
    });
  });

  it('moves it left by what overflows the right edge, never past the left one', () => {
    expect(placePopup({ left: 800, right: 1100, top: 120, bottom: 300, height: 180 }, { top: 100 }, window1000).shiftX).toBe(
      -(100 + EDGE_MARGIN),
    );
    // A panel from 400 to 900: a popup at its left edge that overflows by more than the room left of it.
    expect(placePopup({ left: 410, right: 900, top: 120, bottom: 300, height: 180 }, { top: 100 }, { ...window1000, left: 400, right: 900 }).shiftX).toBe(
      -2,
    );
  });

  it('holds a popup wider than the area to its width, at its left edge', () => {
    expect(placePopup({ left: 500, right: 900, top: 120, bottom: 300, height: 180 }, { top: 100 }, { left: 400, top: 0, right: 700, bottom: 800 })).toEqual({
      shiftX: -(100 - EDGE_MARGIN),
      above: false,
      maxWidth: 300 - 2 * EDGE_MARGIN,
    });
    expect(placePopup({ left: 0, right: 100, top: 0, bottom: 10, height: 10 }, { top: 0 }, { left: 0, top: 0, right: 10, bottom: 800 }).maxWidth).toBe(0);
  });

  it('opens above when it overflows the bottom and fits above, inside the area', () => {
    expect(placePopup({ left: 0, right: 100, top: 700, bottom: 900, height: 200 }, { top: 680 }, window1000).above).toBe(true);
    expect(placePopup({ left: 0, right: 100, top: 150, bottom: 900, height: 750 }, { top: 130 }, window1000).above).toBe(false);
    expect(placePopup({ left: 0, right: 100, top: 400, bottom: 600, height: 200 }, { top: 380 }, { ...window1000, top: 300, bottom: 550 }).above).toBe(false);
  });
});

describe('clipBounds', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is the window, cut down by every ancestor that clips its content', () => {
    Object.assign(window, { innerWidth: 1200, innerHeight: 900 });
    const outer = document.createElement('div');
    const panel = document.createElement('div');
    const plain = document.createElement('div');
    const word = document.createElement('span');
    outer.append(panel);
    panel.append(plain);
    plain.append(word);
    document.body.append(outer);

    const styles = new Map<Element, Partial<CSSStyleDeclaration>>([
      [outer, { overflowX: 'hidden', overflowY: 'visible' }],
      [panel, { overflowX: 'visible', overflowY: 'auto' }],
    ]);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) => ({ overflowX: 'visible', overflowY: 'visible', getPropertyValue: () => '', ...styles.get(element) }) as CSSStyleDeclaration,
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return (this === outer ? { left: 100, top: 0, right: 1300, bottom: 700 } : { left: 300, top: 50, right: 900, bottom: 1000 }) as DOMRect;
    });

    expect(clipBounds(word)).toEqual({ left: 300, top: 50, right: 900, bottom: 700 });
    outer.remove();
  });

  it("leaves the app's bars out, and the element's own style as it was", () => {
    Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
    const word = document.createElement('span');

    word.style.setProperty('scroll-margin-top', '5px');
    word.style.setProperty('transition-property', 'opacity');
    document.body.append(word);

    const asked: string[] = [];

    // jsdom works out no var(): the browser's answer to what the element is set to.
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () =>
        ({
          overflowX: 'visible',
          overflowY: 'visible',
          getPropertyValue: (property: string) => {
            asked.push(word.style.getPropertyValue(property), word.style.getPropertyValue('transition-property'));

            return property === 'scroll-margin-top' ? '28px' : '56.5px';
          },
        }) as unknown as CSSStyleDeclaration,
    );

    expect(clipBounds(word)).toEqual({ left: 0, top: 28, right: 1000, bottom: 743.5 });
    expect(asked).toEqual(['var(--poe2-tooltip-inset-top, 0px)', 'none', 'var(--poe2-tooltip-inset-bottom, 0px)', 'none']);
    expect(['scroll-margin-top', 'scroll-margin-bottom', 'transition-property'].map((name) => word.style.getPropertyValue(name))).toEqual(['5px', '', 'opacity']);
    word.remove();
  });

  it("leaves the window's scrollbars out: the root's client area, not the window's", () => {
    Object.assign(window, { innerWidth: 1348, innerHeight: 837 });
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1333);
    const word = document.createElement('span');

    document.body.append(word);
    expect(clipBounds(word)).toEqual({ left: 0, top: 0, right: 1333, bottom: 837 });
    word.remove();
  });
});
