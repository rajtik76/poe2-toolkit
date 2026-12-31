/** What the site tells Umami: the sheet opened, the time it was looked at, the tabs opened, and never the query. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import page from '../index.html?raw';
import { StageTabs } from '../src/inspector/StagePanel';
import { countTab, timeBand, watchUsage } from '../src/shell/usage';
import { byText, click, flush, openTab, render } from './dom';

type Payload = Record<string, unknown>;

/** What the script fills in itself. */
const FILLED = { website: 'site', url: '/', title: 'POE2-TOOLKIT Explorer' };

let sent: Payload[];
let now: number;
let visibility: DocumentVisibilityState;
let stop: () => void;

function openAt(search: string): void {
  window.history.replaceState(null, '', `/${search}`);
  stop = watchUsage();
}

function show(state: DocumentVisibilityState): void {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

const transition = (type: 'pageshow' | 'pagehide', persisted: boolean) => window.dispatchEvent(Object.assign(new Event(type), { persisted }));
const times = () => sent.filter(({ name }) => name === 'time').map(({ data }) => data);

beforeEach(() => {
  sent = [];
  now = 1000;
  visibility = 'visible';
  stop = () => undefined;
  window.umami = { track: (fill) => sent.push(fill(FILLED)) };
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  stop();
  delete window.umami;
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('watchUsage', () => {
  it.each([
    ['', '/overview', 'Overview'],
    ['?node=52', '/tree', 'Passive tree'],
    ['?sheet=items&item=Gold+Ring', '/items', 'Item database'],
    ['?sheet=search&q=my+secret', '/search', 'Search everything'],
    ['?sheet=legal', '/legal', 'Legal'],
  ])('counts %s as a view of %s, without its query', (search, url, title) => {
    openAt(search);

    expect(sent).toEqual([{ ...FILLED, url, title }]);
  });

  it('tells the time the sheet was on screen when it is left', () => {
    openAt('?sheet=mods');
    now += 8_000;
    show('hidden');
    now += 600_000;
    show('visible');
    now += 7_000;
    transition('pagehide', false);

    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual({ ...FILLED, url: '/mods', title: 'Mod database', name: 'time', data: { sheet: 'mods', time: '10-30 s' } });
  });

  it('tells no time of a page never on screen', () => {
    visibility = 'hidden';
    openAt('');
    now += 60_000;
    transition('pagehide', false);

    expect(times()).toEqual([]);
  });

  it('counts a page the back button brings back again, its time from zero, and the first show once', () => {
    openAt('');
    transition('pageshow', false);
    now += 150_000;
    transition('pagehide', true);
    show('hidden');
    now += 60_000;
    show('visible');
    transition('pageshow', true);
    now += 2_000;
    transition('pagehide', false);

    expect(sent.filter(({ name }) => name === undefined)).toHaveLength(2);
    expect(times()).toEqual([{ sheet: 'overview', time: 'over 2 min' }, { sheet: 'overview', time: '0-10 s' }]);
  });

  it('stops', () => {
    openAt('');
    stop();
    now += 5_000;
    transition('pagehide', false);

    expect(sent).toHaveLength(1);
  });
});

describe('timeBand', () => {
  it('puts a time in its band', () => {
    expect([0, 9_999, 10_000, 29_999, 30_000, 119_999, 120_000].map(timeBand)).toEqual([
      '0-10 s', '0-10 s', '10-30 s', '10-30 s', '30 s-2 min', '30 s-2 min', 'over 2 min',
    ]);
  });
});

describe('the tabs', () => {
  it('counts a tab of the detail panel once it is opened', async () => {
    window.history.replaceState(null, '', '/?sheet=gems&q=arc');
    const tabs = [{ key: 'core', label: 'Core' }, { key: 'code', label: 'Code' }] as const;
    const host = render(<StageTabs<'core'> tabs={tabs} stages={{ core: { caption: 'Core', value: 1 }, code: 'x', docs: [] }} />);

    expect(sent).toEqual([]);
    openTab(host, 'Code');
    await flush();

    expect(sent).toEqual([{ ...FILLED, url: '/gems', title: 'Gems and skills', name: 'tab', data: { sheet: 'gems', tab: 'code' } }]);
    // Back to the data, the stage it opens on is what counts.
    click(byText(host, '[role=tab]', 'Data'));
    await flush();
    expect(sent.at(-1)).toMatchObject({ data: { tab: 'core' } });
  });

  it('goes on without the script', () => {
    delete window.umami;

    expect(() => countTab('code')).not.toThrow();
  });
});

describe('index.html', () => {
  it("keeps the script from sending the address on its own, whose query holds what was searched", () => {
    expect(page).toContain('data-auto-track="false"');
    expect(page).toContain('data-exclude-search="true"');
    expect(page).toContain('data-domains="poe2-toolkit.rajtik.com"');
  });
});
