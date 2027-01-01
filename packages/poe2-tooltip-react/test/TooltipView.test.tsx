import { buildTooltip, markupLines } from '@poe2-toolkit/tooltip-core';
import type { GemLink, Line, Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { spanColour, TooltipText, TooltipView } from '../src/index.js';
import type { GemPopup, TooltipTextProps } from '../src/index.js';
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
    gem: { title: 'gem-title', titleLineage: 'gem-title-lineage', background: 'gem-bg', statLine: 'gem-band', separator: 'gem-sep', iconFrame: 'gem-frame', tabActive: header('tab-on'), tabInactive: header('tab-off'), tabDivider: 'tab-line' },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {
    Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' },
    Fear: { name: 'Concentrated Liquid Fear', icon: 'Art/Fear.dds' },
  },
  strings: {},
  images: {},
  frames: {},
};

const line = (text: string) => [{ text, colour: 'magic' }];

/** A gem's tooltip as tooltip-core lays it out: a one-image header, art behind it, sections apart by art, gap or nothing. */
const GEM: Tooltip = {
  frame: 'gem',
  header: null,
  banner: 'gem-title',
  title: [{ text: 'Arc', colour: 'gem' }],
  subtitle: [{ text: 'Spell', colour: '#6e9a97' }],
  icon: { image: 'Art/Arc.dds', frame: 'gem-frame' },
  background: 'Art/GemHoverImageArc',
  separator: 'gem-sep',
  sections: [[line('Level: 1')], [line('One'), line('Two\nlines'), line('Three')], [line('Quality:')], [line('Chains')], [line('Footer')]],
  sectionStyles: [
    { align: 'left' },
    { align: 'center', band: 'gem-band' },
    { align: 'center', before: 'gap' },
    { align: 'center', band: 'gem-band', before: 'none' },
    { align: 'center', before: 'gap' },
  ],
  anointment: [],
  align: 'left',
};

const artUrl = (sprite: string): string => `/art/${sprite}.png`;

