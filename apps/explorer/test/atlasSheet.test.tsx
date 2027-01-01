/** The Atlas sheet: its seven trees one at a time, allocated by a click, each stage of a picked node. */

import type { TreeViewProps } from '@poe2-toolkit/tree-react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { previewOf } from '../src/atlas/atlasPreview';
import { ATLAS_TREE_ATLASES, loadAtlasSource } from '../src/data/atlasBundle';
import type { Fetchers } from '../src/data/fetchers';
import { atlasJson } from './atlasFixture';
import { byText, change, click, flush, openFilters, openTab, render, unmountAll } from './dom';
import { tooltipsJson } from './tooltipFixture';

// Pixi needs WebGL; the screen only hands TreeView its props, so the tests read those.
const view: { props: TreeViewProps | null } = { props: null };

vi.mock('@poe2-toolkit/tree-react', async () => ({
  centreSprites: () => ({}),
  ...(await vi.importActual<object>('../../../packages/poe2-tree-react/src/spriteKeys')),
  TreeView: (props: TreeViewProps) => {
    view.props = props;

    return <div className="tree-view" />;
  },
}));

const frame = { frame: { x: 0, y: 0, w: 10, h: 10 } };
const META = { patch: '1.0.1.2.3' };

function files({ atlases = true, tooltips = true } = {}): Record<string, unknown> {
  return {
    '/d/tree/meta.json': META,
    '/d/tree/atlas-tree/data.json': atlasJson(),
    ...(tooltips && { '/d/tooltips/meta.json': META, '/d/tooltips/tooltips.json': tooltipsJson() }),
    ...(atlases && Object.fromEntries(ATLAS_TREE_ATLASES.map((name) => [
      `/d/tree/atlas-tree/${name}.json`,
      // No button of Breach: it shows its name.
      { frames: { ui: { 'atlasPanel:Atlas': frame, atlasCounter: frame }, frame: { 'atlasRoot:Atlas': frame, KeystoneFrameUnallocated: frame }, skills: { 'keystoneActive:Art/c.dds': frame } }[name] },
    ]))),
  };
}

const fetchers = (served: Record<string, unknown>): Fetchers => ({
  json: async (url) => {
    if (!(url in served)) {
      throw new Error(`missing ${url}`);
    }

    return served[url];
  },
  image: async () => ({}) as CanvasImageSource,
});

