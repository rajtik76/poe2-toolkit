import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { TreeViewProps } from '@poe2-toolkit/tree-react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadGemSource } from '../src/data/gemBundle';
import { gemTooltipArtUrl, gemTooltipInput } from '../src/data/gemTooltip';
import { itemTooltipArtUrl, loadItemSource, skillIcons } from '../src/data/itemBundle';
import { loadRuneSource } from '../src/data/runeBundle';
import { SAMPLE_SKILLS, samplePanelSkills } from '../src/data/sampleBuild';
import { loadTooltipSource, tooltipArtUrl } from '../src/data/tooltipBundle';
import { corruptionsOf, fittedGem, globalLevelsOf } from '../src/tooltips/gemPick';
import type { GemPick } from '../src/tooltips/gemPick';
import { tooltipCode } from '../src/tooltips/tooltipCode';
import { augmentChips, augmentRows, gemChips, gemRows, itemChips, itemRows, keywordRows, nodeRows } from '../src/tooltips/tooltipQuery';
import { tooltipStages } from '../src/tooltips/tooltipStages';
import { nodeTooltipHref, pickId, readTooltipPick, withTooltipPick } from '../src/tooltips/urlState';
import { placeHoverTooltip } from '../src/tree/hoverPlacement';
import { byText, change, click, flush, layOutStage, openFilters, openTab, render } from './dom';
import { classesJson, QUEST_REWARDS, rawTree } from './fixture';
import { gem, gemFiles, gemsJson } from './gemFixture';
import { itemFiles, itemsJson } from './itemFixture';
import { RUNE, runeFiles, runesJson } from './runeFixture';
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

      if (hold && ['/d/gems/', '/d/runes/', '/d/items/', '/d/mods/'].some((prefix) => url.startsWith(prefix))) {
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
const tab = (host: HTMLElement, label: string) => openTab(host, label);

beforeEach(() => {
  view.props = null;
  asked.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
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
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=5')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: 5 });
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=x')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null });
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null });
    expect(withTooltipPick('https://x.dev/?node=4', { kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: 5 })).toBe('https://x.dev/?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=5');
    expect(withTooltipPick('https://x.dev/?gem=A&level=5', { kind: 'gem', key: 'B', level: null })).toBe('https://x.dev/?gem=B');
    expect(withTooltipPick('https://x.dev/?gem=A&level=5', { kind: 'keyword', id: 'Hit' })).toBe('https://x.dev/?keyword=Hit');
    // A quality, 0 too, a corruption and the advanced view; a change of level only at a level.
    const corrupted = { kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: 18, quality: 20, corruption: -1, advanced: true } as const;

    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=18&quality=20&corruption=-1&alt=1')).toEqual(corrupted);
    expect(withTooltipPick('https://x.dev/', corrupted)).toBe('https://x.dev/?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=18&quality=20&corruption=-1&alt=1');
    // A second corruption, of a corrupted gem only.
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&corruption=0&twice=1')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null, corruption: 0, twiceCorrupted: true });
    expect(withTooltipPick('https://x.dev/', { kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null, corruption: 0, twiceCorrupted: true })).toBe('https://x.dev/?gem=Metadata%2FItems%2FGems%2FSkillGemArc&corruption=0&twice=1');
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&twice=1')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null });
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&quality=0&corruption=1')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null, quality: 0, corruption: 0 });
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&quality=x&corruption=constructor')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null });
    // The levels a character's modifiers add, only at a level.
    const raised = { kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: 18, globalLevels: 3 } as const;

    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=18&global=3')).toEqual(raised);
    expect(withTooltipPick('https://x.dev/?global=5', raised)).toBe('https://x.dev/?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=18&global=3');
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&global=3')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: null });
    expect(readTooltipPick('?gem=Metadata%2FItems%2FGems%2FSkillGemArc&level=18&global=-3')).toEqual({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemArc', level: 18 });
    expect([pickId({ kind: 'node', skill: 4 }), pickId({ kind: 'keyword', id: 'Hit' }), pickId({ kind: 'gem', key: 'A', level: null })]).toEqual(['4', 'Hit', 'A']);
  });
});

