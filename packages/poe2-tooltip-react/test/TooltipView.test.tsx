import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { spanColour, TooltipView } from '../src/index.js';
import { POPUP_CLOSE_DELAY } from '../src/TooltipView.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });

const DATA: TooltipData = {
  colours: { magic: '#8888ff', unique: '#af6025', skillpopuptitle: '#f9e6ca', title: '#e7b478', valuedefault: '#dbd9ce' },
  keywords: {
    Hit: { term: 'Hit Damage', definition: 'Damage that is not over time.\n\nSee [Ailment].' },
    Ailment: { term: 'Ailments', definition: 'Bad things.' },
  },
  art: {
    passive: {
      headers: { normal: header('normal'), notable: header('notable'), keystone: header('keystone'), jewel: header('jewel') },
    },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {
    Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' },
    Fear: { name: 'Concentrated Liquid Fear', icon: 'Art/Fear.dds' },
  },
};

const artUrl = (sprite: string): string => `/art/${sprite}.png`;

const NODE: Tooltip = buildTooltip(
  {
    kind: 'node',
    node: {

      name: 'Heavy Blow',
      isNotable: true,
      stats: ['20% increased Damage with Hits'],
      statsMarkup: ['20% increased Damage with [Hit|Hits]'],
      flavourText: 'Old words',
      recipe: ['Ire', 'Fear'],
    },
  },
  DATA,
);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function render(tooltip: Tooltip, extra: { className?: string; children?: React.ReactNode } = {}): void {
  act(() => root.render(<TooltipView tooltip={tooltip} data={DATA} artUrl={artUrl} {...extra} />));
}

const q = (selector: string): HTMLElement => host.querySelector(selector) as HTMLElement;

describe('TooltipView', () => {
  it('draws the header art around the title and marks the frame', () => {
    render(NODE);

    expect(q('.poe2-tooltip').dataset['frame']).toBe('notable');
    expect([...host.querySelectorAll('.poe2-tooltip__header > img')].map((img) => img.getAttribute('src'))).toEqual([
      '/art/notable-left.png',
      '/art/notable-right.png',
    ]);
    expect(q('.poe2-tooltip__header div').style.backgroundImage).toBe('url("/art/notable-middle.png")');
    expect(q('.poe2-tooltip__title').textContent).toBe('Heavy Blow');
    expect(q('.poe2-tooltip__title').style.fontSize).toBe('var(--poe2-tooltip-title-size, 1.2em)');
  });

  it('shows the anointment items by the title, named on hover', () => {
    render(NODE);

    const icon = q('.poe2-tooltip__anointment img');
    expect(icon.getAttribute('src')).toBe('/art/Art/Ire.dds.png');
    expect(icon.getAttribute('title')).toBe('Diluted Liquid Ire');
    expect(host.querySelectorAll('.poe2-tooltip__anointment img')).toHaveLength(2);
  });

  it('names one anointment item at a time on a tap: another icon moves the name, the same icon hides it', () => {
    render(NODE);
    const [ire, fear] = [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__anointment img')];
    const names = (): string[] => [...host.querySelectorAll('.poe2-tooltip__anointment-name')].map((name) => name.textContent ?? '');

    expect(names()).toEqual([]);
    act(() => ire!.click());
    expect(names()).toEqual(['Diluted Liquid Ire']);
    act(() => fear!.click());
    expect(names()).toEqual(['Concentrated Liquid Fear']);
    act(() => fear!.click());
    expect(names()).toEqual([]);
  });

  it('hides the name on a tap anywhere else, in the tooltip or outside it, but not on the icons', () => {
    render(NODE);
    const ire = q('.poe2-tooltip__anointment img');
    const press = (target: Element): void => {
      act(() => target.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    };

    act(() => ire.click());
    press(ire);
    expect(q('.poe2-tooltip__anointment-name')).not.toBeNull();

    press(q('.poe2-tooltip__body'));
    expect(q('.poe2-tooltip__anointment-name')).toBeNull();

    act(() => ire.click());
    press(document.body);
    expect(q('.poe2-tooltip__anointment-name')).toBeNull();
  });

  it('colours each run through its CSS variable and styles the flavour text', () => {
    render(NODE);

    const flavour = [...host.querySelectorAll('span')].find((span) => span.textContent === 'Old words')!;

    expect(flavour.style.color).toBe('var(--poe2-tooltip-colour-unique, #af6025)');
    expect(flavour.style.fontStyle).toBe('italic');
  });

  it('draws a gap between sections and the app\'s content after them', () => {
    render(NODE, { className: 'mine', children: <p id="extra">Jewel</p> });

    expect(q('.poe2-tooltip').className).toBe('poe2-tooltip mine');
    expect(host.querySelectorAll('.poe2-tooltip__gap')).toHaveLength(1);
    expect(q('.poe2-tooltip__body').lastElementChild?.id).toBe('extra');
  });

  it('opens a keyword\'s popup on hover and focus, and closes it again', () => {
    render(NODE);
    const link = q('.poe2-tooltip__keyword');

    expect(link.textContent).toBe('Hits');
    expect(link.firstElementChild && (link.firstElementChild as HTMLElement).style.textDecoration).toBe('underline');
    expect(q('.poe2-tooltip__popup')).toBeNull();

    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Hit Damage');
    const popup = q('.poe2-tooltip__popup');
    expect(popup.style.maxWidth).toBe('min(var(--poe2-tooltip-popup-width, 28em), calc(100vw - 16px))');
    expect(popup.style.fontSize).toBe('var(--poe2-tooltip-font-size, 1rem)');
    expect(popup.style.zIndex).toBe('2');
    expect(popup.style.getPropertyValue('--poe2-tooltip-background')).toBe('var(--poe2-tooltip-popup-background, #000)');

    vi.useFakeTimers();
    act(() => link.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })));
    // It stays a moment, so the pointer can reach it on a slanted path.
    expect(q('.poe2-tooltip__popup')).not.toBeNull();
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
    expect(q('.poe2-tooltip__popup')).toBeNull();
    vi.useRealTimers();

    act(() => link.focus());
    expect(q('.poe2-tooltip__popup')).not.toBeNull();
    act(() => link.blur());
    expect(q('.poe2-tooltip__popup')).toBeNull();
  });

  it('keeps a popup open when the pointer comes back before it closes', () => {
    render(NODE);
    const link = q('.poe2-tooltip__keyword');

    vi.useFakeTimers();
    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    act(() => link.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })));
    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })));
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY * 2));
    vi.useRealTimers();

    expect(q('.poe2-tooltip__popup')).not.toBeNull();
  });

  it('moves a popup left and above its word when it would leave the window', () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('poe2-tooltip__popup')
        ? ({ left: 900, right: 1300, top: 700, bottom: 900, height: 200 } as DOMRect)
        : ({ left: 900, right: 950, top: 680, bottom: 700, height: 20 } as DOMRect);
    });
    Object.assign(window, { innerWidth: 1024, innerHeight: 768 });

    render(NODE);
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    rect.mockRestore();

    const popup = q('.poe2-tooltip__popup');
    expect(popup.style.left).toBe('-284px');
    expect(popup.style.bottom).toBe('100%');
    expect(popup.style.top).toBe('auto');
    expect(popup.style.marginBottom).toBe('var(--poe2-tooltip-popup-gap, 4px)');
  });

  it('holds a popup to the width of a narrower area, at its left edge', () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('poe2-tooltip__popup')
        ? ({ left: 50, right: 450, top: 120, bottom: 300, height: 180 } as DOMRect)
        : ({ left: 50, right: 90, top: 100, bottom: 118, height: 18 } as DOMRect);
    });
    Object.assign(window, { innerWidth: 320, innerHeight: 768 });

    render(NODE);
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    rect.mockRestore();

    const popup = q('.poe2-tooltip__popup');
    expect(popup.style.maxWidth).toBe('304px');
    expect(popup.style.left).toBe('-42px');
  });

  it('keeps a popup open while the focus moves into it, to a link of its own', () => {
    render(NODE);
    const link = q('.poe2-tooltip__keyword');

    act(() => link.focus());
    const inner = q('.poe2-tooltip__popup .poe2-tooltip__keyword');
    expect(inner.textContent).toBe('Ailment');

    act(() => inner.focus());
    expect(q('.poe2-tooltip__popup .poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Ailments');
    expect(document.activeElement).toBe(inner);
  });

  it('draws a popup with a plain header, a gap for an empty line, and its own links', () => {
    render(buildTooltip({ kind: 'keyword', id: 'Hit' }, DATA));

    expect(q('.poe2-tooltip').dataset['frame']).toBeUndefined();
    expect(host.querySelectorAll('.poe2-tooltip__header img')).toHaveLength(0);
    expect(q('.poe2-tooltip__line:empty')).not.toBeNull();
    expect(q('.poe2-tooltip__body').style.textAlign).toBe('center');
    expect(q('.poe2-tooltip__keyword').textContent).toBe('Ailment');
  });

  it('draws bold, underlined and spelled-out colour runs', () => {
    render({
      frame: null,
      header: null,
      title: [{ text: 'T', colour: 'title' }],
      sections: [[[{ text: 'a', colour: 'magic', bold: true, underline: true }]], [[{ text: 'b', colour: 'rgb(1, 2, 3)' }]]],
      anointment: [],
      align: 'center',
    });

    const bold = [...host.querySelectorAll('span')].find((span) => span.textContent === 'a')!;
    expect(bold.style.fontWeight).toBe('bold');
    expect(bold.style.textDecoration).toBe('underline');
    expect([...host.querySelectorAll('span')].find((span) => span.textContent === 'b')!.style.color).toBe('rgb(1, 2, 3)');
  });
});

