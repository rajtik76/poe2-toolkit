import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadItemSource } from '../src/data/itemBundle';
import { ATLAS_NAMES } from '../src/data/treeBundle';
import { loadTreeSource } from '../src/data/treeBundle';
import { modEntries } from '../src/mods/modQuery';
import { hitHref, search } from '../src/search/searchQuery';
import type { SearchSources } from '../src/search/searchQuery';
import { NO_SEARCH, readSearchPick, withSearchPick } from '../src/search/urlState';
import { byText, change, click, flush, render } from './dom';
import { classesJson, rawTree } from './fixture';
import { gemFiles, gemsJson } from './gemFixture';
import { ID, itemSheetFiles, withNamesakes } from './itemFixture';
import { RUNE, runeFiles, runesJson } from './runeFixture';
import { tooltipsJson } from './tooltipFixture';

// Counts how often the lines of every mod are written; the real function runs.
vi.mock('../src/mods/modQuery', { spy: true });

function fetchers(served: Record<string, unknown>): Fetchers {
  return {
    json: async (url) => {
      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => ({}) as CanvasImageSource,
  };
}

const served = (): Record<string, unknown> => ({
  '/d/tree/meta.json': { patch: '1.0.0.2' },
  '/d/tree/data.json': rawTree(),
  '/d/tree/classes.json': classesJson(),
  ...gemFiles(),
  ...itemSheetFiles(),
  ...runeFiles(),
  '/d/tooltips/meta.json': { patch: '1.0.0.2' },
  '/d/tooltips/tooltips.json': tooltipsJson(),
});

async function open(search = '', files = served()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=search${search}`);
  const host = render(<App base="/d" fetchers={fetchers(files)} />);

  await flush();

  return host;
}

async function sources(): Promise<SearchSources> {
  const items = await loadItemSource('/d', fetchers(itemSheetFiles()));
  const tree = await loadTreeSource('/d/tree', fetchers({ ...served(), ...Object.fromEntries(ATLAS_NAMES.map((name) => [`/d/tree/assets/${name}.json`, { frames: {} }])) }));

  return { tree: tree.data, gems: gemsJson(), items: items.items, mods: modEntries(items.mods, items.descriptions, tooltipsJson()), runes: runesJson(), keywords: tooltipsJson().keywords };
}

const rows = (host: HTMLElement) => [...host.querySelectorAll('.search-row')].map((row) => row.textContent);

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('search URL state', () => {
  it('reads the query and the kinds, and writes them back', () => {
    expect(readSearchPick('?q=life&kinds=mod,nope,node')).toEqual({ query: 'life', kinds: ['node', 'mod'] });
    expect(readSearchPick('')).toEqual(NO_SEARCH);

    const href = withSearchPick('http://x/?sheet=search', { query: 'life', kinds: ['node'] });

    expect(href).toBe('http://x/?sheet=search&q=life&kinds=node');
    expect(withSearchPick(href, NO_SEARCH)).toBe('http://x/?sheet=search');
  });
});

describe('search', () => {
  it('finds every kind by its name, a line of it or its key, by kind and name', async () => {
    const all = await sources();

    expect(search(all, 'movement')).toEqual([
      // A passive by its stat line; the ascendancy's is no hit, as the tree shows none.
      { kind: 'node', id: expect.any(String), name: 'Swift Hunter', line: '10% increased Movement Speed' },
      { kind: 'keyword', id: 'Movement', name: 'Movement Speed', line: null },
    ]);
    expect(search(all, 'nova').map((hit) => [hit.kind, hit.name])).toEqual([['gem', 'Ice Nova']]);
    // A mod by a stat line, where its name does not hold the query.
    expect(search(all, 'spell damage').filter((hit) => hit.kind === 'mod').map((hit) => [hit.id, hit.line])).toEqual([['Hybrid1', '(5-9)% increased Spell Damage']]);
    expect(search(all, 'desert').map((hit) => [hit.kind, hit.name])).toEqual([['augment', 'Desert Rune']]);
    expect(search(all, 'withered').map((hit) => [hit.kind, hit.name])).toEqual([['item', 'Withered Wand']]);
    // Several bases of the name: each with its id, as the name does not tell them apart.
    expect(search({ ...all, items: withNamesakes(all.items!) }, 'withered').map(({ id, line }) => [id, line])).toEqual([[ID.wand, ID.wand], ['FourWand2', 'FourWand2'], ['FourWandUnique1', 'FourWandUnique1']]);
    // A mod with no name by its key; a passive by its name.
    expect(search(all, 'unused').map((hit) => [hit.kind, hit.name])).toEqual([['mod', 'Unused']]);
    expect(search(all, 'swift')[0]).toMatchObject({ kind: 'node', name: 'Swift Hunter', line: null });
  });

  it("finds a mod by its line as an item shows it, a jewel's radius line too", async () => {
    const all = await sources();
    const items = await loadItemSource('/d', fetchers(itemSheetFiles()));
    const tooltips = tooltipsJson();

    tooltips.strings.ModStatJewelAddToSmall = 'Small Passive Skills in Radius also grant {0}';
    const mods = modEntries({ Small: { ...items.mods.Hybrid1!, radiusPassives: 'small' } }, items.descriptions, tooltips);

    expect(search({ ...all, mods }, 'small passive skills in radius').map((hit) => [hit.kind, hit.id])).toEqual([['mod', 'Small']]);
  });

  it('finds an id that is a path by its last part, by its folders only with a "/" in the search', async () => {
    const all = await sources();
    const found = (query: string) => search(all, query).filter(({ kind }) => kind === 'gem' || kind === 'augment').map(({ id }) => id);

    expect(found('metadata')).toEqual([]);
    expect(found('skillgemicenova')).toEqual(['Metadata/Items/Gems/SkillGemIceNova']);
    expect(found('items/gems/skillgemicenova')).toEqual(['Metadata/Items/Gems/SkillGemIceNova']);
  });

  it('lists hits of one name by their key', async () => {
    const all = await sources();
    const twin = all.gems!['Metadata/Items/Gems/SkillGemIceNova']!;

    expect(search({ ...all, gems: { B: twin, A: twin } }, 'ice nova').map((hit) => hit.id)).toEqual(['A', 'B']);
  });

  it('finds nothing under two letters, or in data not loaded yet', async () => {
    expect(search(await sources(), ' m ')).toEqual([]);
    expect(search({ tree: null, gems: null, items: null, mods: null, runes: null, keywords: null }, 'movement')).toEqual([]);
  });

  it('opens each hit on its own sheet with it picked', async () => {
    const [node, keyword] = search(await sources(), 'movement');

    expect(hitHref('http://x', node!)).toBe(`http://x/?node=${node!.id}`);
    expect(hitHref('http://x', keyword!)).toBe('http://x/?sheet=tooltips&keyword=Movement');
    expect(hitHref('http://x', { kind: 'gem', id: 'Metadata/Items/Gems/SkillGemIceNova', name: '', line: null })).toBe('http://x/?sheet=gems&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');
    expect(hitHref('http://x', { kind: 'item', id: 'FourWand1', name: '', line: null })).toBe('http://x/?sheet=items&item=FourWand1');
    expect(hitHref('http://x', { kind: 'augment', id: RUNE.desert, name: '', line: null })).toBe(`http://x/?sheet=augments&augment=${encodeURIComponent(RUNE.desert)}`);
    expect(hitHref('http://x', { kind: 'mod', id: 'Hybrid1', name: '', line: null })).toBe('http://x/?sheet=mods&mod=Hybrid1');
  });
});