describe('augment tooltips', () => {
  it("reads and writes an augment's pick by its name", () => {
    expect(readTooltipPick(`?augment=${encodeURIComponent(RUNE.desert)}&node=4`)).toEqual({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null });
    expect(readTooltipPick('?augment=A&socketed=1&bonded=1')).toEqual({ kind: 'augment', id: 'A', socketed: true, bonded: true, slot: null });
    expect(readTooltipPick('?augment=A&socketed=1&slot=Armour')).toMatchObject({ socketed: true, slot: 'Armour' });
    // A slot means nothing outside a socket.
    expect(readTooltipPick('?augment=A&slot=Armour')).toMatchObject({ socketed: false, slot: null });
    expect(withTooltipPick('https://x.dev/?augment=A', { kind: 'augment', id: 'A', socketed: true, bonded: false, slot: 'Armour' })).toBe(
      'https://x.dev/?augment=A&socketed=1&slot=Armour',
    );
    expect(withTooltipPick('https://x.dev/?augment=A&socketed=1', { kind: 'augment', id: 'B', socketed: false, bonded: true, slot: null })).toBe(
      'https://x.dev/?augment=B&bonded=1',
    );
    expect(withTooltipPick('https://x.dev/?augment=A&bonded=1', { kind: 'augment', id: 'A', socketed: true, bonded: false, slot: null })).toBe(
      'https://x.dev/?augment=A&socketed=1',
    );
    expect(withTooltipPick('https://x.dev/?augment=A&socketed=1&bonded=1', { kind: 'keyword', id: 'Hit' })).toBe('https://x.dev/?keyword=Hit');
    expect(withTooltipPick('https://x.dev/?gem=A&level=5', { kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null })).toBe(`https://x.dev/?augment=${encodeURIComponent(RUNE.desert)}`);
    expect(withTooltipPick('https://x.dev/?augment=A', { kind: 'node', skill: 7 })).toBe('https://x.dev/?node=7');
    expect(pickId({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null })).toBe(RUNE.desert);
  });

  it('lists the augments by name with their type, found by name and kept to the picked types', () => {
    const runes = runesJson();

    expect(augmentChips(runes)).toEqual(['Rune', 'Soul Core', 'Idol']);
    expect(augmentRows(runes, '').map((row) => [row.name, row.detail])).toEqual([
      ["Atmohua's Soul Core of Retreat", 'Soul Core'],
      ['Desert Rune', 'Rune'],
      ['Idol of Maxarius', 'Idol'],
      ['Odd Core', undefined],
    ]);
    expect(augmentRows(runes, 'RUNE').map((row) => row.id)).toEqual([RUNE.desert]);
    expect(augmentRows(runes, '', new Set(['Idol', 'Soul Core'])).map((row) => row.id)).toEqual([RUNE.retreat, RUNE.maxarius]);
  });

  it("gives an augment's tooltip in the currency frame; none for a name the data lacks or before the augments load", async () => {
    const runes = await loadRuneSource('/d/runes', fetchers(runeFiles()));
    const stages = tooltipStages({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null }, tree(), tooltipsJson(), null, runes)!;

    expect(stages.title).toBe('Desert Rune');
    expect(stages.badges).toEqual(['augment', 'Rune']);
    expect(stages.input).toEqual({ kind: 'augment', id: RUNE.desert, augmentData: { [RUNE.desert]: runes.runes[RUNE.desert] } });
    expect(stages.tooltip.frame).toBe('item');
    expect(stages.used.art).toEqual([
      'Art/ItemsHeaderCurrencyLeft', 'Art/ItemsHeaderCurrencyMiddle', 'Art/ItemsHeaderCurrencyRight', 'Art/ItemsSeparatorCurrency',
    ]);
    expect(tooltipStages({ kind: 'augment', id: RUNE.odd, socketed: false, bonded: false, slot: null }, tree(), tooltipsJson(), null, runes)?.badges).toEqual(['augment', 'no type']);
    expect(tooltipStages({ kind: 'augment', id: 'Nope', socketed: false, bonded: false, slot: null }, tree(), tooltipsJson(), null, runes)).toBeNull();
    expect(tooltipStages({ kind: 'augment', id: 'constructor', socketed: false, bonded: false, slot: null }, tree(), tooltipsJson(), null, runes)).toBeNull();
    expect(tooltipStages({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null }, tree(), tooltipsJson())).toBeNull();
    const both = tooltipStages({ kind: 'augment', id: RUNE.desert, socketed: true, bonded: true, slot: null }, tree(), tooltipsJson(), null, runes)!;

    expect(both.badges).toEqual(['augment', 'Rune', 'socketed', 'bonded']);

    const inArmour = tooltipStages({ kind: 'augment', id: RUNE.desert, socketed: true, bonded: false, slot: 'Armour' }, tree(), tooltipsJson(), null, runes)!;

    expect(inArmour.badges).toEqual(['augment', 'Rune', 'socketed in Armour']);
    expect(inArmour.input).toMatchObject({ socketed: { slots: ['Armour'] } });
    expect(tooltipCode({ kind: 'augment', id: RUNE.desert, socketed: true, bonded: false, slot: 'Armour' }, '1.0.0.3.3')).toContain(
      'socketed: { slots: ["Armour"] } }',
    );
    expect(both.input).toMatchObject({ socketed: true, bonded: true });
    expect(tooltipCode({ kind: 'augment', id: RUNE.desert, socketed: true, bonded: true, slot: null }, '1.0.0.3.3')).toContain(
      `buildTooltip({ kind: 'augment', id: "${RUNE.desert}", augmentData: runes, socketed: true, bonded: true }`,
    );
    expect(tooltipCode({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null }, '1.0.0.3.3')).toContain(
      `buildTooltip({ kind: 'augment', id: "${RUNE.desert}", augmentData: runes }, tooltipData)`,
    );
  });

  it('refuses a runes meta without a patch or runes that are not an object', async () => {
    await expect(loadRuneSource('/d/runes', fetchers({ ...runeFiles(), '/d/runes/meta.json': {} }))).rejects.toThrow('runes meta.json has no patch');
    await expect(loadRuneSource('/d/runes', fetchers({ ...runeFiles(), '/d/runes/runes.json': [] }))).rejects.toThrow('runes.json is not an object');
  });

  it('loads the augments only when their list opens, filters them by type, and draws a picked one', async () => {
    const host = await open('?sheet=tooltips', { ...files(), ...runeFiles() });
    const names = () => [...host.querySelectorAll('.node-row .name')].map((row) => row.textContent);
    const chip = (text: string) => [...host.querySelectorAll('.ui-chip')].find((item) => item.textContent === text);

    expect(asked.some((url) => url.startsWith('/d/runes/'))).toBe(false);
    click(byText(host, '[role=radio]', 'Augments'));
    await flush();
    expect(asked).toContain('/d/runes/runes.json');
    expect(names()).toEqual(["Atmohua's Soul Core of Retreat", 'Desert Rune', 'Idol of Maxarius', 'Odd Core']);
    expect(host.querySelector('.node-columns')?.textContent).toContain('Type');
    expect(byText(host, '.node-row .name', 'Desert Rune')?.closest('button')?.querySelector('.id')?.textContent).toBe('Rune');

    openFilters(host);
    click(chip('Idol'));
    expect(names()).toEqual(['Idol of Maxarius']);
    click(chip('Idol'));

    click(byText(host, '.node-row .name', 'Desert Rune')?.closest('button'));
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.desert)}`);
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.getAttribute('data-frame')).toBe('item');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Desert Rune');
    expect(host.querySelector('.tooltip-stage')?.textContent).toContain('Stack Size: 1/10');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Desert Rune');
    tab(host, 'Code');
    expect(host.querySelector('.detail pre')?.textContent).toContain('buildRunes(source)');

    // The stage's options: in a socket the stack size goes, bonded adds the bonded effects; another augment keeps them.
    const option = (text: string) => [...host.querySelectorAll('.stage-options .ui-chip')].find((item) => item.textContent === text);

    click(option('socketed'));
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.desert)}&socketed=1`);
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.textContent).not.toContain('Stack Size');
    click(option('bonded'));
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.desert)}&socketed=1&bonded=1`);
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.textContent).toContain('Bonded: Armour: +20 to maximum Life');
    // In a socket, a slot keeps its lines only; an augment without lines for it drops the slot.
    const slot = () => host.querySelector<HTMLSelectElement>('.stage-options select')!;

    expect([...slot().options].map((item) => item.textContent)).toEqual(['Every line', 'Martial Weapon', 'Armour', 'Boots']);
    change(slot(), 'Armour');
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.desert)}&socketed=1&bonded=1&slot=Armour`);
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.textContent).not.toContain('Martial Weapon');
    click(byText(host, '.node-row .name', 'Desert Rune')?.closest('button'));
    expect(slot().value).toBe('Armour');
    click(byText(host, '.node-row .name', 'Idol of Maxarius')?.closest('button'));
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.maxarius)}&socketed=1&bonded=1`);
    change(slot(), 'Sceptres');
    change(slot(), '');
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.maxarius)}&socketed=1&bonded=1`);
    click(byText(host, '.node-row .name', 'Odd Core')?.closest('button'));
    expect(host.querySelector('.stage-options select')).toBeNull();
    click(option('bonded'));
    expect(option('bonded')?.getAttribute('aria-pressed')).toBe('false');
    click(option('socketed'));
    expect(window.location.search).toBe(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.odd)}`);
  });

  it('opens an augment from the URL, waiting for the augments, and says when they do not load', async () => {
    let release = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const host = await open(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.maxarius)}`, { ...files(), ...runeFiles() }, hold);

    expect(byText(host, '[role=radio]', 'Augments')?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toBe('Loading the augments...');
    release();
    await flush();
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Idol of Maxarius');

    const failed = await open(`?sheet=tooltips&augment=${encodeURIComponent(RUNE.desert)}`, files());

    expect(failed.querySelector('.tooltip-stage .caption')?.textContent).toContain('missing /d/runes/meta.json');
  });
});

