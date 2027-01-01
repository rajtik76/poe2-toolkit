import type { centreSprites as realCentreSprites, TreeViewProps } from '@poe2-toolkit/tree-react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { ATLAS_NAMES } from '../src/data/treeBundle';
import { byText, change, click, flush, openFilters, openTab, render, setWindowWidth, unmountAll } from './dom';
import { classesJson, QUEST_REWARDS, rawTree } from './fixture';

// Pixi needs WebGL; the screen only hands TreeView its props, so the tests read those.
const view: { props: TreeViewProps | null } = { props: null };

vi.mock('@poe2-toolkit/tree-react', async () => ({
  // The real helpers: only TreeView itself needs WebGL.
  centreSprites: (
    await vi.importActual<{ centreSprites: typeof realCentreSprites }>('../../../packages/poe2-tree-react/src/centreSprites')
  ).centreSprites,
  ...(await vi.importActual<object>('../../../packages/poe2-tree-react/src/spriteKeys')),
  TreeView: (props: TreeViewProps) => {
    view.props = props;

    return <div className="tree-view" />;
  },
}));

function files(atlases = true): Record<string, unknown> {
  return {
    '/d/tree/meta.json': { patch: '1.0.0.2' },
    '/d/tree/data.json': rawTree(),
    '/d/tree/classes.json': classesJson(),
    ...(atlases && Object.fromEntries(ATLAS_NAMES.map((name) => [`/d/tree/assets/${name}.json`, { frames: {} }]))),
  };
}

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