describe('search sheet', () => {
  it('searches every sheet\'s data as it loads, the hits by kind with their counts', async () => {
    window.history.replaceState(null, '', '/?sheet=search');
    const host = render(<App base="/d" fetchers={fetchers(served())} />);

    expect(host.textContent).toContain('Loading: Passive, Gem, Item, Mod, Augment, Keyword');
    await flush();
    expect(host.querySelector('.search-loading')).toBeNull();
    expect(host.textContent).toContain('type 2 letters or more');

    change(host.querySelector('.ui-search'), 'movement');
    expect(rows(host)).toEqual(['Swift HunterPassive10% increased Movement Speed', 'Movement SpeedKeyword']);
    expect(host.textContent).toContain('2 hits');
    expect(byText(host, '.ui-chip', 'Passive')!.textContent).toBe('Passive · 1');
    expect(window.location.search).toContain('q=movement');
  });

  it('keeps the kinds picked, each hit a link to its own sheet', async () => {
    const host = await open('&q=movement');

    click(byText(host, '.ui-chip', 'Keyword'));
    expect(rows(host)).toEqual(['Movement SpeedKeyword']);
    expect(byText(host, '.search-row', 'Movement Speed')!.getAttribute('href')).toBe(`${window.location.origin}/?sheet=tooltips&keyword=Movement`);
    expect(byText(host, '.search-row', 'Movement Speed')!.getAttribute('title')).toBe('Open on the Tooltips sheet');
    expect(host.querySelector('.detail-head h2')!.textContent).toBe('Search everything');

    click(byText(host, '.ui-chip', 'Keyword'));
    expect(rows(host)).toHaveLength(2);
  });

  it('finds a mod by its own stat line while the tooltip data loads', async () => {
    window.history.replaceState(null, '', '/?sheet=search&q=spell%20damage&kinds=mod');
    const { json, image } = fetchers(served());
    const waiting: Fetchers = { json: (url) => (url.includes('/tooltips/') ? new Promise(() => {}) : json(url)), image };
    const host = render(<App base="/d" fetchers={waiting} />);

    await flush();
    expect(host.querySelector('.search-loading')!.textContent).toBe('Loading: Keyword');
    expect(rows(host)).toHaveLength(1);
    expect(rows(host)[0]).toContain('(5-9)% increased Spell Damage');
  });

  it("writes the mods' lines once more for the tooltip data alone, not for the rest that loads after", async () => {
    window.history.replaceState(null, '', '/?sheet=search');
    const { json, image } = fetchers(served());
    const release: (() => void)[] = [];
    const late: Fetchers = {
      json: async (url) => {
        if (/\/(tree|gems|runes)\//.test(url)) {
          await new Promise<void>((resolve) => release.push(resolve));
        }

        return json(url);
      },
      image,
    };

    vi.mocked(modEntries).mockClear();
    const host = render(<App base="/d" fetchers={late} />);

    await flush();
    expect(host.querySelector('.search-loading')!.textContent).toBe('Loading: Passive, Gem, Augment');
    const before = vi.mocked(modEntries).mock.calls.length;

    expect(before).toBeGreaterThan(0);

    // Each file asks for the next once it is there.
    while (release.length > 0) {
      release.splice(0).forEach((resolve) => resolve());
      await flush();
    }

    expect(host.querySelector('.search-loading')).toBeNull();
    expect(vi.mocked(modEntries).mock.calls).toHaveLength(before);
  });

  it('says what did not load', async () => {
    const files = served();

    delete files['/d/runes/runes.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/runes/runes.json');
  });
});