describe('item tooltips', () => {
  const pickOf = (id: string, extra: Partial<{ advanced: boolean; quality: number; showProblems: true }> = {}) => ({ kind: 'item' as const, id, advanced: false, quality: 0, ...extra });
  const linesOf = (stages: ReturnType<typeof tooltipStages>) => stages!.tooltip.sections.map((section) => section.map((line) => line.map((span) => span.text).join('')));

  it("reads and writes an item's pick by its name, with its view and quality", () => {
    expect(readTooltipPick('?item=Heavy%20Belt&gem=X')).toEqual(pickOf('Heavy Belt'));
    expect(readTooltipPick('?item=A&alt=1&quality=20')).toEqual(pickOf('A', { advanced: true, quality: 20 }));
    // A quality that is no whole number above 0 is none.
    expect(readTooltipPick('?item=A&quality=0')).toEqual(pickOf('A'));
    expect(readTooltipPick('?item=A&quality=x')).toEqual(pickOf('A'));
    expect(withTooltipPick('https://x.dev/?augment=A&bonded=1', pickOf('Heavy Belt', { advanced: true, quality: 20 }))).toBe(
      'https://x.dev/?item=Heavy+Belt&alt=1&quality=20',
    );
    expect(withTooltipPick('https://x.dev/?item=A&alt=1&quality=20', pickOf('B'))).toBe('https://x.dev/?item=B');
    expect(withTooltipPick('https://x.dev/?item=A&alt=1', { kind: 'keyword', id: 'Hit' })).toBe('https://x.dev/?keyword=Hit');
    expect(readTooltipPick('?item=A&quality=99&problems=1')).toEqual(pickOf('A', { quality: 99, showProblems: true }));
    expect(withTooltipPick('https://x.dev/', pickOf('A', { quality: 99, showProblems: true }))).toBe('https://x.dev/?item=A&quality=99&problems=1');
    expect(withTooltipPick('https://x.dev/?item=A&problems=1', pickOf('B'))).toBe('https://x.dev/?item=B');
    expect(pickId(pickOf('Heavy Belt'))).toBe('Heavy Belt');
  });

  it('lists the items by name with their class, found by name or class and kept to the picked rarities', () => {
    const items = itemsJson();

    expect(itemChips(items)).toEqual(['normal', 'unique']);
    expect(itemRows({ items, mods: {} }, '').map((row) => [row.name, row.detail])).toEqual([
      ['Crest Shield', 'Shield'],
      ['Heavy Belt', 'Belt'],
      ["Meginord's Girdle", 'Belt'],
      ['Neural Catalyst', 'StackableCurrency'],
      ['Refined Neural Catalyst', 'StackableCurrency'],
    ]);
    expect(itemRows({ items, mods: {} }, 'shield').map((row) => row.name)).toEqual(['Crest Shield']);
    expect(itemRows({ items, mods: {} }, 'GIRDLE').map((row) => row.key)).toEqual(["item-Meginord's Girdle"]);
    expect(itemRows({ items, mods: {} }, '', new Set(['unique'])).map((row) => row.name)).toEqual(["Meginord's Girdle"]);
  });

  it("gives an item's tooltip from its entry and the mods it names, in either view; none for a name the data lacks or before the items load", async () => {
    const items = await loadItemSource('/d', fetchers(itemFiles()));
    const stages = tooltipStages(pickOf('Heavy Belt'), tree(), tooltipsJson(), null, null, items)!;

    expect(stages.title).toBe('Heavy Belt');
    expect(stages.badges).toEqual(['item', 'base', 'Belt']);
    // Only the mods the item names, and the description blocks of their stats.
    expect(stages.input).toMatchObject({ kind: 'item', base: 'Heavy Belt', items: { 'Heavy Belt': items.items['Heavy Belt'] } });
    expect(Object.keys((stages.input as { mods: object }).mods)).toEqual(['BeltImplicitIncreasedStunThreshold1', 'BeltImplicitCharmSlots3']);
    expect(Object.keys((stages.input as { descriptions: { stats: object } }).descriptions.stats).sort()).toEqual(['charm_slots', 'stun_threshold_+%']);
    expect(stages.input).not.toHaveProperty('advanced');
    // The normal view writes the implicits in the game's order, the descriptions'; the advanced one in the item's.
    expect(linesOf(stages)).toEqual([['Belt', 'Requires: Level 50'], ['Has (1-3) Charm Slots', '(20-30)% increased Stun Threshold']]);

    const advanced = tooltipStages(pickOf('Heavy Belt', { advanced: true, quality: 20 }), tree(), tooltipsJson(), null, null, items)!;

    expect(advanced.badges).toEqual(['item', 'base', 'Belt', 'advanced (Alt)', '20% quality']);
    expect(advanced.input).toMatchObject({ advanced: true, quality: 20 });
    expect(linesOf(advanced).at(-1)).toEqual(['ImplicitI(20-30)% increased Stun Threshold', 'IHas (1-3) Charm Slots']);

    // The band of the advanced view is among the art it is drawn with.
    const json = tooltipsJson();
    const art = { ...json.art, item: { modBand: 'Art/ModBand', desecratedSymbol: 'Art/Gem', desecratedBand: 'Art/Green', breachBand: 'Art/Purple', vaalSymbol: 'Art/Mask', hinekorasLock: 'Art/Eye' } };
    const usedArt = (more: object) => tooltipStages(pickOf('Heavy Belt', more), tree(), { ...json, art }, null, null, items)!.used.art;

    expect(usedArt({ advanced: true })).toContain('Art/ModBand');
    expect(usedArt({})).not.toContain('Art/ModBand');

    const unique = tooltipStages(pickOf("Meginord's Girdle"), tree(), tooltipsJson(), null, null, items)!;

    expect(unique.badges).toEqual(['item', 'unique']);
    expect(unique.tooltip.header).toEqual(tooltipsJson().frames.Unique!.header);
    expect(tooltipStages(pickOf('Nope'), tree(), tooltipsJson(), null, null, items)).toBeNull();
    expect(tooltipStages(pickOf('constructor'), tree(), tooltipsJson(), null, null, items)).toBeNull();
    expect(tooltipStages(pickOf('Heavy Belt'), tree(), tooltipsJson())).toBeNull();
    // A mod the item names and the mods lack: left out, and the tooltip says which.
    const gone = { ...items, items: { ...items.items, Odd: { ...items.items['Heavy Belt']!, implicits: ['Gone'] } } };

    expect(tooltipStages(pickOf('Odd'), tree(), tooltipsJson(), null, null, gone)!.tooltip.problems).toMatchObject([{ code: 'unknown-id', id: 'Gone' }]);
  });

  it("serves the icons of the skills an item grants from the icons of the bundle that packs them, the rest from the tooltip data's", async () => {
    const items = await loadItemSource('/d', fetchers(itemFiles()));
    const shield = tooltipStages(pickOf('Crest Shield'), tree(), tooltipsJson(), null, null, items)!;
    const artUrl = itemTooltipArtUrl('/d/tooltips', [{ base: '/d/items', icons: ['Art/2DArt/SkillIcons/Block.dds', null] }, { base: '/d/mods', icons: ['Art/Herald.dds'] }]);

    expect(linesOf(shield)).toEqual([['Shield', 'Block chance: 25%', 'Armour: 30'], [' Grants Skill: Raise Shield']]);
    expect(shield.used.art).toContain('Art/2DArt/SkillIcons/Block.dds');
    expect(artUrl('Art/2DArt/SkillIcons/Block.dds')).toBe('/d/items/icons/Art/2DArt/SkillIcons/Block.png');
    // A mod's skill from mod-extractor's icons.
    expect(artUrl('Art/Herald.dds')).toBe('/d/mods/icons/Art/Herald.png');
    expect(artUrl('Art/ItemsSeparatorWhite')).toBe(`/d/tooltips/icons/${'Art/ItemsSeparatorWhite'}.png`);
  });

  it("lists the icons of the skills an item's mods grant and of the gems its granted skills name", () => {
    const skill = (gem: string, icon: string | null) => ({ gem, name: gem, icon, maxLevel: 20 });
    const mod = (grantedSkills?: ReturnType<typeof skill>[]) => ({ name: null, generationType: 'Unique', level: 1, stats: [], rolls: [], ...(grantedSkills && { grantedSkills }) });
    const mods = { Herald: mod([skill('Herald', 'Art/Herald.dds')]), Husk: mod([skill('Husk', null)]), Plain: mod() };
    const gems = { ManaDrain: { name: 'Mana Drain', icon: 'Art/Drain.dds', maxLevel: 20 } };

    expect(
      skillIcons({ mods, implicits: ['Herald', 'Gone'], explicits: [{ id: 'Husk' }, 'Plain', { text: 'Sees all' }], grantedSkills: [{ gem: 'ManaDrain' }, { gem: 'None' }], gems }),
    ).toEqual({ mods: ['Art/Herald.dds', null], gems: ['Art/Drain.dds'] });
    expect(skillIcons({ mods })).toEqual({ mods: [], gems: [] });
  });

  it('writes the calls for an item, with its options', () => {
    const code = tooltipCode(pickOf('Heavy Belt', { advanced: true, quality: 20 }), '1.0.0.3.3');

    expect(code).toContain("import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';");
    expect(code).toContain('[...TOOLTIP_COLUMNS, ...ITEM_COLUMNS, ...MOD_COLUMNS]');
    expect(code).toContain('base: "Heavy Belt", items, mods, descriptions, advanced: true, quality: 20 }, tooltipData)');
    expect(tooltipCode(pickOf('Heavy Belt', { showProblems: true }), '1.0.0.3.3')).toContain('descriptions, showProblems: true }, tooltipData)');
    expect(tooltipCode(pickOf('Heavy Belt'), '1.0.0.3.3')).toContain('base: "Heavy Belt", items, mods, descriptions }, tooltipData)');
  });

  it('refuses items or mods that are not what the extractors write', async () => {
    const refused = (file: string, value: unknown) => loadItemSource('/d', fetchers({ ...itemFiles(), [file]: value }));

    await expect(refused('/d/items/meta.json', {})).rejects.toThrow('items meta.json has no patch');
    await expect(refused('/d/items/items.json', [])).rejects.toThrow('items.json is not an object');
    await expect(refused('/d/items/quality-types.json', [])).rejects.toThrow('quality-types.json is not an object');
    await expect(refused('/d/mods/mods.json', null)).rejects.toThrow('mods.json is not an object');
    await expect(refused('/d/mods/stat-descriptions.json', { blocks: {} })).rejects.toThrow('stat-descriptions.json is not stat descriptions');
    await expect(refused('/d/mods/stat-descriptions.json', { blocks: [] })).rejects.toThrow('stat-descriptions.json is not stat descriptions');
    await expect(refused('/d/mods/mod-ladders.json', [])).rejects.toThrow('mod-ladders.json is not an object');
  });

  it('sizes the tooltip by the bar, whatever is picked', async () => {
    const host = await open(`?sheet=tooltips&item=${encodeURIComponent('Heavy Belt')}`, { ...files(), ...itemFiles() });
    const scale = () => host.querySelector<HTMLElement>('.tooltip-stage')?.style.getPropertyValue('--poe2-tooltip-scale');

    expect(scale()).toBe('1');
    click(byText(host, '[role=radio]', '150%'));
    expect(scale()).toBe('1.5');
    click(byText(host, '.node-row .name', 'Crest Shield')?.closest('button'));
    expect(scale()).toBe('1.5');
  });

  it('shows in the tooltip what is wrong with a link, and keeps showing it on the next item', async () => {
    const host = await open(`?sheet=tooltips&item=${encodeURIComponent('Crest Shield')}&quality=99`, { ...files(), ...itemFiles() });
    const stage = () => host.querySelector('.tooltip-stage .poe2-tooltip')?.textContent;
    const problems = () => [...host.querySelectorAll('.stage-options .ui-chip')].find((item) => item.textContent?.startsWith('show problems'));

    expect(stage()).not.toContain('Invalid quality');
    click(problems());
    expect(window.location.search).toBe('?sheet=tooltips&item=Crest+Shield&quality=99&problems=1');
    expect(problems()?.textContent).toBe('show problems (1)');
    expect(stage()).toContain('Invalid quality');
    click(byText(host, '.node-row .name', 'Heavy Belt')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Heavy+Belt&quality=99&problems=1');
    click(problems());
    expect(window.location.search).not.toContain('problems');
  });

  it('loads the items only when their list opens, filters them by rarity, and draws a picked one with its options', async () => {
    const host = await open('?sheet=tooltips', { ...files(), ...itemFiles() });
    const names = () => [...host.querySelectorAll('.node-row .name')].map((row) => row.textContent);
    const chip = (text: string) => [...host.querySelectorAll('.ui-chip')].find((item) => item.textContent === text);
    const option = (text: string) => [...host.querySelectorAll('.stage-options .ui-chip')].find((item) => item.textContent === text);
    const stage = () => host.querySelector('.tooltip-stage .poe2-tooltip')?.textContent;

    expect(asked.some((url) => url.startsWith('/d/items/'))).toBe(false);
    click(byText(host, '[role=radio]', 'Items'));
    await flush();
    expect(asked).toContain('/d/mods/mods.json');
    expect(names()).toEqual(['Crest Shield', 'Heavy Belt', "Meginord's Girdle", 'Neural Catalyst', 'Refined Neural Catalyst']);
    expect(host.querySelector('.node-columns')?.textContent).toContain('Class');
    openFilters(host);
    click(chip('unique'));
    expect(names()).toEqual(["Meginord's Girdle"]);
    click(chip('unique'));

    click(byText(host, '.node-row .name', 'Heavy Belt')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Heavy+Belt');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Heavy Belt');
    expect(stage()).toContain('Has (1-3) Charm Slots');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__edge--left')).toBeNull();

    // Alt held turns it to the advanced view and back; the chip keeps it.
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__edge--left')?.textContent).toBe('Implicit');
    expect(window.location.search).toBe('?sheet=tooltips&item=Heavy+Belt');
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__edge--left')).toBeNull();
    click(option('advanced (Alt)'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Heavy+Belt&alt=1');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__edge--left')?.textContent).toBe('Implicit');

    // Quality raises the shield's armour; another item keeps the options.
    click(byText(host, '.node-row .name', 'Crest Shield')?.closest('button'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Crest+Shield&alt=1');
    await flush();
    // A shield grants a skill: the gems load, for its gem's tooltip on it.
    expect(asked).toContain('/d/gems/gems.json');
    expect(stage()).toContain('Armour: 30');
    click(option('20% quality'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Crest+Shield&alt=1&quality=20');
    expect(stage()).toContain('Armour: 36');
    expect(host.querySelector('.tooltip-stage img.poe2-tooltip__image')?.getAttribute('src')).toBe('/d/items/icons/Art/2DArt/SkillIcons/Block.png');
    click(option('20% quality'));
    click(option('advanced (Alt)'));
    expect(window.location.search).toBe('?sheet=tooltips&item=Crest+Shield');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Crest Shield');
    tab(host, 'Code');
    expect(host.querySelector('.detail pre')?.textContent).toContain('extractItems(source)');
  });

  it('opens an item from the URL, waiting for the items, and says when they do not load', async () => {
    let release = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const host = await open('?sheet=tooltips&item=Heavy%20Belt&alt=1', { ...files(), ...itemFiles() }, hold);

    expect(byText(host, '[role=radio]', 'Items')?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toBe('Loading the items...');
    release();
    await flush();
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Heavy Belt');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__edge--left')?.textContent).toBe('Implicit');

    const failed = await open('?sheet=tooltips&item=Heavy%20Belt', files());

    expect(failed.querySelector('.tooltip-stage .caption')?.textContent).toContain('missing /d/items/meta.json');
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
      id: 200,
      tree: { nodes: { 200: data.nodes[200] } },
    });
    expect(Object.keys(stages.used.colours)).toEqual(['skillpopuptitle', 'magic']);
    expect(Object.keys(stages.used.keywords)).toEqual(['Movement']);
    expect(stages.used.art).toEqual(['Art/NotableLeft', 'Art/NotableMiddle', 'Art/NotableRight']);
    expect(stages.used.anointments).toEqual([tooltipsJson().anointments['Ire']]);
  });

  it('has the icon of an item a line names among its art', () => {
    const json = { ...tooltipsJson(), keywordItems: { Movement: { item: 'Metadata/Boots', icon: 'Art/Boots.dds' } } };
    const data = tree();
    data.nodes[200] = { ...data.nodes[200]!, statsMarkup: ['10% increased [Movement|Movement Speed]'] };

    expect(tooltipStages({ kind: 'node', skill: 200 }, data, json)!.used.art).toContain('Art/Boots.dds');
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
    expect(gemRows(gemsJson(), 'nova').map((row) => [row.id, row.kind])).toEqual([['Metadata/Items/Gems/SkillGemIceNova', 'gem']]);
    expect(gemRows(gemsJson(), 'supportgem').map((row) => row.name)).toEqual(['Fire Attunement']);
    expect(gemRows({ B: { ...gemsJson()['SkillGemBare']!, name: 'Same' }, A: { ...gemsJson()['SkillGemBare']!, name: 'Same' } }, '').map((row) => row.id)).toEqual(['A', 'B']);
  });

  it("gives a gem's tooltip, its three entries and the art it draws with; none for a key the data lacks or before the gems load", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const stages = tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: 20 }, tree(), tooltipsJson(), gems)!;

    expect(stages.title).toBe('Ice Nova');
    expect(stages.badges).toEqual(['gem', 'active', 'level 20']);
    expect(stages.input).toEqual(gemTooltipInput(gems, 'Metadata/Items/Gems/SkillGemIceNova', 20));
    expect(stages.used.art).toEqual([
      'Art/GemTitle',
      'Art/2DArt/SkillIcons/IceNova.dds',
      'Art/GemFrame',
      'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova',
      'Art/GemSep',
      'Art/GemBorder',
      'Art/GemBand',
    ]);
    expect(tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: null }, tree(), tooltipsJson(), gems)!.badges).toContain('level range');
    const corrupted = tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: 20, quality: 23, corruption: 1, advanced: true }, tree(), tooltipsJson(), gems)!;

    expect(corrupted.badges).toEqual(['gem', 'active', 'level 20', '23% quality', 'corrupted', 'advanced (Alt)']);
    expect(corrupted.input).toMatchObject({ level: 20, quality: 23, corrupted: true, levelFromCorruption: 1, advanced: true });
    const twice = tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: 20, corruption: 0, twiceCorrupted: true }, tree(), tooltipsJson(), gems)!;

    const raised = tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: 20, globalLevels: 1 }, tree(), tooltipsJson(), gems)!;

    expect(raised.badges).toContain('+1 from global modifiers');
    expect(raised.input).toMatchObject({ level: 20, levelFromGlobalModifiers: 1 });
    expect(twice.badges).toContain('twice corrupted');
    expect(twice.input).toMatchObject({ corrupted: true, twiceCorrupted: true });
    expect(tooltipStages({ kind: 'gem', key: 'Nope', level: null }, tree(), tooltipsJson(), gems)).toBeNull();
    expect(tooltipStages({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: null }, tree(), tooltipsJson())).toBeNull();
  });

  it("gives buildTooltip a gem's entries under its key, and serves the gem's own art from the gems' icons", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));

    expect(gemTooltipInput(gems, 'SkillGemBare')).toEqual({ kind: 'gem', id: 'SkillGemBare', gemData: { gems: { SkillGemBare: gems.gems['SkillGemBare'] } } });
    expect(gemTooltipInput(gems, 'constructor')).toBeNull();

    const url = gemTooltipArtUrl('/d/gems', '/d/tooltips', { id: 'A', gemData: { gems: { A: gem({ name: 'A', kind: 'active', color: 'r', hoverImage: 'Art/Hover', icon: 'Art/Icon.dds' }) } } });

    expect([url('Art/Hover'), url('Art/Icon.dds'), url('Art/GemTitle')]).toEqual([
      '/d/gems/icons/Art/Hover.png',
      '/d/gems/icons/Art/Icon.png',
      '/d/tooltips/icons/Art/GemTitle.png',
    ]);
  });

  it("gives a support the sample character's skills, split by what it supports, and serves their icons from the gems' icons", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));

    // Its boxes' art and titles count as what the tooltip draws with; the skills' icons are the gems'.
    const stages = tooltipStages({ kind: 'gem', key: 'SupportGemFire', level: 1 }, tree(), tooltipsJson(), gems)!;

    expect(stages.used.art).toEqual(expect.arrayContaining(['Art/BoxOn', 'Art/BoxOff', 'Art/Branch', 'Art/BranchLast']));
    expect(stages.tooltip.panels?.map((panel) => panel.rows.length)).toEqual([0, 0]);
    // Its support requirement row, from gem-extractor's field; no brackets, as the explorer has no character.
    // The level it requires before it, as the game shows most lineage supports'. The sample skills have no Str
    // support the fixture knows: the gem counts as one in the inventory, its own 5 in brackets.
    expect(stages.tooltip.sections[0]?.map((line) => line.map((span) => span.text).join('')).slice(-2)).toEqual(['Requires: Level 65', 'Support Requirements: +5 Str (5)']);
    // A sample skill the data has comes in a box; its colours are read like the rest of the tooltip's.
    const withSpark = { ...gems, gems: { ...gems.gems, 'Metadata/Items/Gems/SkillGemSpark': { ...gems.gems['Metadata/Items/Gems/SkillGemIceNova']!, name: 'Spark' } } };
    const spark = tooltipStages({ kind: 'gem', key: 'SupportGemFire', level: 1 }, tree(), tooltipsJson(), withSpark)!;

    expect(spark.tooltip.panels?.map((panel) => panel.rows.map((row) => row.name[0]?.text))).toEqual([[], ['Spark']]);
    expect(spark.used.colours).toEqual(stages.used.colours);
    const plain = tooltipsJson();
    const { supportBox, ...gemArt } = plain.art.gem;

    expect(supportBox).toBeDefined();
    expect(tooltipStages({ kind: 'gem', key: 'SupportGemFire', level: 1 }, tree(), { ...plain, art: { ...plain.art, gem: gemArt } }, gems)!.used.art).not.toContain('Art/BoxOn');

    // The fixture has none of the sample's gems: the boxes are empty, and a skill gem gets none.
    expect(gemTooltipInput(gems, 'SupportGemFire')?.supportPanel).toEqual({ supportable: [], unsupportable: [] });
    expect(gemTooltipInput(gems, 'Metadata/Items/Gems/SkillGemIceNova')?.supportPanel).toBeUndefined();
    // The brackets: the supports socketed in the sample skills, this one counted once whether socketed or not.
    const socketed = [{ gem: 'Metadata/Items/Gems/SkillGemIceNova', supports: ['SupportGemFire', 'Missing'] }, { gem: 'SkillGemBare', supports: ['SupportGemFire'] }];

    expect(gemTooltipInput(gems, 'SupportGemFire', undefined, socketed)?.supportBrackets).toEqual({ str: 10 });
    expect(gemTooltipInput(gems, 'SupportGemFire')?.supportBrackets).toEqual({ str: 5 });
    expect(gemTooltipInput(gems, 'Metadata/Items/Gems/SkillGemIceNova')?.supportBrackets).toBeUndefined();
    // The skills' icons in its boxes are the gems'; any other DDS path (an inline image, `<<take>>`) is the tooltips'.
    const panel = { supportable: [{ name: 'Spark', icon: 'Art/Spark.dds', grantedSkills: [] }], unsupportable: [{ name: 'Zap', icon: null, grantedSkills: [] }] };
    const boxes = gemTooltipArtUrl('/d/gems', '/d/tooltips', { id: 'A', gemData: { gems: { A: gem({ name: 'A', kind: 'active', color: 'r' }) } }, supportPanel: panel });

    expect([boxes('Art/Spark.dds'), boxes('Art/GamepadActions/Take.dds')]).toEqual(['/d/gems/icons/Art/Spark.png', '/d/tooltips/icons/Art/GamepadActions/Take.png']);
  });

  it('reads a sample skill as supportPanel does: its types, the skills it and its supports grant, their rules', async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const skills = samplePanelSkills(gems, [{ gem: 'Metadata/Items/Gems/SkillGemIceNova', supports: ['SupportGemFire', 'Missing'] }, { gem: 'Nope' }, { gem: 'Metadata/Items/Gems/SkillGemSummonSpectre', supports: ['SkillGemBare'] }]);

    expect(skills.map((skill) => skill.name)).toEqual(['Ice Nova', 'Spectre']);
    expect(skills[0]?.grantedSkills?.map((skill) => skill.name)).toEqual(['Frost Burst', null]);
    expect(skills[0]?.supports).toEqual([gems.gems['SupportGemFire']!.supportRule]);
    // A skill gem socketed as a support brings no rule.
    expect(skills[1]).toMatchObject({ icon: 'Art/2DItems/Gems/Spectre.dds', grantedSkills: [], supports: [] });
    expect(SAMPLE_SKILLS.length).toBeGreaterThan(10);
  });

  it('writes the calls for a node and for a keyword', () => {
    expect(tooltipCode({ kind: 'node', skill: 200 }, '1.0')).toContain("buildTooltip({ kind: 'node', id: 200, tree }");
    expect(tooltipCode({ kind: 'node', skill: 200 }, '1.0')).toContain("from '@poe2-toolkit/tree-core/ggg'");
    expect(tooltipCode({ kind: 'keyword', id: 'Hit' }, '1.0')).toContain('{ kind: \'keyword\', id: "Hit" }');
    expect(tooltipCode({ kind: 'keyword', id: 'Hit' }, '1.0')).not.toContain('tree-core');
    // The node's tree is built in the sample itself, and the hook runs inside a component.
    expect(tooltipCode({ kind: 'node', skill: 200 }, '1.0')).toContain('const tree = normalizeGggTree(raw, patch);');
    expect(tooltipCode({ kind: 'keyword', id: 'Hit' }, '1.0')).toContain('export function PinnedTooltip() {\n  const pin = useTooltipPin();');
  });

  it('decodes the tables of each kind before the source', () => {
    const tables = (pick: Parameters<typeof tooltipCode>[0]) => /tables: (.+), tablesDir/.exec(tooltipCode(pick, '1.0'))![1];

    expect(tables({ kind: 'keyword', id: 'Hit' })).toBe('TOOLTIP_COLUMNS');
    expect(tables({ kind: 'node', skill: 200 })).toBe('[...TOOLTIP_COLUMNS, ...TREE_COLUMNS]');
    expect(tables({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', level: null })).toBe('[...TOOLTIP_COLUMNS, ...GEM_COLUMNS]');
    expect(tables({ kind: 'augment', id: RUNE.desert, socketed: false, bonded: false, slot: null })).toBe('[...TOOLTIP_COLUMNS, ...RUNE_COLUMNS]');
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

    expect(host.querySelector('.sheet-link[aria-current=page]')?.textContent).toBe('Tooltips');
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

    openFilters(host);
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

  it('lists the keywords, and every list is there to pick', async () => {
    const host = await open('?sheet=tooltips');
    vi.useFakeTimers();

    expect([...host.querySelectorAll<HTMLButtonElement>('[role=radio]')].filter((button) => button.disabled)).toEqual([]);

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
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
    expect(host.querySelector('.tooltip-stage .poe2-tooltip')?.getAttribute('data-frame')).toBe('gem');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Ice Nova');

    const select = () => host.querySelector<HTMLSelectElement>('.stage-options select')!;

    expect(select().value).toBe('range');
    expect([...select().options].map((option) => option.textContent)).toEqual(['Range', '1', '20', '21']);
    change(select(), '20');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20');
    expect(host.querySelector('.detail .badges')?.textContent).toContain('level 20');
    change(select(), 'range');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');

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

  it('lets a skill of one fixed level be corrupted for its quality, with no change of level, and a support not at all', async () => {
    const source = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const iceNova = source.gems['Metadata/Items/Gems/SkillGemIceNova']!;
    const fixed = { ...source, gems: { ...source.gems, 'Metadata/Items/Gems/SkillGemIceNova': { ...iceNova, minLevel: 20, maxLevel: 20 } } };

    expect(corruptionsOf(fixed, { key: 'Metadata/Items/Gems/SkillGemIceNova', level: 20 })).toContain(0);
    expect(corruptionsOf(fixed, { key: 'SupportGemFire', level: 1 })).toEqual([]);
    expect(globalLevelsOf(source, { key: 'Metadata/Items/Gems/SkillGemIceNova', level: 1 })).toEqual([19, 20]);
    expect(globalLevelsOf(source, { key: 'SupportGemFire', level: 1 })).toEqual([]);
  });

  it('leaves out of a link what the gem cannot have', async () => {
    const source = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const ice = (options: Omit<GemPick, 'kind' | 'key'> & { key?: string }): GemPick => ({ kind: 'gem', key: 'Metadata/Items/Gems/SkillGemIceNova', ...options });
    const expectFitted = (asked: Parameters<typeof ice>[0], fitted: Parameters<typeof ice>[0]) => expect(fittedGem(source, ice(asked))).toEqual(ice(fitted));

    expectFitted({ level: 20, quality: 99 }, { level: 20, quality: 20 });
    expectFitted({ level: 20, quality: 99, corruption: 1, twiceCorrupted: true, advanced: true }, { level: 20, quality: 23, corruption: 1, twiceCorrupted: true, advanced: true });
    // Level 0, a level 22 of a gem whose own go to 20, and a change over the range.
    expectFitted({ level: 1, corruption: -1 }, { level: 1, corruption: 0 });
    expectFitted({ level: 21, corruption: 1 }, { level: 21, corruption: 0 });
    expectFitted({ level: null, corruption: 1 }, { level: null, corruption: 0 });
    // Global modifiers add no more levels than it has data of, corruption's counted, and none over the range.
    expectFitted({ level: 1, globalLevels: 99 }, { level: 1, globalLevels: 20 });
    expectFitted({ level: 20, corruption: 1, globalLevels: 1 }, { level: 20, corruption: 1 });
    expectFitted({ level: null, globalLevels: 3 }, { level: null });
    expectFitted({ key: 'SkillGemBare', level: 1, globalLevels: 3 }, { key: 'SkillGemBare', level: 1 });
    // A support has neither, a gem without levels no change of one; a key the data lacks is as asked.
    expectFitted({ key: 'SupportGemFire', level: 1, quality: 20, corruption: 1, twiceCorrupted: true }, { key: 'SupportGemFire', level: 1 });
    expectFitted({ key: 'SkillGemBare', level: 1, corruption: 1 }, { key: 'SkillGemBare', level: 1, corruption: 0 });
    expectFitted({ key: 'Gone', level: 1, quality: 99 }, { key: 'Gone', level: 1, quality: 99 });

    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20&quality=99', { ...files(), ...gemFiles() });

    expect(host.querySelector('.tooltip-stage .poe2-tooltip')!.textContent).toContain('Quality: +20%');
  });

  it("shows a gem at a quality, corrupted and in the advanced view, as far as gem-core's limits go", async () => {
    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20', { ...files(), ...gemFiles() });
    const selects = () => [...host.querySelectorAll<HTMLSelectElement>('.stage-options select')];
    const values = (at: number) => [...selects()[at]!.options].map((option) => option.textContent);
    const shown = () => host.querySelector('.tooltip-stage .poe2-tooltip')!.textContent;

    expect(values(1).at(-1)).toBe('20%');
    // The gem has no level 19 here to go down to.
    expect(values(2)).toEqual(['None', 'Corrupted', '+1 level']);
    change(selects()[2], '1');
    expect(values(1).at(-1)).toBe('23%');
    change(selects()[1], '23');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20&quality=23&corruption=1');
    expect(shown()).toContain('20 Levels from Gem (Max)');
    expect(shown()).toContain('+1 Level from Corruption');
    expect(shown()).not.toContain('Additional Effects From Quality');

    const twice = () => byText(host, '.stage-options button', 'twice corrupted');

    click(twice());
    expect(window.location.search).toContain('corruption=1&twice=1');
    expect(shown()).toContain('Twice Corrupted');
    click(twice());
    expect(window.location.search).not.toContain('twice');
    expect(shown()).not.toContain('Twice');

    const advanced = () => byText(host, '.stage-options button', 'advanced (Alt)');

    click(advanced());
    expect(window.location.search).toContain('&alt=1');
    // Under the tab of the stat set the bonus is added to.
    expect(shown()).not.toContain('Additional Effects From Quality');
    click(byText(host, '.tooltip-stage [role=tab]', 'Ice Nova'));
    expect(shown()).toContain('Additional Effects From Quality');
    click(advanced());
    expect(window.location.search).not.toContain('alt');

    // Over the range there is no level to change; what is picked stays otherwise.
    change(selects()[0], 'range');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&quality=23&corruption=0');
    expect(values(2)).toEqual(['None', 'Corrupted']);
    click(twice());
    // Uncorrupted again, it has 20% at most.
    change(selects()[2], 'none');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&quality=20');
    expect(shown()).toContain('Quality: +20%');
    change(selects()[1], 'any');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');

    // A support takes neither.
    click(byText(host, '.node-row .name', 'Fire Attunement')?.closest('button'));
    expect(selects()).toHaveLength(1);
  });

  it("adds the levels of a character's modifiers to a gem, on a row of their own", async () => {
    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=1', { ...files(), ...gemFiles() });
    const select = () => host.querySelectorAll<HTMLSelectElement>('.stage-options select')[3];
    const shown = () => host.querySelector('.tooltip-stage .poe2-tooltip')!.textContent;

    expect([...select()!.options].map((option) => option.textContent)).toEqual(['None', '+19 levels', '+20 levels']);
    change(select(), '19');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=1&global=19');
    expect(shown()).toContain('+19 Levels from Global Modifiers');
    change(select(), 'none');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=1');
    expect(shown()).not.toContain('Global Modifiers');
    // At the last level there is data of, none can be added.
    change(host.querySelector<HTMLSelectElement>('.stage-options select')!, '20');
    expect([...select()!.options].map((option) => option.textContent)).toEqual(['None', '+1 level']);
    change(host.querySelector<HTMLSelectElement>('.stage-options select')!, '21');
    expect(select()).toBeUndefined();
  });

  it('switches the list in the bar, and keeps the options of the shown pick in the stage whatever the list', async () => {
    const host = await open('?sheet=tooltips', { ...files(), ...gemFiles() });

    expect(host.querySelector('.top-bar [role=radiogroup]')).not.toBeNull();
    expect(host.querySelector('.sidebar [role=radiogroup]')).toBeNull();

    // A node has no options.
    click(byText(host, '.node-row .name', 'Swift Hunter')!.closest('button'));
    expect(host.querySelector('.stage-options')).toBeNull();

    click(byText(host, '.top-bar [role=radio]', 'Gems'));
    await flush();
    click(byText(host, '.node-row .name', 'Ice Nova')?.closest('button'));
    expect(host.querySelector('.stage-options')?.textContent).toContain('Gem level');

    // The keyword list is shown, Ice Nova stays picked and its level can still change.
    click(byText(host, '.top-bar [role=radio]', 'Keywords'));
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
    change(host.querySelector('.stage-options select'), '20');
    expect(window.location.search).toBe('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20');
  });

  it('starts another pick centred, and keeps where the tooltip was moved while its options change', async () => {
    layOutStage();
    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova', { ...files(), ...gemFiles() });
    const frame = () => host.querySelector<HTMLElement>('.tooltip-frame')!;
    const pan = () => {
      act(() => {
        host.querySelector('.tooltip-pan')!.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 }));
      });
    };

    await flush();
    pan();
    expect(frame().style.transform).toBe('translate(0px, -40px)');
    change(host.querySelector('.stage-options select'), '20');
    expect(frame().style.transform).toBe('translate(0px, -40px)');

    click(byText(host, '.node-row .name', 'Fire Attunement')?.closest('button'));
    expect(frame().style.transform).toBe('translate(0px)');
  });

  it("says why a gem's tooltip did not build, and keeps the sheet", async () => {
    const served = { ...files(), ...gemFiles(), '/d/tooltips/tooltips.json': { ...tooltipsJson(), strings: {} } };
    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova', served);

    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toContain('The tooltip did not build: TooltipInputError: no client string');
    expect(host.querySelector('.detail h2')?.textContent).toBe('The tooltip did not build');
    expect(host.querySelector('.detail .badges')?.textContent).toBe('Metadata/Items/Gems/SkillGemIceNova');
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

    openFilters(host);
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
    const host = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20', { ...files(), ...gemFiles() }, hold);

    expect(byText(host, '[role=radio]', 'Gems')?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.tooltip-stage .caption')?.textContent).toBe('Loading the gems...');
    expect(host.querySelector('.detail h2')?.textContent).toBe('No tooltip picked');
    release();
    await flush();
    expect(host.querySelector('.tooltip-stage .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
    expect(host.querySelector('.node-row[aria-current=true] .name')?.textContent).toBe('Ice Nova');

    const failed = await open('?sheet=tooltips&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova', files());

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

  it("shows a quest reward's options in the panel and over the ring", async () => {
    const host = await open('?node=52660', { ...files(), '/d/tree/data.json': { ...rawTree(), questRewards: QUEST_REWARDS } });
    const options = (at: string) => [...host.querySelectorAll(`${at} .poe2-tooltip__option`)].map((option) => option.textContent);

    expect(options('.panel-tooltip')).toEqual(['125% increased Stun Threshold', '230% increased Elemental Ailment Threshold']);
    expect(host.querySelector('.stat-block')).toBeNull();

    act(() => view.props?.onQuestRewardHover?.(52660, { x: 40, y: 50 }));
    expect(options('.hover-tooltip')).toHaveLength(2);
    act(() => view.props?.onQuestRewardHover?.(null));
    expect(host.querySelector('.hover-tooltip')).toBeNull();
  });

  it('shows the hovered node beside the pointer, gone when the pointer leaves', async () => {
    const host = await open('?sheet=tree');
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
    const host = await open('?sheet=tree');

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
    const host = await open('?sheet=tree');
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
    const host = await open('?sheet=tree');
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