async function open(search = '?sheet=tree', served = files()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/${search}`);
  const host = render(<App base="/d" fetchers={fetchers(served)} />);
  await flush();

  return host;
}

const rows = (host: HTMLElement) => [...host.querySelectorAll('.node-row')].map((row) => row.textContent);
const heading = (host: HTMLElement) => host.querySelector('.detail h2')?.textContent;
const badges = (host: HTMLElement) => [...host.querySelectorAll('.detail-head .ui-badge')].map((badge) => badge.textContent);
const toggle = (host: HTMLElement, text: string) => byText(host, '[role=radio]', text)!;
const idsSwitch = (host: HTMLElement) => host.querySelector<HTMLElement>('[role=switch]')!;
const selects = (host: HTMLElement) => host.querySelectorAll('select');

/** Types into the search box and lets its debounce run out. Needs fake timers. */
function search(host: HTMLElement, query: string): void {
  change(host.querySelector('input[type=search]'), query);
  act(() => vi.runOnlyPendingTimers());
}

beforeEach(() => {
  view.props = null;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('App', () => {
  it('shows a loading notice, then the tree with its legal notice', async () => {
    window.history.replaceState(null, '', '/?sheet=tree');
    const host = render(<App base="/d" fetchers={fetchers(files())} />);

    expect(host.textContent).toContain('Loading the tree');
    await flush();
    expect(host.querySelector('.nav-foot')?.textContent).toContain('Grinding Gear Games');
    expect(host.querySelector('.made-by')?.getAttribute('href')).toBe('https://rajtik.com');
    expect(host.querySelector('.made-by')?.getAttribute('target')).toBe('_blank');
    expect(byText(host, '.nav-foot a', 'GitHub')?.getAttribute('href')).toBe('https://github.com/rajtik76/poe2-toolkit');
    expect(host.querySelector('.product')?.getAttribute('href')).toBe('./');
    expect(host.querySelector('.patch .value')?.textContent).toBe('1.0.0.2');
    expect(host.querySelector('.sheet-link[aria-current=page]')?.textContent).toBe('Passive tree');
    // The overview, then every sheet of data in its group; the search has its box instead.
    expect([...host.querySelectorAll('.sheet-link')].map((link) => link.getAttribute('href'))).toEqual([
      './', ...['tree', 'atlas', 'classes', 'paperdoll', 'skills', 'items', 'mods', 'gems', 'augments', 'tooltips'].map((key) => `./?sheet=${key}`),
    ]);
    expect([...host.querySelectorAll('.sheet-group')].map((group) => group.getAttribute('aria-label'))).toEqual(['Character', 'Database', 'Display']);
    expect(host.querySelector('.nav-foot a[href="./?sheet=legal"]')?.textContent).toBe('Legal');
  });

  it('shows the legal page, no sheet current: the game content, the fonts with their licence and author, the code', () => {
    window.history.replaceState(null, '', '/?sheet=legal');
    const host = render(<App base="/d" fetchers={fetchers({})} />);
    const links = [...host.querySelectorAll('.legal a')].map((link) => link.getAttribute('href'));

    expect(host.querySelector('.legal h1')?.textContent).toBe('Legal');
    expect([...host.querySelectorAll('.legal h2')].map((heading) => heading.textContent)).toEqual(['Path of Exile 2 content', 'Fonts', 'The toolkit']);
    expect(links).toEqual(['https://www.exljbris.nl', 'https://www.exljbris.com/eula.html', 'https://www.exljbris.com/fontin.html', 'https://github.com/rajtik76/poe2-toolkit']);
    expect(host.querySelector('.sheet-link[aria-current=page]')).toBeNull();
    expect(host.querySelector('.patch')).toBeNull();
    expect(host.querySelector('.nav-foot')).not.toBeNull();
  });

  it('says how to generate the data when it does not load', async () => {
    const host = await open('?sheet=tree', {});

    expect(host.textContent).toContain('missing /d/tree/meta.json');
    expect(host.textContent).toContain('npm run data');
    expect(host.querySelector('.patch')).toBeNull();
  });

  it('draws vectors when the atlases fail', async () => {
    const host = await open('?sheet=tree', files(false));
    expect(toggle(host, 'Art').getAttribute('aria-disabled')).toBe('true');
    expect(toggle(host, 'Art').title).toBe('Atlases not loaded');
    expect(toggle(host, 'Vector').getAttribute('aria-checked')).toBe('true');
    expect(view.props?.resources).toBeUndefined();
  });

  it('ignores whatever settles after it unmounts', async () => {
    window.history.replaceState(null, '', '/');
    render(<App base="/d" fetchers={fetchers(files())} />);
    unmountAll();
    await flush();
    render(<App base="/d" fetchers={fetchers({})} />);
    unmountAll();
    await flush();
    expect(view.props).toBeNull();
  });
});

describe('TreeScreen', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('lists the drawn nodes and asks for a pick', async () => {
    const host = await open();

    expect(rows(host)).toEqual(['Swift Hunter200', 'Life300', 'Iron Will400']);
    expect(host.querySelector('.ui-virtual-list-header')?.textContent).toBe('NameId');
    expect(host.querySelector('.panel-bar .ui-label')?.textContent).toBe('3 parts');
    expect(host.querySelector('.top-bar .stats')?.textContent).toBe('6 nodes');
    expect(heading(host)).toBe('No node picked');
    expect(badges(host)).toEqual(['No selection']);
    expect([...host.querySelectorAll('.toolkit-intro li strong')].map((tab) => tab.textContent)).toEqual([
      'Extractor',
      'Core',
      'Scene',
      'Code',
      'Docs',
    ]);
    expect(toggle(host, 'Art').getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.ui-switch-state')?.textContent).toBe('Off');
    expect(view.props?.focus).toBeNull();
    expect(view.props?.resources).toBeDefined();
  });

  it('lists the passives quests grant while nothing is picked, when the data has them', async () => {
    const tree = { ...rawTree(), questRewards: [{ skill: 52660, name: 'Venom Draught', stats: [] }], jewelPassives: { 32578: { skill: 32578, name: 'Ephemeral Contact', icon: '', stats: [] } } };
    const host = await open('?sheet=tree', { ...files(), '/d/tree/data.json': tree });
    const section = () => host.querySelector('[aria-label="Quest rewards"]');

    expect(section()?.querySelector('.caption')?.textContent).toContain("data.json's 1 passives");
    expect(section()?.textContent).toContain('Venom Draught');
    expect(section()?.textContent).toContain('questPassives(data, allocation)');
    expect(host.querySelector('.detail')?.textContent).toContain("data.json's 1 notables Undying Hate puts in place");
    expect(host.querySelector('.detail')?.textContent).toContain('Ephemeral Contact');
    click(byText(host, '.node-row', 'Life'));
    expect(section()).toBeNull();
    unmountAll();
    expect((await open()).querySelector('[aria-label="Quest rewards"]')).toBeNull();
  });

  describe('quest rewards', () => {
    const quests = (frames: Record<string, unknown> = {}) => ({
      ...files(),
      '/d/tree/data.json': { ...rawTree(), questRewards: QUEST_REWARDS },
      '/d/tree/assets/quest-rewards.json': { frames },
    });
    const inBuild = (host: HTMLElement) => host.querySelector<HTMLSelectElement>('.detail-head select')!;

    it('lists them, picks one from the list or the ring, and frames it', async () => {
      const host = await open('?sheet=tree', quests());

      click(byText(host, '.node-row', 'Head of the Winter Wolf'));
      expect(heading(host)).toBe('Head of the Winter Wolf');
      expect(badges(host)).toEqual(['questReward', '34570']);
      expect(window.location.search).toContain('node=34570');
      expect(view.props?.focus).toMatchObject({ minX: 583.6 - 90 - 1200 });
      expect(host.querySelector('.stat-block li')?.textContent).toBe('+10% to Cold Resistance');

      act(() => view.props?.onQuestRewardClick?.(52660, { x: 0, y: 0 }));
      expect(heading(host)).toBe('Venom Draught');
    });

    it('takes one, or one of its choices, and gives it back', async () => {
      const host = await open('?node=34570', quests());
      const drawn = (skill: number) => view.props?.scene.questRewards.find((reward) => reward.skill === skill);

      expect([...inBuild(host).options].map((option) => option.text)).toEqual(['not taken', 'taken']);
      change(inBuild(host), '34570');
      expect(drawn(34570)?.taken).toBe(true);
      expect(inBuild(host).value).toBe('34570');

      act(() => view.props?.onQuestRewardClick?.(52660, { x: 0, y: 0 }));
      expect([...inBuild(host).options].map((option) => option.text)).toEqual(['not taken', '1 · Venom Draught of Stone', '2 · Venom Draught of the Veil']);
      change(inBuild(host), '1322');
      expect(heading(host)).toBe('Venom Draught of the Veil');
      expect(drawn(52660)).toMatchObject({ taken: true, picked: 1322, number: 2 });
      change(inBuild(host), '');
      expect(drawn(52660)?.taken).toBe(false);
      expect(drawn(34570)?.taken).toBe(true);
    });

    it('shows one at each stage, with the sprites it is drawn by', async () => {
      const cut = { frame: { x: 0, y: 0, w: 1, h: 1 } };
      const host = await open('?node=52660', quests({ QuestRewardChoiceFrameUnallocated: cut, 'questRewardInactive:Art/Potion': cut }));
      const pre = () => host.querySelector('.detail pre')?.textContent;

      expect(pre()).toContain('"choiceOf": 52660');
      expect([...host.querySelectorAll('.art-strip span')].map((name) => name.textContent)).toEqual(['QuestRewardChoiceFrameUnallocated', 'questRewardInactive:Art/Potion']);
      openTab(host, 'Core');
      expect(pre()).toContain('"taken": false');
      openTab(host, 'Scene');
      expect(pre()).toContain('"frameSize": 180');
      openTab(host, 'Code');
      expect(pre()).toContain('toggleQuestReward(data, allocation, 52660)');
      openTab(host, 'Docs');
      expect(host.querySelector('.detail')?.textContent).toContain('on the ring around the ascendancy');
    });
  });

  it('opens and focuses the node in the URL', async () => {
    const host = await open('?node=300');

    expect(heading(host)).toBe('Life');
    expect(host.querySelector('.stat-block li')?.textContent).toBe('+10 to maximum Life');
    expect(badges(host)).toEqual(['normal', '300']);
    expect(view.props?.focus).not.toBeNull();
  });

  it('says so for an id the tree does not have, and for a node the scene does not draw', async () => {
    const missing = await open('?node=999');

    expect(heading(missing)).toBe('No node 999');
    expect(badges(missing)).toEqual(['999']);
    unmountAll();
    expect(badges(await open('?node=50459'))).toEqual(['not in the scene', '50459']);
  });

  it('selects from the list, pans to it and keeps it in the URL', async () => {
    const host = await open();

    click(byText(host, '.node-row', 'Iron Will'));
    expect(heading(host)).toBe('Iron Will');
    expect(window.location.search).toBe('?sheet=tree&node=400');
    expect(byText(host, '.node-row', 'Iron Will')?.getAttribute('aria-current')).toBe('true');
    const first = view.props?.focus;

    expect(first).not.toBeNull();
    click(byText(host, '.node-row', 'Iron Will'));
    expect(view.props?.focus).not.toBe(first);
  });

  it('names the picked node on the way to its detail on a narrow screen, where the tree alone is shown', async () => {
    setWindowWidth(390);
    const host = await open();
    const detail = () => byText(host, '.view-switch button', 'Detail')?.textContent;

    expect(detail()).toBe('Detail');
    act(() => view.props?.onNodeClick?.(200, { x: 0, y: 0 }));
    expect(detail()).toBe('DetailSwift Hunter');
    unmountAll();
    expect(byText(await open('?node=34570', { ...files(), '/d/tree/data.json': { ...rawTree(), questRewards: QUEST_REWARDS } }), '.view-switch button', 'Detail')?.textContent).toBe('DetailHead of the Winter Wolf');
  });

  it('selects a node clicked in the tree, without panning', async () => {
    await open();

    act(() => view.props?.onNodeClick?.(200, { x: 0, y: 0 }));
    expect(window.location.search).toBe('?sheet=tree&node=200');
    expect(view.props?.focus).toBeNull();
  });

  it('shows the node\'s edges: the bowing ones from the export, all of them as the scene places them', async () => {
    // 200 links the class start (filtered from the scene) and 300; the edge to 300 bows.
    const tree = { ...rawTree(), edges: [{ from: 200, to: 300, orbit: 2, orbitX: 5, orbitY: 6 }] };
    const host = await open('?node=200', { ...files(), '/d/tree/data.json': tree });
    const pres = () => [...host.querySelectorAll('.detail pre')].map((pre) => pre.textContent ?? '');

    expect(pres()[1]).toContain('"orbitX": 5');
    openTab(host, 'Scene');
    await flush();
    expect(byText(host, '.detail .caption', 'PlacedConnection[]')).toBeDefined();
    expect(pres().at(-1)).toContain('"kind": "arc"');
    openTab(host, 'Code');
    await flush();
    expect(pres()[0]).toContain('scene.connections.filter');
    openTab(host, 'Docs');
    await flush();
    const hrefs = [...host.querySelectorAll('.how-it-works a')].map((link) => link.getAttribute('href'));

    expect(hrefs).toContain('https://github.com/rajtik76/poe2-toolkit/tree/main/packages/poe2-tree-scene#connections');
    expect(hrefs).toContain(
      'https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tree-extractor/DATA.md#the-graph-metadatapassiveskillgraphpsg',
    );
    // The same edge from its other end.
    click(byText(host, '.node-row', 'Life'));
    openTab(host, 'Extractor');
    await flush();
    expect(pres()[1]).toContain('"orbitX": 5');
  });

  it('explains the picked node by its kind on the Docs tab, one the scene does not draw too', async () => {
    const host = await open('?node=300');

    openTab(host, 'Docs');

    await flush();
    expect(host.querySelector('.how-it-works a')?.getAttribute('href')).toContain('#node-kinds');
    click(byText(host, '.node-row', 'Swift Hunter'));
    expect(host.querySelector('.how-it-works')).not.toBeNull();
  });

  it('searches, rings the hits and filters by kind', async () => {
    const host = await open();
    vi.useFakeTimers();

    // The box shows each keystroke at once, the list and the tree wait for the typing to stop.
    change(host.querySelector('input[type=search]'), 'movement');
    expect(host.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('movement');
    expect(rows(host)).toHaveLength(3);
    expect(view.props?.highlight).toBeNull();
    act(() => vi.runOnlyPendingTimers());
    expect(rows(host)).toEqual(['Swift Hunter200']);
    expect([...(view.props?.highlight ?? [])]).toEqual([200]);

    search(host, '');
    expect(view.props?.highlight).toBeNull();

    click(byText(host, '.node-row', 'Life'));
    expect([...(view.props?.highlight ?? [])]).toEqual([300]);
    expect(view.props?.highlightStyle?.glowColor).toBe(0x9cc3ff);
    search(host, 'movement');
    expect([...(view.props?.highlight ?? [])]).toEqual([200, 300]);
    search(host, '');

    openFilters(host);
    const keystone = byText(host, '.kinds button', 'keystone');

    expect(host.querySelector('.ui-active-filters')).toBeNull();
    click(keystone);
    expect(rows(host)).toEqual(['Iron Will400']);
    expect(keystone?.getAttribute('aria-pressed')).toBe('true');
    click(keystone);
    expect(rows(host)).toHaveLength(3);
    // One that is on stays under the search with a cross, the menu closed or not.
    click(keystone);
    click(host.querySelector('[aria-label="Turn off keystone"]'));
    expect(rows(host)).toHaveLength(3);
  });

  it('hands TreeView the hub art of the class, then of its ascendancy', async () => {
    const host = await open();

    expect(view.props?.centreSprites).toEqual({
      portrait: { url: '/d/tree/centre/portrait-ranger.png' },
      ringStatic: { url: '/d/tree/centre/ring-static.png' },
      ringActive: { url: '/d/tree/centre/ring-active.png' },
    });
    change(selects(host)[1], 'Pathfinder');
    expect(view.props?.centreSprites?.portrait).toEqual({ url: '/d/tree/centre/ascendancy-pathfinder.png' });
  });

  it('tries a jewel in a picked socket: its circle in the scene and on the panel, gone on another node', async () => {
    const tree = rawTree();
    tree.groups['3']!.nodes!.push(500);
    tree.nodes['500'] = { skill: 500, group: 3, orbit: 0, orbitIndex: 0, x: 0, y: 0, name: 'Jewel Socket', icon: '', stats: [], isJewelSocket: true };
    tree.jewelRadii = {
      sizes: [{ id: 'Small', name: 'Small', radius: 840, ringInner: 672, ringOuter: 924 }],
      bases: { 'Metadata/Items/Jewels/JewelRadiusStr': 'Small' },
      art: { Default: { circles: ['Art/C', 'Art/C'], inverse: ['Art/I', 'Art/I'] } },
    };
    const host = await open('?node=500', { ...files(), '/d/tree/data.json': tree });
    const captions = () => [...host.querySelectorAll('.caption')].map((caption) => caption.textContent).join('\n');
    const jewels = () => host.querySelector<HTMLSelectElement>('.socket-jewel select');

    expect(captions()).toContain('jewelRadii');
    expect(view.props?.scene.jewelRadii).toEqual([]);

    change(jewels(), 'Time-Lost Ruby (Small)');
    expect(view.props?.scene.jewelRadii).toMatchObject([{ skill: 500, radius: 840, nodes: [200, 300, 400] }]);
    expect(view.props?.activeJewel).toBe(500);
    openTab(host, 'Scene');
    expect(captions()).toContain('PlacedJewelRadius');
    openTab(host, 'Code');
    expect(host.querySelector('pre')?.textContent).toContain('jewelRadius(data, allocation.jewels[500], allocation)');

    click(byText(host, '.node-row', 'Swift Hunter'));
    expect(jewels()).toBeNull();
    expect(view.props?.activeJewel).toBeNull();
    expect(view.props?.scene.jewelRadii).toEqual([]);
  });

  it("tries an option on a picked attribute node, one a passive of the ascendancy opens too", async () => {
    const tree = rawTree();
    tree.groups['3']!.nodes!.push(600);
    tree.nodes['600'] = { skill: 600, group: 3, orbit: 0, orbitIndex: 0, x: 0, y: 0, name: 'Attribute', icon: 'Art/any.png', stats: ['+5 to any Attribute'], isGenericAttribute: true };
    tree.skillOverrides = {
      26297: { id: 'generic_attribute_strength', skill: 26297, name: 'Strength', icon: 'Art/str.png', stats: ['+5 to Strength'] },
      46793: { skill: 46793, name: 'Damage', icon: 'Art/extra.png', stats: ['5% increased Damage'] },
    };
    tree.extraAttributeOptions = [{ effect: 46793, unlockNodes: [17] }];
    const host = await open('?node=600', { ...files(), '/d/tree/data.json': tree });
    const inBuild = () => host.querySelector<HTMLSelectElement>('.socket-jewel select');
    const offered = () => [...inBuild()!.options].map((option) => option.text);
    const placed = (skill: number) => view.props?.scene.nodes.find((node) => node.skill === skill);

    expect(offered()).toEqual(['not picked', 'Strength']);
    change(inBuild(), '26297');
    expect(heading(host)).toBe('Strength');
    expect(placed(600)).toMatchObject({ allocated: true, icon: 'Art/str.png' });

    change(selects(host)[1], 'Pathfinder');
    expect(offered()).toEqual(['not picked', 'Strength', 'Damage']);
    change(inBuild(), '46793');
    expect(heading(host)).toBe('Damage');
    expect(placed(600)).toMatchObject({ allocated: true, icon: 'Art/extra.png' });
    expect(placed(17)?.allocated).toBe(true);
    openTab(host, 'Code');
    expect(host.querySelector('pre')?.textContent).toContain('chooseAttribute(data, allocation, 600,');

    // Without the ascendancy nothing opens it, and another node has no options.
    change(selects(host)[1], '');
    expect(heading(host)).toBe('Attribute');
    expect(inBuild()!.value).toBe('');
    change(inBuild(), '26297');
    change(inBuild(), '');
    expect(heading(host)).toBe('Attribute');
    click(byText(host, '.node-row', 'Swift Hunter'));
    expect(inBuild()).toBeNull();
  });

  it('offers a picked socket the jewels it takes: the Phylactery a Basic Jewel alone', async () => {
    const tree = rawTree();
    tree.groups['3']!.nodes!.push(500, 501);
    tree.nodes['500'] = { skill: 500, group: 3, orbit: 0, orbitIndex: 0, x: 0, y: 0, name: 'Jewel Socket', icon: '', stats: [], isJewelSocket: true };
    tree.nodes['501'] = {
      skill: 501, group: 3, orbit: 0, orbitIndex: 0, x: 0, y: 0, name: 'Phylactery', icon: '', stats: [], isNotable: true, containJewelSocket: true,
      statIds: ['phylactery_can_only_contain_non_unique_jewel'],
    };
    const host = await open('?node=500', { ...files(), '/d/tree/data.json': tree });
    const jewels = () => host.querySelector<HTMLSelectElement>('.socket-jewel select')!;

    change(jewels(), 'Time-Lost Ruby (Small)');
    click(byText(host, '.node-row', 'Phylactery'));
    // The one tried before does not go in: none is.
    expect([...jewels().options].map((option) => option.textContent)).toEqual(['none', 'Ruby (no circle)']);
    expect(jewels().value).toBe('');
    change(jewels(), 'Ruby (no circle)');
    openTab(host, 'Code');
    expect(host.querySelector('pre')?.textContent).toContain('jewelSocketProblem(data, 501, allocation.jewels[501])');
  });

  it('draws the hub without art when the atlases are missing', async () => {
    await open('?sheet=tree', files(false));

    expect(view.props?.centreSprites).toBeUndefined();
  });

  it('switches ascendancy and class, resetting the ascendancy', async () => {
    // The pickers follow classes.json: a second playable class to switch to.
    const witch = { id: 1, name: 'Witch', portrait: 'portrait-witch', ascendancies: [{ id: 'Lich', name: 'Lich', internalId: 'Witch3', portrait: 'ascendancy-lich' }] };
    const host = await open('?sheet=tree', { ...files(), '/d/tree/classes.json': [...classesJson(), witch] });

    change(selects(host)[1], 'Pathfinder');
    expect(view.props?.activeAscendancy).toBe('Pathfinder');
    expect(rows(host)).toContain('Running Assault17');
    click(byText(host, '.node-row', 'Running Assault'));
    expect(view.props?.focus).not.toBeNull();

    change(selects(host)[1], '');
    expect(view.props?.activeAscendancy).toBeUndefined();

    change(selects(host)[1], 'Pathfinder');
    change(selects(host)[0], '1');
    expect(view.props?.activeClassId).toBe(1);
    expect(view.props?.activeAscendancy).toBeUndefined();
    expect([...(selects(host)[1]?.querySelectorAll('option') ?? [])].map((option) => option.textContent)).toEqual(['none', 'Lich']);
  });

  it('toggles the art and the node ids', async () => {
    const host = await open();

    click(toggle(host, 'Vector'));
    expect(view.props?.resources).toBeUndefined();
    expect(view.props?.centreSprites).toBeUndefined();
    click(toggle(host, 'Art'));
    expect(view.props?.resources).toBeDefined();
    click(idsSwitch(host));
    expect(view.props?.debugIds).toBe(true);
    expect(idsSwitch(host).getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.ui-switch-state')?.textContent).toBe('On');
    click(idsSwitch(host));
    expect(view.props?.debugIds).toBe(false);
  });

  it('hides and shows both panels', async () => {
    const host = await open();

    click(host.querySelector('[aria-label="Hide the parts list"]'));
    expect(host.querySelector('.sidebar')).toBeNull();
    click(host.querySelector('[aria-label="Hide the detail panel"]'));
    expect(host.querySelector('.detail')).toBeNull();
    unmountAll();

    // The browser remembers it: every sheet is a page of its own.
    const again = await open('?sheet=classes');

    expect(again.querySelector('.sidebar')).toBeNull();
    click(byText(again, '.top-bar button', 'Show class list'));
    click(byText(again, '.top-bar button', 'Show detail panel'));
    expect(again.querySelector('.sidebar')).not.toBeNull();
    expect(again.querySelector('.detail')).not.toBeNull();
  });

  it('resizes the detail panel by dragging its grip or with the arrow keys', async () => {
    const host = await open();
    const panel = () => host.querySelector<HTMLElement>('.ui-side-panel-right')!;
    const grip = host.querySelector<HTMLButtonElement>('.ui-side-panel-right .ui-grip')!;
    const pointer = (type: string, clientX: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX });

      Object.defineProperty(event, 'pointerId', { value: 1 });
      act(() => grip.dispatchEvent(event));
    };
    const key = (name: string) => act(() => grip.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));

    grip.setPointerCapture = vi.fn();
    expect(panel().style.getPropertyValue('--panel-width')).toBe('400px');

    pointer('pointermove', 0);
    expect(panel().style.getPropertyValue('--panel-width')).toBe('400px');
    pointer('pointerdown', 1000);
    pointer('pointermove', 900);
    expect(panel().style.getPropertyValue('--panel-width')).toBe('500px');
    expect(grip.setPointerCapture).toHaveBeenCalledWith(1);
    pointer('pointerup', 900);
    pointer('pointermove', 0);
    expect(panel().style.getPropertyValue('--panel-width')).toBe('500px');

    // A drag the browser cancels, or whose capture is lost, ends as well.
    for (const end of ['pointercancel', 'lostpointercapture']) {
      pointer('pointerdown', 1000);
      pointer(end, 1000);
      pointer('pointermove', 0);
      expect(panel().style.getPropertyValue('--panel-width')).toBe('500px');
    }

    key('ArrowLeft');
    expect(panel().style.getPropertyValue('--panel-width')).toBe('524px');
    key('ArrowRight');
    key('ArrowRight');
    expect(panel().style.getPropertyValue('--panel-width')).toBe('476px');
    key('Enter');
    expect(panel().style.getPropertyValue('--panel-width')).toBe('476px');
  });

  it('resizes the list from its right edge, and remembers the width', async () => {
    const host = await open();
    const width = (page: HTMLElement) => page.querySelector<HTMLElement>('.ui-side-panel-left')!.style.getPropertyValue('--panel-width');

    act(() => host.querySelector('.ui-side-panel-left .ui-grip')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(width(host)).toBe('314px');
    unmountAll();
    expect(width(await open())).toBe('314px');
  });

  it('drops a picked kind whose chip goes away, so the list never empties for good', async () => {
    const host = await open();

    change(selects(host)[1], 'Pathfinder');
    openFilters(host);
    click(byText(host, '.ui-chip', 'ascendancyNotable'));
    expect(rows(host)).toEqual(['Running Assault17']);

    change(selects(host)[1], '');
    expect(byText(host, '.ui-chip', 'ascendancyNotable')).toBeUndefined();
    expect(rows(host)).toHaveLength(3);

    click(byText(host, '.ui-chip', 'keystone'));
    expect(rows(host)).toEqual(['Iron Will400']);
  });

  it('keeps the view where it is on a class or ascendancy switch', async () => {
    const host = await open('?node=300');
    const fromUrl = view.props?.focus;

    expect(fromUrl).not.toBeNull();
    change(selects(host)[1], 'Pathfinder');
    change(selects(host)[0], '1');
    expect(view.props?.focus).toBe(fromUrl);
  });

  it('shows the background pattern of a node that has one on the Scene tab', async () => {
    const host = await open('?node=200');

    openTab(host, 'Scene');

    await flush();
    const blocks = [...host.querySelectorAll('.detail pre')].map((pre) => pre.textContent);

    // The placed node, its pattern, then its edges.
    expect(blocks).toHaveLength(3);
    expect(blocks[1]).toContain('"patternKey": "Art/notable-pattern"');
    expect(blocks[1]).toContain('"active": false');
    expect(byText(host, '.caption', 'PlacedEffect')).toBeDefined();

    openTab(host, 'Code');

    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('scene.masteryEffects');

    // No pattern on Life: the placed node and its edges.
    click(byText(host, '.node-row', 'Life'));
    openTab(host, 'Scene');
    await flush();
    expect(host.querySelectorAll('.detail pre')).toHaveLength(2);
  });

  it('lights a picked or found mastery on the tree, and keeps the real data in the panel', async () => {
    const tree = rawTree();

    tree.nodes['240'] = {
      skill: 240,
      group: 3,
      orbit: 0,
      orbitIndex: 0,
      x: 0,
      y: 0,
      out: [300],
      name: 'Life Mastery',
      icon: 'Art/mastery.png',
      stats: [],
      isMastery: true,
      activeEffectImage: 'Art/life-pattern',
    };
    const host = await open('?sheet=tree', { ...files(), '/d/tree/data.json': tree });
    vi.useFakeTimers();
    const lit = () => view.props?.scene.masteryEffects.find((effect) => effect.skill === 240)?.active;

    expect(lit()).toBe(false);
    const unlit = view.props?.scene;

    search(host, 'life');
    expect(lit()).toBe(true);
    search(host, 'life ');
    const sameMasteries = view.props?.scene;

    search(host, 'lif');
    expect(view.props?.scene).toBe(sameMasteries);

    search(host, '');
    expect(view.props?.scene).toBe(unlit);

    click(byText(host, '.node-row', 'Life Mastery'));
    expect(lit()).toBe(true);
    openTab(host, 'Scene');
    expect(host.querySelectorAll('.detail pre')[1]?.textContent).toContain('"active": false');
  });

  it('copes with a tree that has no classes', async () => {
    const tree = { ...rawTree(), classes: [] };
    const host = await open('?sheet=tree', { ...files(), '/d/tree/data.json': tree, '/d/tree/classes.json': [] });

    expect(selects(host)[0]?.querySelectorAll('option')).toHaveLength(0);
    expect(selects(host)[1]?.querySelectorAll('option')).toHaveLength(1);
  });
});

describe('ClassesScreen', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  const tab = (host: HTMLElement, label: string) => byText(host, '[role=tab]', label);
  const caption = (host: HTMLElement) => host.querySelector('.detail .caption')?.textContent;

  it('opens on the hub, framed, with the first class drawn and the sheet marked in the nav', async () => {
    const host = await open('?sheet=classes');

    expect(host.querySelector('.top-bar h1')?.textContent).toBe('Classes and the hub');
    expect(host.querySelector('.sheet-link[aria-current="page"]')?.textContent).toContain('Classes');
    expect(rows(host)).toEqual(['Hubcentre', 'Ranger0', 'PathfinderRanger3']);
    expect(heading(host)).toBe('Hub');
    expect(badges(host)).toEqual(['hub']);
    expect(view.props?.activeClassId).toBe(0);
    expect(view.props?.focus).not.toBeNull();
    expect(view.props?.centreSprites?.portrait).toEqual({ url: '/d/tree/centre/portrait-ranger.png' });
    expect(caption(host)).toContain('classes.json');
    expect([...host.querySelectorAll('.art-strip img')].map((img) => img.getAttribute('src'))).toEqual([
      '/d/tree/centre/portrait-ranger.png',
      '/d/tree/centre/ring-static.png',
      '/d/tree/centre/ring-active.png',
    ]);

    openTab(host, 'Core');

    await flush();
    expect(caption(host)).toContain('CentreArt');
    openTab(host, 'Scene');
    await flush();
    expect(caption(host)).toContain('CentreLayout');
    openTab(host, 'Code');
    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('hubBounds(scene)');
  });

  it('shows a class and an ascendancy at each stage, and keeps the pick in the URL', async () => {
    const host = await open('?sheet=classes');

    click(byText(host, '.node-row', 'Ranger'));
    expect(window.location.search).toBe('?sheet=classes&class=0');
    expect(heading(host)).toBe('Ranger');
    expect(badges(host)).toEqual(['class', '0']);
    expect(caption(host)).toContain('ExportClass');
    openTab(host, 'Scene');
    await flush();
    expect(caption(host)).toContain('ClassAnchor');
    expect(host.querySelectorAll('.detail pre')[1]?.textContent).toContain('portrait-ranger');

    click(byText(host, '.node-row', 'Pathfinder'));
    expect(window.location.search).toBe('?sheet=classes&class=0&ascendancy=Pathfinder');
    expect(badges(host)).toEqual(['ascendancy', 'Ranger3']);
    expect(view.props?.activeAscendancy).toBe('Pathfinder');
    expect(view.props?.centreSprites?.portrait).toEqual({ url: '/d/tree/centre/ascendancy-pathfinder.png' });
    openTab(host, 'Extractor');
    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('Ranger3');
    openTab(host, 'Core');
    await flush();
    expect(caption(host)).toContain('AscendancyDef');
    expect(host.querySelector('.detail')?.textContent).toContain('ascendancySkills(data)');
    expect(host.querySelectorAll('.detail pre')[1]?.textContent).toContain('SkillGemTestSprint');
    openTab(host, 'Scene');
    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('discOwner');
    openTab(host, 'Code');
    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('ascendancyOffset(scene, "Pathfinder")');
    expect(host.querySelector('.detail pre')?.textContent).toContain('buildAscendancySkills(skills, { ascendId: "Pathfinder"');

    click(byText(host, '.node-row', 'Hub'));
    expect(window.location.search).toBe('?sheet=classes');
    expect(view.props?.activeClassId).toBe(0);
    expect(view.props?.activeAscendancy).toBeUndefined();
  });

  it('explains the hub, a class and an ascendancy on the Docs tab, linking the README section and the source', async () => {
    const host = await open('?sheet=classes');
    const links = () => [...host.querySelectorAll('.how-it-works a')].map((link) => link.getAttribute('href'));

    expect(host.querySelector('.how-it-works')).toBeNull();
    openTab(host, 'Docs');
    await flush();
    expect(host.querySelector('.how-it-works p')?.textContent).toContain('Three images');
    expect(links()).toEqual([
      'https://github.com/rajtik76/poe2-toolkit/tree/main/packages/poe2-tree-scene#hub-layers',
      'https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tree-scene/src/geometry/centre.ts',
    ]);
    // Out of the site, into a new tab.
    expect(host.querySelector('.how-it-works a')?.getAttribute('target')).toBe('_blank');
    expect(host.querySelector('.how-it-works a')?.getAttribute('rel')).toBe('noopener noreferrer');
    click(byText(host, '.node-row', 'Ranger'));
    expect(links()[0]).toContain('#class-anchors');
    click(byText(host, '.node-row', 'Pathfinder'));
    expect(links()[0]).toContain('#ascendancy-discs');
  });

  it('keeps the open tab while another class or ascendancy is picked, as the tree sheet does', async () => {
    const host = await open('?sheet=classes');

    click(byText(host, '.node-row', 'Ranger'));
    openTab(host, 'Scene');
    await flush();
    click(byText(host, '.node-row', 'Pathfinder'));
    expect(tab(host, 'Scene')?.getAttribute('aria-selected')).toBe('true');
    expect(caption(host)).toContain('Disc placement');
    click(byText(host, '.node-row', 'Hub'));
    expect(caption(host)).toContain('CentreLayout');
  });

  it('opens the pick from the URL, falling back for one the catalog does not have', async () => {
    let host = await open('?sheet=classes&class=0&ascendancy=Pathfinder');
    expect(heading(host)).toBe('Pathfinder');
    unmountAll();

    host = await open('?sheet=classes&class=0&ascendancy=Nope');
    expect(heading(host)).toBe('Ranger');
    unmountAll();

    host = await open('?sheet=classes&class=9');
    expect(heading(host)).toBe('Hub');
  });

  it('draws the hub alone, and the picked ascendancy\'s disc, while the panel keeps the whole scene', async () => {
    const host = await open('?sheet=classes');

    expect(view.props?.scene.nodes).toEqual([]);
    expect(view.props?.scene.connections).toEqual([]);
    expect(view.props?.scene.masteryEffects).toEqual([]);

    click(byText(host, '.node-row', 'Pathfinder'));
    expect(view.props?.scene.nodes.map((node) => node.skill)).toEqual([16, 17]);
    expect(view.props?.scene.nodes.every((node) => node.ascendancy === 'Pathfinder')).toBe(true);

    click(byText(host, '.node-row', 'Hub'));
    openTab(host, 'Scene');
    await flush();
    expect(host.querySelector('.detail pre')?.textContent).toContain('"classes"');
  });

  it('draws the disc nodes as plain placeholders, and the hub without its art on request', async () => {
    const host = await open('?sheet=classes');

    expect(view.props?.resources).toBeUndefined();
    expect(view.props?.centreSprites).toBeDefined();
    click(toggle(host, 'Vector'));
    expect(view.props?.centreSprites).toBeUndefined();
  });

  it('freezes the hub drawing: no wheel zoom and no pointer, unlike the tree sheet', async () => {
    let host = await open('?sheet=classes');

    expect(view.props?.wheelZoom).toBeUndefined();
    expect(host.querySelector('.canvas')?.classList.contains('frozen')).toBe(true);
    unmountAll();

    host = await open();
    expect(view.props?.wheelZoom).toBe(true);
    expect(host.querySelector('.canvas')?.classList.contains('frozen')).toBe(false);
  });

  it('hides and shows the class list', async () => {
    const host = await open('?sheet=classes');

    click(host.querySelector('[aria-label="Hide the class list"]'));
    expect(host.querySelector('.class-list')).toBeNull();
    click(byText(host, '.top-bar button', 'Show class list'));
    expect(host.querySelector('.class-list')).not.toBeNull();
  });
});
