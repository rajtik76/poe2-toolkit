/** The site around the sheets: the overview, the menu, the way into exile2exile, and the layout the browser remembers. */

import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { SheetNav } from '../src/shell/SheetNav';
import { readSheet } from '../src/shell/sheets';
import { SheetScreen } from '../src/shell/SheetScreen';
import { byText, click, flush, render, setWindowWidth, unmountAll } from './dom';

vi.mock('@poe2-toolkit/tree-react', () => ({ TreeView: () => null, centreSprites: () => ({}) }));

const fetchers = (meta: unknown): Fetchers => ({ json: async () => meta, image: async () => ({}) as CanvasImageSource });

async function openOverview(meta: unknown = { patch: '1.0.1.2.3' }): Promise<HTMLElement> {
  window.history.replaceState(null, '', '/');
  const host = render(<App base="/d" fetchers={fetchers(meta)} />);
  await flush();

  return host;
}

const sheet = (key: 'tree' | 'search') =>
  render(<SheetScreen sheet={key} stats="" left={{ label: 'list', content: () => null }} canvas={null} right={{ label: 'detail panel', content: () => null }} />);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readSheet', () => {
  it('opens the overview, and the tree for the address of a passive from before the tree had its own', () => {
    expect(readSheet('')).toBe('overview');
    expect(readSheet('?sheet=nope')).toBe('overview');
    expect(readSheet('?node=52')).toBe('tree');
    expect(readSheet('?sheet=tree')).toBe('tree');
    expect(readSheet('?sheet=tooltips&node=52')).toBe('tooltips');
  });
});

