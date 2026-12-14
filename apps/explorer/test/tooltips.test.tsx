import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { TreeViewProps } from '@poe2-toolkit/tree-react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadGemSource } from '../src/data/gemBundle';
import { gemTooltipArtUrl, gemTooltipInput } from '../src/data/gemTooltip';
import { loadTooltipSource, tooltipArtUrl } from '../src/data/tooltipBundle';
import { tooltipCode } from '../src/tooltips/tooltipCode';
import { gemChips, gemRows, keywordRows, nodeRows } from '../src/tooltips/tooltipQuery';
import { tooltipNode, tooltipStages } from '../src/tooltips/tooltipStages';
import { nodeTooltipHref, pickId, readTooltipPick, withTooltipPick } from '../src/tooltips/urlState';
import { placeHoverTooltip } from '../src/tree/hoverPlacement';
import { byText, change, click, flush, render } from './dom';
import { classesJson, rawTree } from './fixture';
import { gemFiles, gemsJson } from './gemFixture';
import { tooltipsJson } from './tooltipFixture';

const view: { props: TreeViewProps | null } = { props: null };

vi.mock('@poe2-toolkit/tree-react', async () => ({
  ...(await vi.importActual<object>('../../../packages/poe2-tree-react/src/centreSprites')),
  ...(await vi.importActual<object>('../../../packages/poe2-tree-react/src/spriteKeys')),
  TreeView: (props: TreeViewProps) => {
    view.props = props;

    return <div className="tree-view" />;
  },
}));

/** The fixture tree with Swift Hunter anointable and linking its stat to a keyword. */
function treeWithLinks() {
  const raw = rawTree();
  raw.nodes['200'] = { ...raw.nodes['200']!, stats: ['10% increased [Movement|Movement Speed]'], recipe: ['Ire', 'Ire'] };

  return raw;
}

function files(tooltips = true): Record<string, unknown> {
  return {
    '/d/tree/meta.json': { patch: '1.0.0.3.3' },
    '/d/tree/data.json': treeWithLinks(),
    '/d/tree/classes.json': classesJson(),
    ...(tooltips && { '/d/tooltips/meta.json': { patch: '1.0.0.3.3' }, '/d/tooltips/tooltips.json': tooltipsJson() }),
  };
}

/** Every URL asked for, to see what a sheet loads and when. */
const asked: string[] = [];