async function open(search = '', served = files()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=atlas${search}`);
  const host = render(<App base="/d" fetchers={fetchers(served)} />);
  await flush();

  return host;
}

const stats = (host: HTMLElement) => host.querySelector('.top-bar .stats')?.textContent;
const heading = (host: HTMLElement) => host.querySelector('.detail h2')?.textContent;
const rows = (host: HTMLElement) => [...host.querySelectorAll('.node-row .name')].map((row) => row.textContent);
const treeButton = (host: HTMLElement, tree: string) => host.querySelector(`.atlas-trees [aria-label=${tree}]`);
const clickNode = (skill: number) => act(() => view.props!.onNodeClick!(skill, { x: 0, y: 0 }));
const hoverNode = (skill: number | null) => act(() => (skill === null ? view.props!.onNodeHover!(null) : view.props!.onNodeHover!(skill, { x: 5, y: 5 })));
const allocated = () => view.props!.scene.nodes.filter((node) => node.allocated).map(({ skill }) => skill);

beforeEach(() => {
  view.props = null;
});

afterEach(unmountAll);

describe('the Atlas sheet', () => {
  it('opens on the general tree with its art, and says when the data fails', async () => {
    const host = await open();

    expect(stats(host)).toBe('Atlas · 0/2 points');
    expect(heading(host)).toBe('Atlas');
    expect(rows(host)).toEqual(['Rarity', "Craftsman's Creed", 'Distant Origins']);
    expect(view.props).toMatchObject({ atlasBackground: '/d/tree/atlas-tree/backgrounds/Atlas.png', atlasFont: "'Fontin SmallCaps', serif", preview: null, focus: null });
    expect(view.props!.style).toEqual({ background: 'url("/d/tree/atlas-tree/backgrounds/tile.png")' });
    // What the tree's screen is drawn with.
    expect([...host.querySelectorAll('.art-strip span')].map((name) => name.textContent)).toEqual(['atlasRoot:Atlas', 'atlasCounter', 'atlasPanel:Atlas', 'Atlas.png']);
    expect(host.querySelector('.exile-strip')).toBeNull();

    unmountAll();
    expect((await open('', {})).textContent).toContain('missing /d/tree/');
  });

  it('draws vectors without the atlases, or when asked to', async () => {
    const host = await open('', files({ atlases: false }));

    expect(view.props!.resources).toBeUndefined();
    expect(treeButton(host, 'Atlas')!.textContent).toBe('Atlas');
    expect(host.querySelector('.art-strip')).toBeNull();

    unmountAll();
    click(byText(await open(), '[role=radio]', 'Vector'));
    expect(view.props!.atlasBackground).toBeUndefined();
  });

  it('allocates by a click, in the tree of the node alone, and gives all back at once', async () => {
    const host = await open();

    clickNode(3);
    expect([stats(host), allocated(), heading(host)]).toEqual(['Atlas · 2/2 points', [1, 2, 3], "Craftsman's Creed"]);
    expect(window.location.search).toBe('?sheet=atlas&tree=Atlas&node=3');

    click(treeButton(host, 'Breach'));
    expect([stats(host), heading(host)]).toEqual(['Breach · 0/1 points', 'Breach']);
    expect(window.location.search).toBe('?sheet=atlas&tree=Breach');
    clickNode(11);
    expect(treeButton(host, 'Atlas')!.getAttribute('title')).toBe('Atlas 2/2');

    clickNode(11);
    expect(stats(host)).toBe('Breach · 0/1 points');
    click(byText(host, 'button', 'Clear all trees'));
    expect(treeButton(host, 'Atlas')!.getAttribute('title')).toBe('Atlas 0/2');
    expect((byText(host, 'button', 'Clear all trees') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows what a click would do under the pointer, with the tooltip', async () => {
    const host = await open();

    hoverNode(3);
    expect(view.props!.preview).toEqual({ kind: 'add', nodes: new Set([2, 3]), edges: new Set(['1-2', '2-3']) });
    expect(host.querySelector('.hover-tooltip')?.textContent).toContain('20% increased Quantity');
    clickNode(3);
    expect(view.props!.preview).toEqual({ kind: 'remove', nodes: new Set([3]), edges: new Set(['2-3']) });
    hoverNode(null);
    expect(view.props!.preview).toBeNull();
    expect(host.querySelector('.hover-tooltip')).toBeNull();

    // A tap reports no leave: no tooltip stays behind it.
    act(() => {
      host.querySelector('.tree-area')!.dispatchEvent(Object.assign(new Event('pointerdown', { bubbles: true }), { pointerType: 'touch' }));
    });
    hoverNode(3);
    expect(host.querySelector('.hover-tooltip')).toBeNull();
  });

  it('picks the option of an allocated node, and allocates from the panel too', async () => {
    const host = await open('&node=3');

    expect(host.querySelector('.detail select')).toBeNull();
    click(host.querySelector('.detail [role=switch]'));
    expect(allocated()).toEqual([1, 2, 3]);

    const select = host.querySelector<HTMLSelectElement>('.detail select')!;
    expect(select.value).toBe('30');
    change(select, '31');
    expect(host.querySelector<HTMLSelectElement>('.detail select')!.value).toBe('31');
    openTab(host, 'Code');
    expect(host.querySelector('.detail')!.textContent).toContain('chooseAtlasOption(data, allocation, 3, 31)');
  });

  it('takes a node to each stage, its sprites with it', async () => {
    const host = await open('&node=3');

    expect([...host.querySelectorAll('.art-strip span')].map((name) => name.textContent)).toEqual(['keystoneActive:Art/c.dds', 'KeystoneFrameUnallocated']);
    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('AtlasPoints[]');
    openTab(host, 'Scene');
    expect(host.querySelector('.detail')!.textContent).toContain('PlacedConnection[]');
    openTab(host, 'Docs');
    expect(host.querySelector('.detail')!.textContent).toContain('One allocation holds all seven trees');

    unmountAll();
    const tree = await open();
    openTab(tree, 'Core');
    expect(tree.querySelector('.detail')!.textContent).toContain('the points of each tree');
    openTab(tree, 'Scene');
    expect(tree.querySelector('.detail')!.textContent).toContain('PlacedAtlas');
  });

  it('opens the tree of the node in the address, its requirement beside its plain lines until the tooltips load', async () => {
    const host = await open('&tree=Atlas&node=11', files({ tooltips: false }));

    expect(stats(host)).toBe('Breach · 0/1 points');
    expect(view.props!.focus).not.toBeNull();
    expect(host.querySelector('.detail')!.textContent).toContain('More Hives');
    expect(host.querySelector('.detail')!.textContent).toContain('Requires revealing a Breach Stronghold');
    hoverNode(11);
    expect(host.querySelector('.hover-tooltip')).toBeNull();

    unmountAll();
    expect(stats(await open('&tree=Breach'))).toBe('Breach · 0/1 points');
    unmountAll();
    const unknown = await open('&tree=Temple&node=999');
    expect([stats(unknown), heading(unknown)]).toEqual(['Atlas · 0/2 points', 'No node 999']);
    unmountAll();
    // A free node, and a root, which has no name.
    expect((await open('&node=4')).querySelector('.detail-head')!.textContent).toContain('free');
    unmountAll();
    expect(heading(await open('&node=x'))).toBe('Atlas');
  });

  it('searches and filters the nodes of the tree shown, and moves to a picked one', async () => {
    const host = await open();

    change(host.querySelector('input[type=search]'), 'creed');
    expect(rows(host)).toEqual(["Craftsman's Creed"]);
    expect(view.props!.highlight).toEqual(new Set([3]));
    click(host.querySelector('.node-row'));
    expect(view.props!.focus).not.toBeNull();
    expect(heading(host)).toBe("Craftsman's Creed");

    change(host.querySelector('input[type=search]'), '');
    openFilters(host);
    click(byText(host, 'button', 'keystone'));
    expect(rows(host)).toEqual(["Craftsman's Creed"]);
    // Breach has no keystone: the filter is off there.
    click(treeButton(host, 'Breach'));
    expect(rows(host)).toEqual(['Swelling Hives']);
  });
});

describe('previewOf', () => {
  it('shows nothing for a click that changes nothing', () => {
    expect(previewOf({} as TreeViewProps['scene'], null)).toBeNull();
  });
});

describe('loadAtlasSource', () => {
  it.each([
    [{ '/d/meta.json': {}, '/d/atlas-tree/data.json': atlasJson() }, 'meta.json has no patch'],
    [{ '/d/meta.json': META, '/d/atlas-tree/data.json': { nodes: {} } }, 'has no Atlas trees'],
  ])('refuses a file that is not what it should be', async (served, message) => {
    await expect(loadAtlasSource('/d', fetchers(served))).rejects.toThrow(message);
  });
});
