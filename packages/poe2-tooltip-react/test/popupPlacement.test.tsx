import { describe, expect, it } from 'vitest';

import { EDGE_MARGIN, placePopup } from '../src/popupPlacement.js';

const viewport = { width: 1000, height: 800 };

describe('placePopup', () => {
  it('leaves a popup that fits below its word where it is', () => {
    expect(placePopup({ left: 100, right: 400, top: 120, bottom: 300, height: 180 }, { top: 100 }, viewport)).toEqual({ shiftX: 0, above: false });
  });

  it('moves it left by what overflows the right edge', () => {
    expect(placePopup({ left: 800, right: 1100, top: 120, bottom: 300, height: 180 }, { top: 100 }, viewport).shiftX).toBe(-(100 + EDGE_MARGIN));
  });

  it('never moves it past the left edge', () => {
    expect(placePopup({ left: 50, right: 1100, top: 120, bottom: 300, height: 180 }, { top: 100 }, viewport).shiftX).toBe(-(50 - EDGE_MARGIN));
    expect(placePopup({ left: 2, right: 1100, top: 120, bottom: 300, height: 180 }, { top: 100 }, viewport).shiftX).toBe(-0);
  });

  it('opens above when it overflows the bottom and fits above, not otherwise', () => {
    expect(placePopup({ left: 0, right: 100, top: 700, bottom: 900, height: 200 }, { top: 680 }, viewport).above).toBe(true);
    expect(placePopup({ left: 0, right: 100, top: 150, bottom: 900, height: 750 }, { top: 130 }, viewport).above).toBe(false);
  });
});