function fetchers(served: Record<string, unknown>, hold?: Promise<void>): Fetchers {
  return {
    json: async (url) => {
      asked.push(url);

      if (hold && url.startsWith('/d/gems/')) {
        await hold;
      }

      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => {
      throw new Error('no atlases here');
    },
  };
}

async function open(search: string, served = files(), hold?: Promise<void>): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/${search}`);
  const host = render(<App base="/d" fetchers={fetchers(served, hold)} />);
  await flush();

  return host;
}

const tree = () => normalizeGggTree(rawTree(), '1.0.0.3.3');
const tab = (host: HTMLElement, label: string) => click(byText(host, '[role=tab]', label));

beforeEach(() => {
  view.props = null;
  asked.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('tooltip URL state', () => {
  it('reads a keyword before a node, and none', () => {
    expect(readTooltipPick('?keyword=Ignite&node=4')).toEqual({ kind: 'keyword', id: 'Ignite' });
    expect(readTooltipPick('?node=4')).toEqual({ kind: 'node', skill: 4 });
    expect(readTooltipPick('')).toBeNull();
  });

  it('writes one pick, dropping the other kind', () => {
    expect(withTooltipPick('https://x.dev/?sheet=tooltips&node=4', { kind: 'keyword', id: 'Hit' })).toBe(
      'https://x.dev/?sheet=tooltips&keyword=Hit',
    );
    expect(withTooltipPick('https://x.dev/?keyword=Hit', { kind: 'node', skill: 7 })).toBe('https://x.dev/?node=7');
    expect(withTooltipPick('https://x.dev/?keyword=Hit&node=7', null)).toBe('https://x.dev/');
    expect(nodeTooltipHref(52)).toBe('./?sheet=tooltips&node=52');
  });

  it("reads and writes a gem's pick, at a level or over its levels", () => {
    expect(readTooltipPick('?gem=SkillGemArc&level=5')).toEqual({ kind: 'gem', key: 'SkillGemArc', level: 5 });
    expect(readTooltipPick('?gem=SkillGemArc&level=x')).toEqual({ kind: 'gem', key: 'SkillGemArc', level: null });
    expect(readTooltipPick('?gem=SkillGemArc')).toEqual({ kind: 'gem', key: 'SkillGemArc', level: null });
    expect(withTooltipPick('https://x.dev/?node=4', { kind: 'gem', key: 'SkillGemArc', level: 5 })).toBe('https://x.dev/?gem=SkillGemArc&level=5');
    expect(withTooltipPick('https://x.dev/?gem=A&level=5', { kind: 'gem', key: 'B', level: null })).toBe('https://x.dev/?gem=B');
    expect(withTooltipPick('https://x.dev/?gem=A&level=5', { kind: 'keyword', id: 'Hit' })).toBe('https://x.dev/?keyword=Hit');
    expect([pickId({ kind: 'node', skill: 4 }), pickId({ kind: 'keyword', id: 'Hit' }), pickId({ kind: 'gem', key: 'A', level: null })]).toEqual(['4', 'Hit', 'A']);
  });
});

describe('tooltip queries and stages', () => {
  it('lists the nodes by name and finds them by stat text', () => {
    expect(nodeRows(tree(), '').map((row) => row.name)).toContain('Swift Hunter');
    expect(nodeRows(tree(), 'movement').map((row) => row.name)).toEqual(['Running Assault', 'Swift Hunter']);
    expect(nodeRows(tree(), '300').map((row) => row.name)).toEqual(['Life']);

    const twins = tree();
    twins.nodes[301] = { ...twins.nodes[300]!, skill: 301 };
    expect(nodeRows(twins, 'life').map((row) => row.id)).toEqual(['300', '301']);
  });

  it('lists the keywords by title, found by title or key', () => {
    expect(keywordRows(tooltipsJson(), '').map((row) => row.name)).toEqual(['Move', 'Movement Speed']);
    expect(keywordRows(tooltipsJson(), 'movement').map((row) => row.id)).toEqual(['Movement']);
    expect(keywordRows(tooltipsJson(), 'move').map((row) => row.kind)).toEqual(['keyword', 'keyword']);
  });

  it("gives a node's tooltip, what it reads and the parts of the data it draws with", () => {
    const data = tree();
    data.nodes[200] = { ...data.nodes[200]!, statsMarkup: ['10% increased [Movement|Movement Speed]'], recipe: ['Ire'] };
    const stages = tooltipStages({ kind: 'node', skill: 200 }, data, tooltipsJson())!;

    expect(stages.title).toBe('Swift Hunter');
    expect(stages.badges).toEqual(['notable', '200']);
    expect(stages.input).toEqual({
      kind: 'node',
      node: tooltipNode(data.nodes[200]!),
    });
    expect(Object.keys(stages.used.colours)).toEqual(['skillpopuptitle', 'magic']);
    expect(Object.keys(stages.used.keywords)).toEqual(['Movement']);
    expect(stages.used.art).toEqual(['Art/NotableLeft', 'Art/NotableMiddle', 'Art/NotableRight']);
    expect(stages.used.anointments).toEqual([tooltipsJson().anointments['Ire']]);
  });

  it("gives a keyword popup's tooltip, with no art, and none for an unknown node or keyword", () => {
    const data = tooltipsJson();
    data.keywords['Movement'] = { term: 'Movement Speed', definition: 'How fast you <rgb(1,2,3)>{move}.' };
    const stages = tooltipStages({ kind: 'keyword', id: 'Movement' }, tree(), data)!;

    expect(stages.badges).toEqual(['keyword', 'Movement']);
    expect(stages.used.art).toEqual([]);
    // A colour the markup spells out is not one of the data's.
    expect(stages.used.colours).toEqual({ skillpopuptitle: '#f9e6ca' });
    expect(tooltipStages({ kind: 'keyword', id: 'Nope' }, tree(), tooltipsJson())).toBeNull();
    expect(tooltipStages({ kind: 'node', skill: 999 }, tree(), tooltipsJson())).toBeNull();
  });

  it('lists the gems by name, found by name or key', () => {
    expect(gemRows(gemsJson(), '').map((row) => row.name)).toEqual(['Bare', 'Fire Attunement', 'Ice Nova', 'Spectre']);
    expect(gemRows(gemsJson(), 'nova').map((row) => [row.id, row.kind])).toEqual([['SkillGemIceNova', 'gem']]);
    expect(gemRows(gemsJson(), 'supportgem').map((row) => row.name)).toEqual(['Fire Attunement']);
    expect(gemRows({ B: { ...gemsJson()['SkillGemBare']!, name: 'Same' }, A: { ...gemsJson()['SkillGemBare']!, name: 'Same' } }, '').map((row) => row.id)).toEqual(['A', 'B']);
  });

  it("gives a gem's tooltip, its three entries and the art it draws with; none for a key the data lacks or before the gems load", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const stages = tooltipStages({ kind: 'gem', key: 'SkillGemIceNova', level: 20 }, tree(), tooltipsJson(), gems)!;

    expect(stages.title).toBe('Ice Nova');
    expect(stages.badges).toEqual(['gem', 'SkillGemIceNova', 'level 20']);
    expect(stages.input).toEqual(gemTooltipInput(gems, 'SkillGemIceNova', 20));
    expect(stages.used.art).toEqual([
      'Art/GemTitle',
      'Art/2DArt/SkillIcons/IceNova.dds',
      'Art/GemFrame',
      'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova',
      'Art/GemSep',
      'Art/GemBand',
    ]);
    expect(tooltipStages({ kind: 'gem', key: 'SkillGemIceNova', level: null }, tree(), tooltipsJson(), gems)!.badges).toContain('level range');
    expect(tooltipStages({ kind: 'gem', key: 'Nope', level: null }, tree(), tooltipsJson(), gems)).toBeNull();
    expect(tooltipStages({ kind: 'gem', key: 'SkillGemIceNova', level: null }, tree(), tooltipsJson())).toBeNull();
  });

  it("gives buildTooltip a gem's entries under its key, and serves the gem's own art from the gems' icons", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));

    expect(gemTooltipInput(gems, 'SkillGemBare')).toEqual({ kind: 'gem', gem: gems.gems['SkillGemBare'] });
    expect(gemTooltipInput(gems, 'constructor')).toBeNull();

    const url = gemTooltipArtUrl('/d/gems', '/d/tooltips', { hoverImage: 'Art/Hover', icon: 'Art/Icon.dds', itemArt: null });

    expect([url('Art/Hover'), url('Art/Icon.dds'), url('Art/GemTitle')]).toEqual([
      '/d/gems/icons/Art/Hover.png',
      '/d/gems/icons/Art/Icon.png',
      '/d/tooltips/icons/Art/GemTitle.png',
    ]);
  });

  it('keeps only the fields of a node a tooltip reads', () => {
    expect(tooltipNode(tree().nodes[300]!)).toEqual({ name: 'Life', stats: ['+10 to maximum Life'] });
  });

  it('writes the calls for a node and for a keyword', () => {
    expect(tooltipCode({ kind: 'node', skill: 200 }, '1.0')).toContain("buildTooltip({ kind: 'node', node }");
    expect(tooltipCode({ kind: 'node', skill: 200 }, '1.0')).toContain("from '@poe2-toolkit/tree-core'");
    expect(tooltipCode({ kind: 'keyword', id: 'Hit' }, '1.0')).toContain('{ kind: \'keyword\', id: "Hit" }');
    expect(tooltipCode({ kind: 'keyword', id: 'Hit' }, '1.0')).not.toContain('tree-core');
  });
});

describe('tooltip bundle', () => {
  it('loads the data and serves the art by its PNG name', async () => {
    const source = await loadTooltipSource('/d/tooltips', fetchers(files()));

    expect(source.patch).toBe('1.0.0.3.3');
    expect(tooltipArtUrl('/d/tooltips')('Art/Ire.dds')).toBe('/d/tooltips/icons/Art/Ire.png');
  });

  it('refuses a meta without a patch or data that is not tooltip data', async () => {
    await expect(loadTooltipSource('/t', fetchers({ '/t/meta.json': {}, '/t/tooltips.json': tooltipsJson() }))).rejects.toThrow('no patch');
    await expect(loadTooltipSource('/t', fetchers({ '/t/meta.json': { patch: '1' }, '/t/tooltips.json': { colours: {} } }))).rejects.toThrow(
      'not tooltip data',
    );
  });
});

describe('placeHoverTooltip', () => {
  const area = { w: 1000, h: 800 };

  it('sits below and right of the pointer when it fits', () => {
    expect(placeHoverTooltip({ x: 100, y: 100 }, { w: 300, h: 200 }, area)).toEqual({ left: 116, top: 116 });
  });

  it('goes left and above when it would leave the area, never past its edge', () => {
    expect(placeHoverTooltip({ x: 900, y: 700 }, { w: 300, h: 200 }, area)).toEqual({ left: 584, top: 484 });
    expect(placeHoverTooltip({ x: 100, y: 100 }, { w: 990, h: 790 }, area)).toEqual({ left: 8, top: 8 });
  });
});

describe('Tooltips sheet', () => {
  it('shows the tour, then a picked node: its tooltip, and its tabs', async () => {
    const host = await open('?sheet=tooltips');

    expect(host.querySelector('.sheet-tab[aria-current=page]')?.textContent).toBe('04 Tooltips');
    expect(host.querySelector('.detail h2')?.textContent).toBe('No tooltip picked');
    expect(host.textContent).toContain('Three packages draw');

    click(byText(host, '.node-row .name', 'Swift Hunter')!.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&node=200');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Swift Hunter');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Swift Hunter');
    expect(host.querySelector('.swatches')?.textContent).toContain('magic');
    // The three header parts and the oil, once though the recipe takes it twice.
    expect(host.querySelectorAll('.art-strip li')).toHaveLength(4);
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__keyword')?.textContent).toBe('Movement Speed');

    tab(host, 'Core');
    expect(host.textContent).toContain('TooltipInput');
    tab(host, 'React');
    expect(host.textContent).toContain('--poe2-tooltip-font');
    tab(host, 'Docs');
    expect(host.querySelectorAll('.how-it-works')).toHaveLength(3);
  });

  it('filters the tree list by node kind, one or more, and drops the chips on the keywords list', async () => {
    const host = await open('?sheet=tooltips');
    const names = () => [...host.querySelectorAll('.node-row .name')].map((row) => row.textContent);
    const chips = () => [...host.querySelectorAll('.kinds button')].map((chip) => chip.textContent);

    expect(chips()).toContain('notable');
    expect(chips()).toContain('ascendancyNotable');

    click(byText(host, '.kinds button', 'notable'));
    expect(names()).toEqual(['Swift Hunter']);
    click(byText(host, '.kinds button', 'ascendancyNotable'));
    expect(names()).toEqual(['Running Assault', 'Swift Hunter']);
    click(byText(host, '.kinds button', 'notable'));
    expect(names()).toEqual(['Running Assault']);

    click(byText(host, '[role=radio]', 'Keywords'));
    expect(host.querySelector('.kinds')).toBeNull();
  });

  it('lists the keywords, with items there but not yet to pick', async () => {
    const host = await open('?sheet=tooltips');
    vi.useFakeTimers();
    const items = byText(host, '[role=radio]', 'Items') as HTMLButtonElement;

    expect(items.disabled).toBe(true);
    expect(items.title).toContain('Coming later');
    expect((byText(host, '[role=radio]', 'Gems') as HTMLButtonElement).disabled).toBe(false);
    expect(host.querySelector('.list-note')?.textContent).toContain('next release');

    click(byText(host, '[role=radio]', 'Keywords'));
    change(host.querySelector('input[type=search]'), 'speed');
    act(() => vi.runOnlyPendingTimers());
    expect([...host.querySelectorAll('.node-row .name')].map((row) => row.textContent)).toEqual(['Movement Speed']);

    click(host.querySelector('.node-row'));
    expect(window.location.search).toBe('?sheet=tooltips&keyword=Movement');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Movement Speed');
    expect(host.querySelector('.art-strip')).toBeNull();
  });

  it('loads the gems only when their list opens, then draws a picked gem over its levels or at one', async () => {
    const host = await open('?sheet=tooltips', { ...files(), ...gemFiles() });

    expect(asked.some((url) => url.startsWith('/d/gems/'))).toBe(false);
    click(byText(host, '[role=radio]', 'Gems'));
    await flush();
    expect(asked).toContain('/d/gems/gems.json');
    expect([...host.querySelectorAll('.node-row .name')].map((row) => row.textContent)).toEqual(['Bare', 'Fire Attunement', 'Ice Nova', 'Spectre']);

    click(byText(host, '.node-row .name', 'Ice Nova')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&gem=SkillGemIceNova');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.getAttribute('data-frame')).toBe('gem');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Ice Nova');

    const select = () => host.querySelector<HTMLSelectElement>('.top-bar select')!;

    expect(select().value).toBe('range');
    expect([...select().options].map((option) => option.textContent)).toEqual(['Range', '1', '20']);
    change(select(), '20');
    expect(window.location.search).toBe('?sheet=tooltips&gem=SkillGemIceNova&level=20');
    expect(host.querySelector('.detail .badges')?.textContent).toContain('level 20');
    change(select(), 'range');
    expect(window.location.search).toBe('?sheet=tooltips&gem=SkillGemIceNova');

    // Another gem keeps the level asked for as near as it has one, and none for a gem with no levels.
    change(select(), '20');
    click(byText(host, '.node-row .name', 'Fire Attunement')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&gem=SupportGemFire&level=2');
    expect(select().value).toBe('2');
    click(byText(host, '.node-row .name', 'Bare')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&gem=SkillGemBare');
    tab(host, 'Code');
    expect(host.querySelector('.detail pre')?.textContent).toContain("extractGems(source)");
  });

  it("says why a gem's tooltip did not build, and keeps the sheet", async () => {
    const served = { ...files(), ...gemFiles(), '/d/tooltips/tooltips.json': { ...tooltipsJson(), strings: {} } };
    const host = await open('?sheet=tooltips&gem=SkillGemIceNova', served);

    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toContain('The tooltip did not build: Error: no client string');
    expect(host.querySelector('.detail h2')?.textContent).toBe('The tooltip did not build');
    expect(host.querySelector('.detail .badges')?.textContent).toBe('SkillGemIceNova');
  });

  it('lists the lineage chip only when a gem is one', () => {
    expect(gemChips({ A: { ...gemsJson()['SkillGemBare']! } })).toEqual(['active']);
  });

  it('filters the gem list by kind, one or more, and to lineage gems', async () => {
    const host = await open('?sheet=tooltips', { ...files(), ...gemFiles() });

    click(byText(host, '[role=radio]', 'Gems'));
    await flush();

    const names = () => [...host.querySelectorAll('.node-row .name')].map((row) => row.textContent);
    const chip = (text: string) => [...host.querySelectorAll('.ui-chip')].find((item) => item.textContent === text);

    expect([...host.querySelectorAll('.ui-chip')].map((item) => item.textContent)).toEqual(['active', 'support', 'spirit', 'lineage']);
    click(chip('support'));
    expect(names()).toEqual(['Fire Attunement']);
    click(chip('spirit'));
    expect(names()).toEqual(['Fire Attunement', 'Spectre']);
    click(chip('support'));
    click(chip('spirit'));
    click(chip('lineage'));
    expect(names()).toEqual(['Fire Attunement']);
    // The tree list keeps its own chips.
    click(byText(host, '[role=radio]', 'Tree'));
    expect(host.querySelector('.ui-chip[aria-pressed=true]')).toBeNull();
    click(byText(host, '[role=radio]', 'Keywords'));
    expect(host.querySelector('.ui-chip')).toBeNull();
  });

  it('opens a gem from the URL on the gems list, waiting for the gems, and says when they do not load', async () => {
    let release = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const host = await open('?sheet=tooltips&gem=SkillGemIceNova&level=20', { ...files(), ...gemFiles() }, hold);

    expect(byText(host, '[role=radio]', 'Gems')?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toBe('Loading the gems...');
    expect(host.querySelector('.detail h2')?.textContent).toBe('No tooltip picked');
    release();
    await flush();
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
    expect(host.querySelector('.node-row[aria-current=true] .name')?.textContent).toBe('Ice Nova');

    const failed = await open('?sheet=tooltips&gem=SkillGemIceNova', files());

    expect(failed.querySelector('.tooltip-stage .caption')?.textContent).toContain('missing /d/gems/meta.json');
  });

  it('opens a keyword from the URL on the keywords list, and says when the data has no such pick', async () => {
    const host = await open('?sheet=tooltips&keyword=Move');

    expect(byText(host, '[role=radio]', 'Keywords')?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.node-row[aria-current=true] .name')?.textContent).toBe('Move');

    const missing = await open('?sheet=tooltips&node=999');
    expect(missing.querySelector('.detail h2')?.textContent).toBe('No node 999');

    const unknown = await open('?sheet=tooltips&keyword=Nope');
    expect(unknown.querySelector('.detail h2')?.textContent).toBe('No keyword Nope');

    // A name of the object prototype is no keyword either.
    const proto = await open('?sheet=tooltips&keyword=constructor');
    expect(proto.querySelector('.detail h2')?.textContent).toBe('No keyword constructor');
    expect(missing.querySelector('.tooltip-stage')?.textContent).toContain('Pick a tooltip');
  });

  it('says how to generate the data when it does not load', async () => {
    const host = await open('?sheet=tooltips', files(false));

    expect(host.textContent).toContain('missing /d/tooltips/meta.json');
  });
});

describe('Tree sheet tooltips', () => {
  it("draws the picked node's tooltip in the panel, with a link to the tooltips sheet", async () => {
    const host = await open('?node=200');

    expect(host.querySelector('.panel-tooltip .poe2-tooltip__title')?.textContent).toBe('Swift Hunter');
    expect(host.querySelector('.panel-tooltip-link')?.getAttribute('href')).toBe('./?sheet=tooltips&node=200');
    expect(host.querySelector('.stat-block')).toBeNull();
  });

  it('shows the hovered node beside the pointer, gone when the pointer leaves', async () => {
    const host = await open('');
    // jsdom lays nothing out: give the tooltip a size, so it is measured.
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300);
    const areaWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);

    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    expect(host.querySelector('.hover-tooltip .poe2-tooltip__title')?.textContent).toBe('Life');
    expect((host.querySelector('.hover-tooltip') as HTMLElement).style.pointerEvents).toBe('none');

    expect((host.querySelector('.hover-tooltip') as HTMLElement).style.left).toBe('56px');
    width.mockRestore();
    areaWidth.mockRestore();

    act(() => view.props?.onNodeHover?.(null));
    expect(host.querySelector('.hover-tooltip')).toBeNull();
    act(() => view.props?.onNodeHover?.(300));
    expect(host.querySelector('.hover-tooltip')).toBeNull();
  });

  it('holds the tooltip while Alt is down, then pins it and closes it with the cross', async () => {
    const host = await open('');

    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    act(() => view.props?.onNodeHover?.(null));
    expect(host.querySelector('.hover-tooltip .poe2-tooltip__title')?.textContent).toBe('Life');
    expect((host.querySelector('.hover-tooltip') as HTMLElement).style.pointerEvents).toBe('auto');

    click(host.querySelector('.hover-tooltip .poe2-tooltip__pin'));
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    expect(host.querySelector('.hover-tooltip .poe2-tooltip__pin')?.getAttribute('aria-label')).toBe('Close');

    click(host.querySelector('.hover-tooltip .poe2-tooltip__pin'));
    expect(host.querySelector('.hover-tooltip')).toBeNull();
  });

  it('lets the tooltip go when Alt comes up over it, and when Escape unpins it', async () => {
    const host = await open('');
    const key = (type: string, name: string) => act(() => window.dispatchEvent(new KeyboardEvent(type, { key: name })));

    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    key('keydown', 'Alt');
    // The pointer leaves the node for the tooltip: the tree reports it, the held tooltip stays.
    act(() => view.props?.onNodeHover?.(null));
    expect(host.querySelector('.hover-tooltip')).not.toBeNull();
    key('keyup', 'Alt');
    expect(host.querySelector('.hover-tooltip')).toBeNull();

    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    key('keydown', 'Alt');
    click(host.querySelector('.hover-tooltip .poe2-tooltip__pin'));
    key('keyup', 'Alt');
    act(() => view.props?.onNodeHover?.(null));
    expect(host.querySelector('.hover-tooltip')).not.toBeNull();
    key('keydown', 'Escape');
    expect(host.querySelector('.hover-tooltip')).toBeNull();
  });

  it('shows no hover tooltip for a touch, which never reports leaving the node', async () => {
    const host = await open('');
    const pointer = (type: string, pointerType: string) => {
      const event = new MouseEvent(type, { bubbles: true });
      Object.defineProperty(event, 'pointerType', { value: pointerType });
      act(() => host.querySelector('.tree-area')!.dispatchEvent(event));
    };

    pointer('pointerdown', 'touch');
    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    expect(host.querySelector('.hover-tooltip')).toBeNull();

    pointer('pointermove', 'mouse');
    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    expect(host.querySelector('.hover-tooltip')).not.toBeNull();
  });

  it('draws no hover tooltip until the tooltip data is there', async () => {
    const host = await open('', files(false));

    act(() => view.props?.onNodeHover?.(300, { x: 40, y: 50 }));
    expect(host.querySelector('.hover-tooltip')).toBeNull();
    expect(host.querySelector('.stat-block')).toBeNull();
  });
});