const NODE: Tooltip = buildTooltip(
  {
    kind: 'node',
    id: 1,
    tree: {
      nodes: {
        1: {
          skill: 1,
          name: 'Heavy Blow',
          isNotable: true,
          stats: ['20% increased Damage with Hits'],
          statsMarkup: ['20% increased Damage with [Hit|Hits]'],
          flavourText: 'Old words',
          recipe: ['Ire', 'Fear'],
        },
      },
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

function render(tooltip: Tooltip, extra: { className?: string; children?: React.ReactNode; gemTooltip?: (gem: GemLink) => GemPopup | null } = {}, data = DATA): void {
  act(() => root.render(<TooltipView tooltip={tooltip} data={data} artUrl={artUrl} {...extra} />));
}

const q = (selector: string): HTMLElement => host.querySelector(selector) as HTMLElement;

/** A size the app may set, scaled: the default in em has the scale taken out, as the text it follows is scaled. */
const sized = (name: string, size: string): string => `calc(var(--poe2-tooltip-${name}, calc(${size} / var(--poe2-tooltip-scale, 1))) * var(--poe2-tooltip-scale, 1))`;

describe('TooltipView for a gem', () => {
  it('draws the one-image header with the title and subtitle on it, and the art behind the tooltip', () => {
    render(GEM);

    expect(q('.poe2-tooltip').dataset['frame']).toBe('gem');
    expect(q('.poe2-tooltip').style.backgroundImage).toBe('url("/art/Art/GemHoverImageArc.png")');
    expect(q('.poe2-tooltip').style.maxWidth).toBe(sized('max-width', '32em'));
    expect(q('.poe2-tooltip__header').style.backgroundImage).toBe('url("/art/gem-title.png")');
    expect(q('.poe2-tooltip__header > img')).toBeNull();
    expect(q('.poe2-tooltip__title').textContent).toBe('Arc');
    expect(q('.poe2-tooltip__subtitle').textContent).toBe('Spell');
    expect(q('.poe2-tooltip__icon').style.backgroundImage).toBe('url("/art/gem-frame.png")');
    expect(q('.poe2-tooltip__icon img').getAttribute('src')).toBe('/art/Art/Arc.dds.png');
  });

  it('draws the tabs after their sections, the first open, each with its own tabs, and opens another on a click', () => {
    const tab = (label: string, text: string, tabs?: Tooltip['tabs']) => ({
      label: line(label),
      sections: [[line(text)]],
      sectionStyles: [{ align: 'center' as const, before: 'gap' as const }],
      ...(tabs && { tabs }),
    });
    render({
      ...GEM,
      tabs: [tab('Trap', 'Trap lines', [tab('Primary', 'Primary lines'), tab('Small', 'Small lines')]), tab('Fragments', 'Fragment lines')],
      tabsAt: 2,
      tabArt: { active: header('tab-on'), inactive: header('tab-off'), divider: 'tab-line' },
    });

    // The game's art: each row on its line, the open tab in the active corners and strip, a closed one in the others.
    const rows = [...host.querySelectorAll<HTMLElement>('[role=tablist]')];
    const parts = (item: Element) => [...item.querySelectorAll('img')].map((img) => img.getAttribute('src'));

    expect(rows.map((row) => row.style.backgroundImage)).toEqual(['url("/art/tab-line.png")', 'url("/art/tab-line.png")']);
    expect(parts(rows[0]!.children[0]!)).toEqual(['/art/tab-on-left.png', '/art/tab-on-right.png']);
    expect((rows[0]!.children[0]!.querySelector('span') as HTMLElement).style.backgroundImage).toBe('url("/art/tab-on-middle.png")');
    expect(parts(rows[0]!.children[1]!)).toEqual(['/art/tab-off-left.png', '/art/tab-off-right.png']);

    const body = q('.poe2-tooltip__body');
    const lists = () => [...host.querySelectorAll('[role=tablist]')].map((list) => [...list.querySelectorAll('[role=tab]')].map((item) => `${item.textContent}${item.getAttribute('aria-selected') === 'true' ? '*' : ''}`));

    expect([...body.children].map((child) => child.className)).toEqual([
      'poe2-tooltip__section',
      'poe2-tooltip__section',
      'poe2-tooltip__tabs',
      'poe2-tooltip__section',
      'poe2-tooltip__section',
      'poe2-tooltip__section',
    ]);
    expect(lists()).toEqual([['Trap*', 'Fragments'], ['Primary*', 'Small']]);
    expect(q('[role=tabpanel]').textContent).toBe('Trap linesPrimarySmallPrimary lines');
    // A tab's first section takes the break its style says.
    expect(q('[role=tabpanel] .poe2-tooltip__section').firstElementChild?.className).toBe('poe2-tooltip__gap');

    act(() => host.querySelectorAll<HTMLElement>('[role=tablist]')[1]!.querySelectorAll<HTMLElement>('[role=tab]')[1]!.click());
    expect(lists()).toEqual([['Trap*', 'Fragments'], ['Primary', 'Small*']]);
    expect(q('[role=tabpanel]').textContent).toBe('Trap linesPrimarySmallSmall lines');

    act(() => q('[role=tab]:nth-child(2)').click());
    expect(lists()).toEqual([['Trap', 'Fragments*']]);
    expect(q('[role=tabpanel]').textContent).toBe('Fragment lines');

    // Rebuilt with fewer tabs, the last one stays open.
    render({ ...GEM, tabs: [tab('Only', 'Only lines')], tabsAt: 2 });
    expect(lists()).toEqual([['Only*']]);
  });

  it("opens another tooltip's tabs on the first, and draws no tabs for an empty list", () => {
    const tab = (label: string) => ({ label: line(label), sections: [[line(`${label} lines`)]], sectionStyles: [{ align: 'center' as const }] });
    const open = () => [...host.querySelectorAll('[role=tab]')].find((item) => item.getAttribute('aria-selected') === 'true')?.textContent;

    render({ ...GEM, tabs: [tab('One'), tab('Two'), tab('Three')], tabsAt: 1 });
    act(() => host.querySelectorAll<HTMLElement>('[role=tab]')[2]!.click());
    expect(open()).toBe('Three');
    render({ ...GEM, title: line('Other'), tabs: [tab('A'), tab('B'), tab('C')], tabsAt: 1 });
    expect(open()).toBe('A');

    render({ ...GEM, sections: [], tabs: [{ label: line('Nested'), sections: [], sectionStyles: [], tabs: [] }] });
    expect(host.querySelectorAll('[role=tablist]')).toHaveLength(1);
    render({ ...GEM, sections: [], tabs: [] });
    expect(q('[role=tablist]')).toBeNull();
    expect(q('.poe2-tooltip__body')).toBeNull();
  });

  it('draws the tabs after every section without tabsAt', () => {
    render({ ...GEM, tabs: [{ label: line('Only'), sections: [], sectionStyles: [] }] });

    expect(q('.poe2-tooltip__body').lastElementChild?.className).toBe('poe2-tooltip__tabs');
    // Without the game's art, a tab is its label alone.
    expect(q('[role=tab] img')).toBeNull();
    expect(q('[role=tablist]').style.backgroundImage).toBe('');
  });

  it("draws the game's inline image in a line, as tall as the text", () => {
    render({ ...GEM, sections: [[[{ text: 'Growth (', colour: 'magic' }, { text: '', colour: 'magic', image: 'Art/Spell' }, { text: ')', colour: 'magic' }]]] });

    expect(q('.poe2-tooltip__image').getAttribute('src')).toBe('/art/Art/Spell.png');
    // Inline under a page's reset that makes images blocks.
    expect(q('.poe2-tooltip__image').style.display).toBe('inline');
    expect(q('.poe2-tooltip__body .poe2-tooltip__line').textContent).toBe('Growth ()');
  });

  it('draws the foot under the options', () => {
    render({ ...GEM, sections: [], options: { items: [{ number: 1, picked: false, lines: [[{ text: 'Strength', colour: 'magic' }]] }] }, foot: [[{ text: 'Unallocated', colour: 'default' }]] });

    expect(q('.poe2-tooltip__options').nextElementSibling!.className).toBe('poe2-tooltip__foot');
    expect(q('.poe2-tooltip__foot').textContent).toBe('Unallocated');
  });

  it('draws the foot of a tooltip with nothing else', () => {
    render({ ...GEM, sections: [], foot: [[{ text: 'Unallocated', colour: 'default' }]] });

    expect(q('.poe2-tooltip__foot').style.marginTop).toBe('1.08em');
  });

  it('draws the icon of an item before its name, kept on one line with the first word', () => {
    render({ ...GEM, sections: [[[{ text: 'Perfect Essence', colour: 'magic', underline: true, item: { item: 'Metadata/E', icon: 'Art/Essence.dds' } }]]] });

    expect(q('.poe2-tooltip__item').getAttribute('src')).toBe('/art/Art/Essence.dds.png');
    expect(q('.poe2-tooltip__item').parentElement!.textContent).toBe('Perfect');
    expect(q('.poe2-tooltip__item').parentElement!.style.whiteSpace).toBe('nowrap');
    expect(q('.poe2-tooltip__body .poe2-tooltip__line').textContent).toBe('Perfect Essence');
  });

  it("draws a line's edge labels at its edges, apart from its text", () => {
    render({
      ...GEM,
      sections: [[
        [
          { text: 'Prefix', colour: 'default', edge: 'left' },
          { text: 'T1', colour: 'default', edge: 'right' },
          { text: '+11(10-14) to maximum Mana', colour: 'magic' },
        ],
        [{ text: 'plain', colour: 'magic' }],
      ]],
    });

    const [edged, plain] = [...document.querySelectorAll<HTMLElement>('.poe2-tooltip__body .poe2-tooltip__line')];

    expect(edged!.style.position).toBe('relative');
    // A margin kept on both sides: the labels never cover the text, which stays centred.
    expect(edged!.style.paddingInline).toBe('3.5em');
    expect(q('.poe2-tooltip__edge--left').textContent).toBe('Prefix');
    expect(q('.poe2-tooltip__edge--left').style.left).toBe('-1.6em');
    // Both on the dark box, so a label reads over what shows through the tooltip.
    expect(q('.poe2-tooltip__edge--left').style.background).toBe(q('.poe2-tooltip__edge--right').style.background);
    expect(q('.poe2-tooltip__edge--left').style.background).toContain('--poe2-tooltip-edge-background');
    expect(q('.poe2-tooltip__edge--right').textContent).toBe('T1');
    expect(q('.poe2-tooltip__edge--right').style.right).toBe('-1.6em');
    expect(edged!.lastElementChild!.textContent).toBe('+11(10-14) to maximum Mana');
    expect(plain!.style.position).toBe('');
  });

  it("draws a line's own band at both its ends, the left one turned, and the text over it", () => {
    const band = { text: '', colour: 'magic', band: 'green-band' };

    render({ ...GEM, sections: [[[band, { text: '17% increased Attack Speed', colour: 'magic' }], [band, { text: 'T3', colour: 'magic', edge: 'right' }, { text: '+23 to Dexterity', colour: 'magic' }]]], sectionStyles: [] });

    const [plain, edged] = [...document.querySelectorAll<HTMLElement>('.poe2-tooltip__body .poe2-tooltip__line')];
    const ends = [...plain!.querySelectorAll<HTMLElement>('.poe2-tooltip__band')];

    expect(plain!.style.position).toBe('relative');
    expect(plain!.style.paddingInline).toBe('');
    expect(ends.map((end) => end.style.borderImageSource)).toEqual(['url("/art/green-band.png")', 'url("/art/green-band.png")']);
    expect(ends.map(({ style }) => [style.left, style.right, style.transform])).toEqual([['-1em', '', 'rotate(180deg)'], ['', '-1em', '']]);
    // After the band, so drawn over it, with no layer that would hold a popup in.
    expect((plain!.lastElementChild as HTMLElement).style.position).toBe('relative');
    expect((plain!.lastElementChild as HTMLElement).style.zIndex).toBe('');
    expect(plain!.textContent).toBe('17% increased Attack Speed');
    expect(edged!.style.paddingInline).toBe('3.5em');
    expect([...edged!.children].map((child) => child.textContent)).toEqual(['', '', 'T3', '+23 to Dexterity']);
  });

  it("draws an image as tall as its text, or as its height says (Hinekora's Lock)", () => {
    const eye = { text: '', colour: 'default', image: 'eye' };

    render({ ...GEM, sections: [[[eye], [{ ...eye, imageHeight: 1.6 }]]], sectionStyles: [] });

    expect([...document.querySelectorAll<HTMLImageElement>('.poe2-tooltip__image')].map((image) => image.style.height)).toEqual(['1em', '1.6em']);
  });

  it("draws the bands of an item's advanced view: one behind a group's lines at the left, one behind a mod's at the right", () => {
    const item = { modBand: 'dark-band', desecratedSymbol: 'gem', desecratedBand: 'green-band', breachBand: 'purple-band', vaalSymbol: 'mask', hinekorasLock: 'eye' };
    const words = (text: string) => ({ text, colour: 'magic' });
    const band = (name: string, more: object = {}) => ({ text: '', colour: 'magic', band: name, ...more });
    const tooltip: Tooltip = {
      ...GEM,
      sections: [[
        [
          band('dark-band', { edge: 'left', lines: 3 }), { text: 'Prefix', colour: 'default', edge: 'left' },
          band('dark-band', { edge: 'right', lines: 2 }), { text: 'T2', colour: 'default', edge: 'right', lines: 2 },
          words('+56 to Armour'),
        ],
        [words('+44 to Evasion Rating')],
        [band('green-band'), { text: 'T7', colour: 'default', edge: 'right' }, words('+83 to Accuracy Rating')],
        [words('A line of the app')],
      ]],
      sectionStyles: [],
    };

    render(tooltip, {}, { ...DATA, art: { ...DATA.art, item } });

    const section = q('.poe2-tooltip__body .poe2-tooltip__section');
    const own = (element: Element) => [...element.children].filter((child) => child.matches('.poe2-tooltip__band, .poe2-tooltip__edge')).map((child) => child.textContent || (child as HTMLElement).style.borderImageSource.replace(/^.*\/|\.png.*$/g, ''));
    const [group, plain] = [...section.children] as [HTMLElement, HTMLElement];
    const [groupBand, mod, desecrated] = [...group.children] as [HTMLElement, HTMLElement, HTMLElement];
    const [first, second] = [...mod.querySelectorAll<HTMLElement>('.poe2-tooltip__line')] as [HTMLElement, HTMLElement];

    // Each band and mark in the block of the lines it is for, the group's label in its first line.
    expect(section.children).toHaveLength(2);
    expect([group.className, mod.className, desecrated.className, plain.className]).toEqual(['poe2-tooltip__block', 'poe2-tooltip__block', 'poe2-tooltip__line', 'poe2-tooltip__line']);
    expect([own(group), own(mod), own(first), own(second), own(desecrated), own(plain)]).toEqual([['dark-band'], ['dark-band', 'T2'], ['Prefix'], [], ['green-band', 'green-band', 'T7'], []]);
    expect([groupBand.style.left, groupBand.style.zIndex, (mod.firstElementChild as HTMLElement).style.right]).toEqual(['-1em', '1', '-1em']);
    expect(q('.poe2-tooltip__edge--right').style.top).toBe('50%');
    // The dark band is narrower than a desecrated mod's.
    expect([groupBand, desecrated.firstElementChild as HTMLElement].map((end) => end.style.width)).toEqual([sized('mod-band-width', '3em'), sized('band-width', '5em')]);
    // Every line of the group keeps the labels' margin and has its text over the band; no label has a box of its own there.
    expect([first, second, desecrated, plain].map((element) => element.style.paddingInline)).toEqual(['3.5em', '3.5em', '3.5em', '']);
    expect([first, second, desecrated].map((element) => (element.lastElementChild as HTMLElement).style.position)).toEqual(['relative', 'relative', 'relative']);
    expect([...document.querySelectorAll<HTMLElement>('.poe2-tooltip__edge')].map((label) => label.style.background)).toEqual(['', '', '']);
  });

  it('keeps the margin of a line whose only mark is a band at its edge, so the band never covers the text', () => {
    const side = (more: object) => ({ text: '', colour: 'magic', band: 'dark-band', ...more });

    render({
      ...GEM,
      sections: [[
        // A group of two mods without a tier: the label is by the first alone.
        [side({ edge: 'left', lines: 2 }), { text: 'Prefix', colour: 'default', edge: 'left' }, side({ edge: 'right' }), ...line('One')],
        [side({ edge: 'right' }), ...line('Two')],
        // A group with no label, of one mod.
        [side({ edge: 'left' }), side({ edge: 'right' }), ...line('Three')],
        // A group with no label, of one mod of two lines.
        [side({ edge: 'left', lines: 2 }), side({ edge: 'right', lines: 2 }), ...line('Four')],
        line('Five'),
        line('Plain'),
      ]],
      sectionStyles: [],
    });

    expect([...document.querySelectorAll<HTMLElement>('.poe2-tooltip__body .poe2-tooltip__line')].map(({ style }) => style.paddingInline)).toEqual(['3.5em', '3.5em', '3.5em', '3.5em', '3.5em', '']);
  });

  it('draws a band for more lines than there are behind those there are', () => {
    render({ ...GEM, sections: [[[{ text: '', colour: 'magic', band: 'green-band', lines: 9 }, ...line('One')], line('Two')]], sectionStyles: [] });

    expect(document.querySelectorAll('.poe2-tooltip__block .poe2-tooltip__line')).toHaveLength(2);
    expect(document.querySelectorAll('.poe2-tooltip__band')).toHaveLength(2);
  });

  it("repeats the pattern of the header's middle at its own size", () => {
    render(NODE);
    const { backgroundRepeat, backgroundSize } = (q('.poe2-tooltip__header').children[1] as HTMLElement).style;

    expect([backgroundRepeat, backgroundSize]).toEqual(['repeat-x', 'auto 100%']);
  });

  it("draws the symbol over both of the header's caps, the caps alone without one", () => {
    const item: Tooltip = { ...GEM, frame: 'item', header: header('rare'), sections: [], symbol: 'green-gem' };

    delete item.banner;
    render(item);

    const caps = [...document.querySelectorAll<HTMLElement>('.poe2-tooltip__cap')];

    expect(caps.map((cap) => [...cap.querySelectorAll('img')].map((image) => image.getAttribute('src')))).toEqual([
      ['/art/rare-left.png', '/art/green-gem.png'],
      ['/art/rare-right.png', '/art/green-gem.png'],
    ]);
    expect([...document.querySelectorAll<HTMLElement>('.poe2-tooltip__symbol')].map(({ style }) => [style.left, style.right])).toEqual([['35.2%', ''], ['', '35.2%']]);

    delete item.symbol;
    render(item);
    expect(q('.poe2-tooltip__cap')).toBeNull();
    expect(document.querySelectorAll('.poe2-tooltip__header > img')).toHaveLength(2);
  });

  it('sets no common ligatures, which Fontin draws as a gap ("Su x")', () => {
    render(GEM);

    expect(q('.poe2-tooltip').getAttribute('style')).toContain('font-variant-ligatures: no-common-ligatures');
  });

  it('draws no subtitle without one', () => {
    render({ ...GEM, subtitle: undefined, icon: undefined } as unknown as Tooltip);

    expect(q('.poe2-tooltip__subtitle')).toBeNull();
    expect(q('.poe2-tooltip__icon')).toBeNull();
  });

  it("aligns each section as its style says and puts the separator art, a gap or nothing before it", () => {
    render(GEM);

    const sections = [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__section')];

    expect(sections.map((section) => section.style.textAlign)).toEqual(['left', 'center', 'center', 'center', 'center']);
    expect(sections.map((section) => (section.firstElementChild as HTMLElement).className)).toEqual([
      'poe2-tooltip__line',
      'poe2-tooltip__separator',
      'poe2-tooltip__gap',
      'poe2-tooltip__line',
      'poe2-tooltip__gap',
    ]);
    expect(q('.poe2-tooltip__separator').style.backgroundImage).toBe('url("/art/gem-sep.png")');
  });

  it('puts every other line of a banded section on the band, and keeps a line break in a line', () => {
    render(GEM);

    const lines = [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__section')[1]!.querySelectorAll<HTMLElement>('.poe2-tooltip__line')];

    expect(lines.map((element) => element.style.backgroundImage)).toEqual(['', 'url("/art/gem-band.png")', '']);
    expect(lines[1]!.style.whiteSpace).toBe('var(--poe2-tooltip-line-white-space, pre-line)');
  });
});

describe("TooltipView for a support gem's skill boxes", () => {
  const ART = { box: 'box-on', branch: 'branch-mid', lastBranch: 'branch-last' };
  const PANELS: Tooltip = {
    ...GEM,
    border: 'gem-border',
    panels: [
      {
        title: [{ text: 'Supportable Skills', colour: 'magic' }],
        supported: true,
        rows: [
          { name: line('Herald of Ice'), icon: 'Art/HeraldOfIce.dds', grantedSkills: [] },
          { name: line('Wind Dancer'), icon: null, grantedSkills: [line('Gale Force'), []] },
        ],
        art: ART,
      },
      {
        title: [{ text: 'Unsupportable Skills', colour: '#ff0000' }],
        supported: false,
        rows: [{ name: line('Shard Scavenger'), icon: null, grantedSkills: [] }],
        art: { ...ART, box: 'box-off' },
      },
    ],
  };
  const boxes = () => [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__panel')];

  it("draws the boxes side by side with the game's art: its box behind the title, a row per skill on its icon square, every other row lighter", () => {
    render(PANELS);

    expect(boxes().map((box) => box.dataset['supported'])).toEqual(['true', 'false']);
    // The art carries the tick and the cross: the titles are text alone.
    expect(boxes().map((box) => box.querySelector('.poe2-tooltip__panel-title')?.textContent)).toEqual(['Supportable Skills', 'Unsupportable Skills']);
    expect(boxes().map((box) => (box.querySelector('.poe2-tooltip__panel-box') as HTMLElement).style.borderImageSource)).toEqual([
      'url("/art/box-on.png")',
      'url("/art/box-off.png")',
    ]);
    const rows = [...boxes()[0]!.querySelectorAll<HTMLElement>('.poe2-tooltip__panel-row')];

    expect(rows.map((row) => row.style.background)).toEqual(['', 'var(--poe2-tooltip-panel-stripe, #161616)']);
    // The icon's frame on its edge, in its name's colour, as the game draws it.
    expect((rows[0]!.querySelector('.poe2-tooltip__panel-icon-frame') as HTMLElement).style.borderColor).toBe('var(--poe2-tooltip-colour-magic, #8888ff)');
    expect((rows[1]!.querySelector('.poe2-tooltip__panel-icon-frame') as HTMLElement).style.borderColor).toBe('var(--poe2-tooltip-colour-magic, #8888ff)');
    expect(rows[0]!.querySelector('img')?.getAttribute('src')).toBe('/art/Art/HeraldOfIce.dds.png');
    // A further skill on its branch line, the last on the closing one, ticked in the title's colour; a nameless one empty.
    const granted = [...rows[1]!.querySelectorAll('.poe2-tooltip__panel-granted')];

    expect(granted.map((item) => item.querySelector('img')?.getAttribute('src'))).toEqual(['/art/branch-mid.png', '/art/branch-last.png']);
    expect(granted.map((item) => item.textContent)).toEqual(['\u2714Gale Force', '\u2714']);
    expect((granted[0]!.querySelector('span') as HTMLElement).style.color).toBe('var(--poe2-tooltip-colour-magic, #8888ff)');
    expect(rows[1]!.querySelector(':scope > div:first-child img')).toBeNull();
  });

  it("frames the tooltip with the game's frame, drawn over it", () => {
    render(PANELS);

    expect(q('.poe2-tooltip__border').style.borderImageSource).toBe('url("/art/gem-border.png")');
    expect(q('.poe2-tooltip').lastElementChild?.className).toBe('poe2-tooltip__border');
    render(GEM);
    expect(q('.poe2-tooltip__border')).toBeNull();
  });

  it('draws a plain box, its mark and branch lines as text, without the art', () => {
    render({ ...PANELS, panels: PANELS.panels!.map(({ title, supported, rows }) => ({ title, supported, rows })) });

    expect(boxes().map((box) => box.querySelector('.poe2-tooltip__panel-title')?.textContent)).toEqual(['\u2714Supportable Skills', '\u2715Unsupportable Skills']);
    expect(q('.poe2-tooltip__panel-box')).toBeNull();
    expect([...host.querySelectorAll('.poe2-tooltip__panel-granted')].map((item) => item.textContent)).toEqual(['\u251c\u2714Gale Force', '\u2514\u2714']);
  });

  it('draws no boxes for none, or an empty list, and a mark without a colour for a title with no run', () => {
    render(GEM);
    expect(q('.poe2-tooltip__panels')).toBeNull();
    render({ ...GEM, panels: [] });
    expect(q('.poe2-tooltip__panels')).toBeNull();
    render({ ...GEM, panels: [{ title: [], supported: true, rows: [{ name: line('Spark'), icon: null, grantedSkills: [line('Echo')] }] }] });
    expect((q('.poe2-tooltip__panel-title > span')).style.color).toBe('');
    expect((q('.poe2-tooltip__panel-granted > span:nth-child(2)')).style.color).toBe('');
    // An icon framed with no name to take the colour from: no colour of its own.
    render({ ...GEM, panels: [{ title: [], supported: true, rows: [{ name: [], icon: 'Art/Spark.dds', grantedSkills: [] }], art: ART }] });
    expect((q('.poe2-tooltip__panel-icon-frame')).style.borderColor).toBe('');
  });
});

describe('TooltipView', () => {
  it('draws the header art around the title and marks the frame', () => {
    render(NODE);

    expect(q('.poe2-tooltip').dataset['frame']).toBe('notable');
    // Every tooltip wraps its lines past its widest, not only a gem's: a jewel's line on how it is used.
    expect(q('.poe2-tooltip').style.maxWidth).toBe(sized('max-width', '32em'));
    expect([...host.querySelectorAll('.poe2-tooltip__header > img')].map((img) => img.getAttribute('src'))).toEqual([
      '/art/notable-left.png',
      '/art/notable-right.png',
    ]);
    expect(q('.poe2-tooltip__header div').style.backgroundImage).toBe('url("/art/notable-middle.png")');
    // The strip runs a pixel under each cap, which is drawn over it: no seam at a scale that leaves a part of a pixel.
    expect(q('.poe2-tooltip__header div').style.margin).toBe('0px -1px');
    expect([...host.querySelectorAll<HTMLElement>('.poe2-tooltip__header > img')].map((img) => img.style.zIndex)).toEqual(['1', '1']);
    expect(q('.poe2-tooltip__title').textContent).toBe('Heavy Blow');
    expect(q('.poe2-tooltip__title').style.fontSize).toBe('calc(var(--poe2-tooltip-title-size, 1.2em) * var(--poe2-tooltip-scale, 1))');
  });

  it("draws an item's two-line title in the header made for two: a rare's name over its base", () => {
    render({ ...NODE, frame: 'item', anointment: [], header: header('rare'), title: [{ text: 'Doom Visage', colour: '#ffe157' }], subtitle: [{ text: 'Hooded Mask', colour: '#ffe157' }] });

    expect(q('.poe2-tooltip__header').style.height).toBe('calc(var(--poe2-tooltip-header-double-height, 64px) * var(--poe2-tooltip-scale, 1))');
    expect(q('.poe2-tooltip__header div').style.flexDirection).toBe('column');
    expect([...host.querySelectorAll('.poe2-tooltip__header .poe2-tooltip__title')].map((title) => title.textContent)).toEqual([
      'Doom Visage',
      'Hooded Mask',
    ]);
    expect(q('.poe2-tooltip__subtitle').textContent).toBe('Hooded Mask');
  });

  it("centres a title too long for one line under itself, or keeps it on one line as the game does", () => {
    render({ ...NODE, frame: 'item', anointment: [], header: header('magic'), title: [{ text: 'Mistbound Thawing Charm of the Doctor', colour: '#8888ff' }] });

    const line = q('.poe2-tooltip__title .poe2-tooltip__line');

    expect(line.style.textAlign).toBe('center');
    expect(line.style.whiteSpace).toBe('var(--poe2-tooltip-title-white-space, pre-line)');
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
    expect((link.firstElementChild as HTMLElement).getAttribute('style')).toContain('text-decoration-line: underline');
    expect(q('.poe2-tooltip__popup')).toBeNull();

    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Hit Damage');
    const popup = q('.poe2-tooltip__popup');
    expect(popup.style.maxWidth).toBe('min(calc(var(--poe2-tooltip-popup-width, 28em) * var(--poe2-tooltip-scale, 1)), calc(100vw - 16px))');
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
    expect(popup.style.marginBottom).toBe('calc(var(--poe2-tooltip-popup-gap, 4px) * var(--poe2-tooltip-scale, 1))');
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
    // Underlined as the game does, the line further below the letters than a browser's own.
    expect(bold.getAttribute('style')).toContain('text-decoration-line: underline');
    expect(bold.getAttribute('style')).toContain('text-underline-offset: var(--poe2-tooltip-underline-offset, 0.16em)');
    expect([...host.querySelectorAll('span')].find((span) => span.textContent === 'b')!.style.color).toBe('rgb(1, 2, 3)');
  });
});

describe("TooltipView for a quest reward's options", () => {
  const items = [
    { number: 1, picked: false, lines: [line('One')] },
    { number: 2, picked: true, lines: [line('Two'), line('More')] },
  ];
  const OPTIONS: Tooltip = { frame: null, header: null, title: line('Venom Draught'), sections: [], anointment: [], align: 'left', options: { items } };
  const art = { row: 'row', numberFrame: 'frame', numberFramePicked: 'frame-on', numbers: ['n1', 'n2'], numbersPicked: ['n1-on', 'n2-on'] };

  it('draws a row each with its number, the picked one lit', () => {
    render({ ...OPTIONS, sections: [[line('Select one')]], options: { items, art } });

    const rows = [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__option')];
    const numbers = rows.map((row) => row.querySelector<HTMLElement>('.poe2-tooltip__option-number')!);

    expect(rows.map((row) => row.dataset['picked'])).toEqual(['false', 'true']);
    expect(rows.map((row) => row.querySelectorAll('.poe2-tooltip__line').length)).toEqual([1, 2]);
    expect(numbers.map((number) => number.style.backgroundImage)).toEqual(['url("/art/frame.png")', 'url("/art/frame-on.png")']);
    expect(numbers.map((number) => number.querySelector('img')!.getAttribute('src'))).toEqual(['/art/n1.png', '/art/n2-on.png']);
    expect(numbers.map((number) => number.querySelector('img')!.alt)).toEqual(['1', '2']);
    expect(rows.map((row) => row.querySelector<HTMLElement>('.poe2-tooltip__option-row')!.style.backgroundImage)).toEqual(['url("/art/row.png")', 'url("/art/row.png")']);
    // The art alone is dimmed: a filter over the row would take the popup of a word in it along.
    expect(numbers.map((number) => number.style.filter !== '')).toEqual([true, false]);
    expect(rows.map((row) => row.style.filter)).toEqual(['', '']);
  });

  it('writes the number without the art, or past the numbers it has', () => {
    render(OPTIONS);
    expect(q('.poe2-tooltip__body').textContent).toBe('1One2TwoMore');
    expect(q('.poe2-tooltip__option-row')).toBeNull();

    render({ ...OPTIONS, options: { items, art: { ...art, numbersPicked: [] } } });
    expect([...host.querySelectorAll('.poe2-tooltip__option-number')].map((number) => number.textContent)).toEqual(['', '2']);
  });
});

describe('a line that is no known modifier of the game', () => {
  const text = { text: 'Sees all', colour: 'magic', unrecognised: true as const };
  const mark = '.poe2-tooltip__unrecognised';

  it('has "(?)" after it, which says so in a popup under the pointer and on a tap, over a band too', () => {
    render({ ...GEM, sections: [[[text], [{ text: '', colour: 'magic', band: 'dark' }, text], line('Known')]], sectionStyles: [{ align: 'center' }] });
    const marks = [...host.querySelectorAll<HTMLElement>(mark)];

    expect([...host.querySelectorAll('.poe2-tooltip__line')].map((one) => one.textContent).slice(-3)).toEqual(['Sees all (?)', 'Sees all (?)', 'Known']);
    expect(marks[0]!.querySelector('span')!.style.color).toContain('--poe2-tooltip-unrecognised-colour');
    expect(q('.poe2-tooltip__popup')).toBeNull();
    // A tap gives it the focus.
    act(() => marks[1]!.focus());
    expect(q('.poe2-tooltip__popup').textContent).toBe('Not a known modifier of the game');
    act(() => marks[1]!.blur());
    expect(q('.poe2-tooltip__popup')).toBeNull();
    act(() => marks[0]!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup')).not.toBeNull();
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

describe('the scale of a tooltip', () => {
  const SCALE = 'var(--poe2-tooltip-scale, 1)';

  it('sizes the text, which everything in em follows, and what has a size of its own', () => {
    render({ ...GEM, separator: 'sep' });

    expect(q('.poe2-tooltip').style.fontSize).toBe(`calc(var(--poe2-tooltip-font-size, 1em) * ${SCALE})`);
    expect(q('.poe2-tooltip__header').style.minHeight).toBe(`calc(var(--poe2-tooltip-header-height, 44px) * ${SCALE})`);
    expect(q('.poe2-tooltip__separator').style.height).toBe(sized('separator-height', '0.49em'));
  });

  it("sizes a title set in em once: its box has the text's size before the scale", () => {
    render(GEM);

    expect(q('.poe2-tooltip__title').parentElement!.style.fontSize).toBe('calc(1em / var(--poe2-tooltip-scale, 1))');
  });

  it('leaves the size of a popup to the tooltip in it, which scales itself', () => {
    render(NODE);
    act(() => q('.poe2-tooltip__keyword').focus());

    expect(q('.poe2-tooltip__popup').style.fontSize).toBe('var(--poe2-tooltip-font-size, 1rem)');
    expect(q('.poe2-tooltip__popup .poe2-tooltip').style.fontSize).toBe(`calc(var(--poe2-tooltip-font-size, 1em) * ${SCALE})`);
  });

  it("leaves lines outside a tooltip at the page's size", () => {
    act(() => root.render(<TooltipText lines={[line('Known')]} data={DATA} artUrl={artUrl} />));

    expect((host.firstElementChild as HTMLElement).style.fontSize).toBe('var(--poe2-tooltip-font-size)');
  });
});

describe("the room between a tooltip's lines", () => {
  const separator = (frame: Tooltip['frame']) => {
    render({ ...GEM, frame, separator: 'sep' });

    return q('.poe2-tooltip__separator').style.margin;
  };

  it('is what the art takes on an item, and next to nothing on a gem', () => {
    expect([separator('item'), separator('gem')]).toEqual(['', '-0.17em 0px']);
  });

  it('is a gap or an empty line where the section says so, a gap smaller on a gem', () => {
    const heights = (frame: Tooltip['frame']) => {
      render({ ...GEM, frame, sections: [[line('One')], [line('Two')], [line('Three')]], sectionStyles: [{ align: 'center' }, { align: 'center', before: 'gap' }, { align: 'center', before: 'line' }] });

      return [...host.querySelectorAll<HTMLElement>('.poe2-tooltip__gap')].map(({ style }) => style.height);
    };

    expect([heights('gem'), heights('item')]).toEqual([['0.15em', '1.35em'], ['0.6em', '1.35em']]);
  });

  it("sets a gem's stats a little apart, banded or not, and no other line", () => {
    render(GEM);

    expect([...host.querySelectorAll<HTMLElement>('.poe2-tooltip__section')].slice(0, 2).map((section) => [...section.querySelectorAll<HTMLElement>('.poe2-tooltip__line')].map(({ style }) => style.paddingBlock))).toEqual([[''], ['0.085em', '0.085em', '0.085em']]);
  });

  it("is under the header what the game leaves for each kind", () => {
    const top = (extra: Partial<Tooltip>) => {
      render({ ...GEM, ...extra });

      return q('.poe2-tooltip__body').style.paddingTop;
    };

    expect([top({}), top({ frame: null }), top({ frame: 'item' }), top({ frame: 'normal' }), top({ frame: 'normal', options: { items: [] } })]).toEqual(['0.5em', '0.5em', '0.38em', '1.2em', '0.74em']);
  });
});

describe('the height of a line', () => {
  it("is the game's for each kind of tooltip, a keyword popup's its own", () => {
    const of = (frame: Tooltip['frame']) => {
      render({ ...GEM, frame, banner: undefined } as unknown as Tooltip);

      return q('.poe2-tooltip').style.lineHeight;
    };

    expect((['item', 'gem', 'notable', null] as const).map(of)).toEqual(['var(--poe2-tooltip-line-height, 1.18)', 'var(--poe2-tooltip-line-height, 1.35)', 'var(--poe2-tooltip-line-height, 1.14)', '1.3']);
  });
});

describe('TooltipView pin button', () => {
  it('draws the pin small beside the symbol of a header, on a button as large as ever', () => {
    const item: Tooltip = { ...GEM, frame: 'item', header: header('rare'), sections: [], symbol: 'green-gem' };
    const { banner, subtitle, ...one } = item;
    const drawn = (tooltip: Tooltip) => {
      act(() => root.render(<TooltipView tooltip={tooltip} data={DATA} artUrl={artUrl} pin={{ pinned: false, onToggle: () => {} }} />));

      return [q('.poe2-tooltip__pin').style.width, q('.poe2-tooltip__pin').style.placeItems, q('.poe2-tooltip__pin img').style.width];
    };

    expect([banner, subtitle].every(Boolean)).toBe(true);
    expect(drawn(one)).toEqual(['calc(var(--poe2-tooltip-pin-size, 24px) * var(--poe2-tooltip-scale, 1))', 'start end', 'calc(calc(var(--poe2-tooltip-header-height, 44px) * var(--poe2-tooltip-scale, 1)) * 0.216)']);
    expect(drawn({ ...one, subtitle: subtitle! })[2]).toBe('calc(calc(var(--poe2-tooltip-header-double-height, 64px) * var(--poe2-tooltip-scale, 1)) * 0.216)');
    const { symbol, ...plain } = one;

    expect(symbol).toBe('green-gem');
    expect(drawn(plain).slice(1)).toEqual(['center', '83%']);
  });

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

  it('keeps a click inside the tooltip from reaching what it sits in', () => {
    const outer = vi.fn();

    act(() =>
      root.render(
        <div onClick={outer}>
          <TooltipView tooltip={NODE} data={DATA} artUrl={artUrl} pin={{ pinned: false, onToggle: () => {} }} />
        </div>,
      ),
    );
    act(() => q('.poe2-tooltip__pin').click());

    expect(outer).not.toHaveBeenCalled();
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

describe("TooltipView's links to a gem", () => {
  /** An item's "Grants Skill" line, its skill linking its gem. */
  const plain: Tooltip = { ...GEM };

  delete plain.banner;
  delete plain.background;
  const ITEM: Tooltip = {
    ...plain,
    sections: [[[
      { text: 'Grants Skill: ', colour: 'magic' },
      { text: 'Level 5 Chaos Bolt', colour: 'magic', underline: true, gem: { key: 'SkillGemChaosbolt', level: 5 } },
    ]]],
  };
  const POPUP: GemPopup = { tooltip: { ...GEM, title: [{ text: 'Chaos Bolt', colour: 'magic' }] }, artUrl: (reference) => `/gems/${reference}.png` };

  it("opens the gem's tooltip the app gives on its skill, with the gem's own images", () => {
    const asked: GemLink[] = [];

    render(ITEM, { gemTooltip: (gem) => (asked.push(gem), POPUP) });
    const link = q('.poe2-tooltip__keyword');

    expect(link.textContent).toBe('Level 5 Chaos Bolt');
    expect(asked).toEqual([]);
    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    // Asked while it is open, for the gem the words link.
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((gem) => gem.key === 'SkillGemChaosbolt' && gem.level === 5)).toBe(true);
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Chaos Bolt');
    expect(q('.poe2-tooltip__popup .poe2-tooltip__header').style.backgroundImage).toBe('url("/gems/gem-title.png")');
  });

  it('draws no popup while the app has none to show, and draws it once the app has', () => {
    let ready = false;
    const gemTooltip = () => (ready ? POPUP : null);

    render(ITEM, { gemTooltip });
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup')).toBeNull();
    ready = true;
    render(ITEM, { gemTooltip: () => gemTooltip() });
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Chaos Bolt');
  });

  it("leaves a gem's skill only underlined without the app's gem tooltips", () => {
    render(ITEM);

    expect(q('.poe2-tooltip__keyword')).toBeNull();
    expect(q('.poe2-tooltip__body span[style*="underline"]')?.textContent).toBe('Level 5 Chaos Bolt');
  });

  it("gives a popup's own lines the gem tooltips of the tooltip it opens from", () => {
    // A keyword popup over a tooltip with gem tooltips: a gem its text linked would open in it too.
    const outer: Tooltip = { ...ITEM, sections: [[[{ text: 'Hits', colour: 'magic', keyword: 'Hit' }], ...ITEM.sections[0]!]] };

    render(outer, { gemTooltip: () => POPUP });
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Hit Damage');
    // The gem's skill stays a link beside it.
    expect([...host.querySelectorAll('.poe2-tooltip__keyword')].some((link) => link.textContent === 'Level 5 Chaos Bolt')).toBe(true);
  });
});


describe('TooltipText', () => {
  const text = (extra: Partial<TooltipTextProps> = {}) =>
    act(() => root.render(<TooltipText lines={markupLines('+(10-14) to maximum [Hit|Hits]\n20% increased Damage', 'magic', DATA)} data={DATA} artUrl={artUrl} {...extra} />));

  it("draws the lines in the game's text and colours, with no frame, header or background", () => {
    text();

    const drawn = q('.poe2-tooltip-text');

    expect([...drawn.querySelectorAll('.poe2-tooltip__line')].map((each) => each.textContent)).toEqual(['+(10-14) to maximum Hits', '20% increased Damage']);
    expect(drawn.style.fontFamily).toBe('var(--poe2-tooltip-font, serif)');
    expect(drawn.style.background).toBe('');
    expect(q('.poe2-tooltip')).toBeNull();
    expect(q('.poe2-tooltip__line span[style]')!.style.color).toBe(spanColour('magic', DATA));
  });

  it("opens a linked word's popup on hover, as a tooltip does, and takes a class of the app's", () => {
    text({ className: 'mod-lines' });

    expect(q('.poe2-tooltip-text').className).toBe('poe2-tooltip-text mod-lines');
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Hit Damage');
  });

  it("opens a linked gem's tooltip with the app's gem tooltips", () => {
    act(() =>
      root.render(
        <TooltipText
          lines={[[{ text: 'Level 5 Chaos Bolt', colour: 'magic', gem: { key: 'SkillGemChaosBolt', level: 5 } }]]}
          data={DATA}
          artUrl={artUrl}
          gemTooltip={() => ({ tooltip: { ...NODE, title: [{ text: 'Chaos Bolt', colour: 'magic' }] }, artUrl })}
        />,
      ),
    );
    act(() => q('.poe2-tooltip__keyword').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(q('.poe2-tooltip__popup .poe2-tooltip__title').textContent).toBe('Chaos Bolt');
  });
});

describe("TooltipText with a tooltip's own lines", () => {
  it.each([false, true])('draws the band and the tier of a mod of two lines against both, numbers picked out: %s', (numbers) => {
    const lines: Line[] = [
      [{ text: '', colour: 'magic', band: 'dark-band', edge: 'right', lines: 2 }, { text: 'T2', colour: 'default', edge: 'right', lines: 2 }, { text: '+56 to Armour', colour: 'magic' }],
      [{ text: '+44 to Evasion Rating', colour: 'magic' }],
    ];

    act(() => root.render(<TooltipText lines={lines} data={DATA} artUrl={artUrl} numbers={numbers} />));

    const block = q('.poe2-tooltip-text > .poe2-tooltip__block');

    expect([...block.children].map((child) => child.className)).toEqual(['poe2-tooltip__band', 'poe2-tooltip__edge poe2-tooltip__edge--right', 'poe2-tooltip__line', 'poe2-tooltip__line']);
    expect([...block.children].map((child) => child.textContent)).toEqual(['', 'T2', '+56 to Armour', '+44 to Evasion Rating']);
  });
});

describe('TooltipText with numbers', () => {
  const draw = (numbers?: boolean) =>
    act(() => root.render(<TooltipText lines={markupLines('+(10-14) to maximum [Hit|Hits]', 'magic', DATA)} data={DATA} artUrl={artUrl} {...(numbers !== undefined && { numbers })} />));
  const spans = () => [...host.querySelectorAll('.poe2-tooltip__line > span')].map((span) => [span.textContent, (span as HTMLElement).style.color]);

  it('leaves the line as the game writes it without the option', () => {
    draw();

    expect(q('.poe2-tooltip__line').textContent).toBe('+(10-14) to maximum Hits');
  });

  it("picks out the numbers, each coloured through its CSS variable over its line's colour", () => {
    draw(true);

    const magic = spanColour('magic', DATA);

    expect(q('.poe2-tooltip__line').textContent).toBe('+(10—14) to maximum Hits');
    expect(spans().slice(0, 4)).toEqual([
      ['+', magic],
      ['(10', `var(--poe2-tooltip-number-colour, ${magic})`],
      ['—', `var(--poe2-tooltip-number-dash-colour, ${magic})`],
      ['14)', `var(--poe2-tooltip-number-colour, ${magic})`],
    ]);
    // A linked word stays a link.
    expect(q('.poe2-tooltip__keyword').textContent).toBe('Hits');
  });
});