describe('the overview', () => {
  it('leads to exile2exile and lists every sheet of data with its packages and its place in that app', async () => {
    const host = await openOverview();
    const items = [...host.querySelectorAll('.overview-sheets li')];

    expect(host.querySelector('.overview h1')?.textContent).toContain('exile2exile');
    expect(host.querySelector('.overview .exile-button')?.getAttribute('href')).toBe('https://poe2.rajtik.com');
    expect(host.querySelector('.sheet-link[aria-current=page]')?.textContent).toBe('Overview');
    expect(host.querySelector('.patch .value')?.textContent).toBe('1.0.1.2.3');
    expect(items).toHaveLength(10);
    expect([...items[0]!.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['./?sheet=tree']);
    expect(items[0]!.querySelector('.overview-use')?.textContent).toBe('The tree planner');
    expect(items[0]!.textContent).toContain('tree-extractor, tree-core');
  });

  it('starts on a narrow screen with the search and a tile for every sheet, exile2exile after them', async () => {
    setWindowWidth(390);
    const host = await openOverview();
    const links = [...host.querySelectorAll('.overview a')].map((link) => link.getAttribute('href'));

    expect(host.querySelector('.overview .nav-search')).not.toBeNull();
    expect(links.slice(0, 10)).toEqual(['tree', 'atlas', 'classes', 'paperdoll', 'skills', 'items', 'mods', 'gems', 'augments', 'tooltips'].map((key) => `./?sheet=${key}`));
    expect(links.slice(10)).toEqual(['https://poe2.rajtik.com', 'https://poe2.rajtik.com']);
    // The bar has the product's name here, a sheet's on a sheet, and opens the choice of another.
    expect(host.querySelector('.nav-current')?.textContent).toContain('POE2-TOOLKIT');
    click(host.querySelector('.nav-current'));
    expect(host.querySelectorAll('.sheet-link')).toHaveLength(11);
    click(host.querySelector('[aria-label="Hide the menu"]'));
    expect(host.querySelector('.sheet-link')).toBeNull();
    expect(render(<SheetNav patch={null} current="mods" />).querySelector('.nav-current')?.textContent).toBe('Mods');
    expect(render(<SheetNav patch={null} current={null} />).querySelector('.nav-current')?.textContent).toContain('POE2-TOOLKIT');
  });

  it.each([[{}], [null]])('goes without the patch where the extract says none: %j', async (meta) => {
    expect((await openOverview(meta)).querySelector('.patch')).toBeNull();
  });
});

describe('the menu', () => {
  it('hides to a strip that keeps exile2exile, and stays hidden on the next page', async () => {
    let host = await openOverview();

    click(host.querySelector('[aria-label="Hide the menu"]'));
    expect(host.querySelector('.sheet-link')).toBeNull();
    expect(host.querySelector('.nav-strip .exile-mark')?.getAttribute('href')).toBe('https://poe2.rajtik.com');
    unmountAll();

    host = await openOverview();
    expect(host.querySelector('.nav-strip')).not.toBeNull();
    click(host.querySelector('[aria-label="Show the menu"]'));
    expect(host.querySelector('.sheet-link')).not.toBeNull();
  });

  it('is closed on every page of a tight window, whatever a wide one remembers, and follows the window', async () => {
    setWindowWidth(1024);
    let host = await openOverview();

    expect(host.querySelector('.nav-strip')).not.toBeNull();
    click(host.querySelector('[aria-label="Show the menu"]'));
    expect(host.querySelector('.sheet-link')).not.toBeNull();
    unmountAll();
    host = await openOverview();
    expect(host.querySelector('.nav-strip')).not.toBeNull();
    setWindowWidth(1440);
    expect(host.querySelector('.sheet-link')).not.toBeNull();
  });

  it("sends the search box to the search sheet, by that sheet's own parameters", async () => {
    const form = (await openOverview()).querySelector<HTMLFormElement>('.nav-search')!;

    form.querySelector<HTMLInputElement>('[name=q]')!.value = 'life';
    expect(form.getAttribute('action')).toBe('./');
    expect([...new FormData(form)]).toEqual([['sheet', 'search'], ['q', 'life']]);
  });
});

describe('SheetScreen', () => {
  it('says under a drawing where exile2exile uses it, and nothing under the search', () => {
    expect(sheet('tree').querySelector('.exile-strip a')?.getAttribute('href')).toBe('https://poe2.rajtik.com/tree');
    expect(sheet('search').querySelector('.exile-strip')).toBeNull();
  });

  it('opens the search with its box, though the lists are hidden', () => {
    localStorage.setItem('explorer:list-open', 'false');

    expect(sheet('tree').querySelector('.ui-side-panel-left')).toBeNull();
    expect(sheet('search').querySelector('.ui-side-panel-left')).not.toBeNull();
  });

  it('shows one part at a time on a narrow screen, switched at the foot, hidden panels or not', () => {
    setWindowWidth(390);
    localStorage.setItem('explorer:detail-open', 'false');
    const screen = (listFirst: boolean) =>
      render(
        <SheetScreen
          sheet="mods"
          stats=""
          listFirst={listFirst}
          left={{ label: 'list', content: () => <><input /><button className="node-row">Stout</button></> }}
          canvas={null}
          right={{ label: 'detail panel', content: () => 'detail' }}
        />,
      );
    const host = screen(true);
    const view = () => host.querySelector('.workspace')!.getAttribute('data-view');

    expect(screen(false).querySelector('.workspace')!.getAttribute('data-view')).toBe('drawing');
    expect(view()).toBe('list');
    click(host.querySelector('.ui-side-panel-left input'));
    expect(view()).toBe('list');
    // A pick in the list shows on the drawing.
    click(byText(host, '.node-row', 'Stout'));
    expect(view()).toBe('drawing');
    click(byText(host, '.view-switch button', 'Detail'));
    expect(view()).toBe('detail');
    expect(host.querySelector('.ui-side-panel-right')?.textContent).toContain('detail');
    expect(sheet('search').querySelector('.view-switch')).toBeNull();
    setWindowWidth(1440);
    expect(host.querySelector('.view-switch')).toBeNull();
  });

  it('widens a panel from the width it is drawn at, by the room of the drawing alone', () => {
    // A tight window: the panels are drawn narrower than the browser keeps them, the drawing has 60 to give.
    localStorage.setItem('explorer:list-width', '400');
    const drawn: Record<string, number> = { 'ui-side-panel ui-side-panel-left': 260, 'ui-side-panel ui-side-panel-right': 350, drawing: 360 };
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return drawn[this.className] ?? 0;
    });
    const host = sheet('tree');
    const width = (side: string) => host.querySelector<HTMLElement>(`.ui-side-panel-${side}`)!.style.getPropertyValue('--panel-width');
    const press = (side: string, key: string) => act(() => host.querySelector(`.ui-side-panel-${side} .ui-grip`)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));

    press('left', 'ArrowRight');
    expect([width('left'), width('right')]).toEqual(['284px', '350px']);
    drawn.drawing = 310;
    press('right', 'ArrowLeft');
    expect([width('left'), width('right')]).toEqual(['260px', '360px']);
    // With the other panel hidden there is only its own.
    localStorage.setItem('explorer:detail-open', 'false');
    const alone = sheet('tree');

    act(() => alone.querySelector('.ui-side-panel-left .ui-grip')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(alone.querySelector<HTMLElement>('.ui-side-panel-left')!.style.getPropertyValue('--panel-width')).toBe('270px');
  });

  it('starts from its own layout where the browser kept nonsense', () => {
    localStorage.setItem('explorer:list-open', '{');
    localStorage.setItem('explorer:list-width', '"wide"');

    expect(sheet('tree').querySelector<HTMLElement>('.ui-side-panel-left')?.style.getPropertyValue('--panel-width')).toBe('290px');
  });

  it('works where the browser keeps nothing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const host = render(
      <SheetScreen sheet="tree" stats="" left={{ label: 'list', content: (hide) => <button onClick={hide}>hide</button> }} canvas={null} right={{ label: 'detail panel', content: () => null }} />,
    );

    click(byText(host, 'button', 'hide'));
    expect(byText(host, '.top-bar button', 'Show list')).toBeDefined();
  });
});
