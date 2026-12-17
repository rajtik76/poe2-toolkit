import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadItemSource } from '../src/data/itemBundle';
import { ATLAS_NAMES } from '../src/data/treeBundle';
import { loadTreeSource } from '../src/data/treeBundle';
import { hitHref, hitRecord, search } from '../src/search/searchQuery';
import type { SearchSources } from '../src/search/searchQuery';
import { NO_SEARCH, readSearchPick, withSearchPick } from '../src/search/urlState';
import { byText, change, click, flush, render } from './dom';
import { classesJson, rawTree } from './fixture';
import { gemFiles, gemsJson } from './gemFixture';
import { itemSheetFiles } from './itemFixture';
import { runeFiles, runesJson } from './runeFixture';
import { tooltipsJson } from './tooltipFixture';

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

  return { tree: tree.data, gems: gemsJson(), items: items.items, mods: items.mods, runes: runesJson(), keywords: tooltipsJson().keywords };
}

const rows = (host: HTMLElement) => [...host.querySelectorAll('.search-row')].map((row) => row.textContent);

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('search URL state', () => {
  it('reads the query, the kinds and the hit picked, and writes them back', () => {
    expect(readSearchPick('?q=life&kinds=mod,nope,node&hit=mod:IncreasedLife1')).toEqual({ query: 'life', kinds: ['node', 'mod'], hit: { kind: 'mod', id: 'IncreasedLife1' } });
    // A hit of no known kind, or with no key, is none.
    expect(readSearchPick('?hit=nope:1').hit).toBeNull();
    expect(readSearchPick('?hit=mod:').hit).toBeNull();
    expect(readSearchPick('?hit=mod').hit).toBeNull();
    expect(readSearchPick('')).toEqual(NO_SEARCH);

    const href = withSearchPick('http://x/?sheet=search', { query: 'life', kinds: ['node'], hit: { kind: 'node', id: '1' } });

    expect(href).toBe('http://x/?sheet=search&q=life&kinds=node&hit=node%3A1');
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
    // A mod with no name by its key; a passive by its name.
    expect(search(all, 'unused').map((hit) => [hit.kind, hit.name])).toEqual([['mod', 'Unused']]);
    expect(search(all, 'swift')[0]).toMatchObject({ kind: 'node', name: 'Swift Hunter', line: null });
  });

  it('lists hits of one name by their key', async () => {
    const all = await sources();
    const twin = all.gems!['SkillGemIceNova']!;

    expect(search({ ...all, gems: { B: twin, A: twin } }, 'ice nova').map((hit) => hit.id)).toEqual(['A', 'B']);
  });

  it('finds nothing under two letters, or in data not loaded yet', async () => {
    expect(search(await sources(), ' m ')).toEqual([]);
    expect(search({ tree: null, gems: null, items: null, mods: null, runes: null, keywords: null }, 'movement')).toEqual([]);
  });

  it("gives a hit's record as its extractor wrote it, and where it opens", async () => {
    const all = await sources();
    const [node, keyword] = search(all, 'movement');

    expect(hitRecord(all, node!)).toMatchObject({ name: 'Swift Hunter' });
    expect(hitRecord(all, keyword!)).toEqual({ term: 'Movement Speed', definition: 'How fast you [Move|move].' });
    expect(hitRecord(all, { kind: 'gem', id: 'SkillGemIceNova', name: 'Ice Nova', line: null })).toMatchObject({ name: 'Ice Nova' });
    expect(hitRecord(all, { kind: 'item', id: 'Withered Wand', name: 'Withered Wand', line: null })).toMatchObject({ itemClass: 'Wand' });
    expect(hitRecord(all, { kind: 'mod', id: 'Hybrid1', name: 'Hybrid1', line: null })).toMatchObject({ group: 'SpellAndMana' });
    expect(hitRecord(all, { kind: 'augment', id: 'Desert Rune', name: 'Desert Rune', line: null })).toMatchObject({ type: 'Rune' });
    // Gone from the data, or the data not loaded: none.
    expect(hitRecord(all, { kind: 'gem', id: 'constructor', name: 'x', line: null })).toBeNull();
    expect(hitRecord({ ...all, tree: null }, node!)).toBeNull();

    expect(hitHref('http://x', node!)).toBe(`http://x/?node=${node!.id}`);
    expect(hitHref('http://x', keyword!)).toBe('http://x/?sheet=tooltips&keyword=Movement');
    expect(hitHref('http://x', { kind: 'gem', id: 'SkillGemIceNova', name: '', line: null })).toBe('http://x/?sheet=gems&gem=SkillGemIceNova');
    expect(hitHref('http://x', { kind: 'item', id: 'Withered Wand', name: '', line: null })).toBe('http://x/?sheet=items&item=Withered+Wand');
    expect(hitHref('http://x', { kind: 'augment', id: 'Desert Rune', name: '', line: null })).toBe('http://x/?sheet=tooltips&augment=Desert+Rune');
    expect(hitHref('http://x', { kind: 'mod', id: 'Hybrid1', name: '', line: null })).toBeNull();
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

  it('keeps the kinds picked, and opens a hit: its record and the sheet it is on', async () => {
    const host = await open('&q=movement');

    click(byText(host, '.ui-chip', 'Keyword'));
    expect(rows(host)).toEqual(['Movement SpeedKeyword']);
    click(byText(host, '.search-row', 'Movement Speed'));
    expect(window.location.search).toContain('hit=keyword%3AMovement');
    expect(host.querySelector('.detail-head h2')!.textContent).toBe('Movement Speed');
    expect(host.querySelector('.detail-head a')!.getAttribute('href')).toBe(`${window.location.origin}/?sheet=tooltips&keyword=Movement`);
    expect(host.querySelector('.detail')!.textContent).toContain('How fast you');

    click(byText(host, '.ui-chip', 'Keyword'));
    expect(rows(host)).toHaveLength(2);
  });

  it('says no sheet shows a mod alone, and shows none for a hit the query no longer finds', async () => {
    const host = await open('&q=hybrid&hit=mod:Hybrid1');

    expect(host.querySelector('.detail')!.textContent).toContain('No sheet shows a mod alone');
    change(host.querySelector('.ui-search'), 'nova');
    expect(host.querySelector('.detail-head h2')!.textContent).toBe('Search everything');
    expect(window.location.search).not.toContain('hit=');
  });

  it('says what did not load', async () => {
    const files = served();

    delete files['/d/runes/runes.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/runes/runes.json');
  });
});