describe('TooltipView without sections', () => {
  it('draws no body for a node with nothing to say, unless the app adds content', () => {
    const socket = { frame: 'jewel' as const, header: DATA.art.passive.headers.jewel, title: [{ text: 'Jewel Socket', colour: 'skillpopuptitle' }], sections: [], anointment: [], align: 'left' as const };

    render(socket);
    expect(q('.poe2-tooltip__body')).toBeNull();

    render(socket, { children: <p>Empty</p> });
    expect(q('.poe2-tooltip__body').textContent).toBe('Empty');
  });
});

describe('TooltipView pin button', () => {
  it('draws the pin, a cross once pinned, and toggles on click', () => {
    let pinned = false;
    const toggle = (): void => {
      pinned = !pinned;
    };
    const draw = (): void =>
      act(() => root.render(<TooltipView tooltip={NODE} data={DATA} artUrl={artUrl} pin={{ pinned, onToggle: toggle }} />));

    draw();
    const button = q('.poe2-tooltip__pin');
    expect(button.getAttribute('aria-label')).toBe('Pin');
    expect(button.style.backgroundImage).toBe('url("/art/pin-bg.png")');
    expect(q('.poe2-tooltip__pin img').getAttribute('src')).toBe('/art/pin.png');

    act(() => button.click());
    draw();
    expect(q('.poe2-tooltip__pin').getAttribute('aria-label')).toBe('Close');
    expect(q('.poe2-tooltip__pin img').getAttribute('src')).toBe('/art/close.png');
  });

  it('draws no button without the pin prop', () => {
    render(NODE);

    expect(q('.poe2-tooltip__pin')).toBeNull();
  });
});

describe('spanColour', () => {
  it('reads a tag through its CSS variable and keeps a spelled-out colour', () => {
    expect(spanColour('magic', DATA)).toBe('var(--poe2-tooltip-colour-magic, #8888ff)');
    expect(spanColour('rgb(1,2,3)', DATA)).toBe('rgb(1,2,3)');
  });
});
