/** The view of a scene of three skills: what it draws, picks, scrolls and shows a tooltip of. */

import type { PanelPiece, SceneRow, SceneText, SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DRAG_SLOP, SkillPanelView } from '../src/index.js';
import type { SkillPanelTarget, SkillPanelTooltips, SkillPanelViewProps } from '../src/index.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const piece = (image: string, x = 0, y = 0, width = 10, height = 10): PanelPiece => ({ image, x, y, width, height });
const text = (value: string, align: SceneText['align'] = 'left'): SceneText => ({ text: value, at: { x: 5, y: 6 }, align });
const button = (name: string) => ({ normal: name, hover: `${name}Hover`, pressed: `${name}Pressed` });

const row = (index: number, more: Partial<SceneRow> = {}): SceneRow => ({
  index,
  skill: { gem: `Gem${index}`, level: 7, supports: [] },
  collapsed: false,
  ...piece('', 17, 25 + index * 220, 840, 190),
  bands: [piece('Row')],
  toggle: { ...piece('', 6, 10), art: button('Collapse') },
  icon: { ...piece('', 91, 32 + index * 220, 64, 64), pieces: [piece('Icon')] },
  name: text(`Skill ${index}`),
  level: { label: text('Level:'), value: text('7', 'middle') },
  stat: { ...piece('Stat'), text: null, arrow: piece('Arrow'), weaponSet: null, minions: null },
  effect: null,
  socket: { ...piece('', 73, 110 + index * 220, 98, 98), pieces: [piece('Ring')] },
  supports: [],
  commands: [],
  ...more,
});

const SCENE: SkillPanelScene = {
  width: 970,
  height: 1266,
  background: piece('Background', -13, 24, 997, 1242),
  frame: piece('Frame'),
  titleBar: piece('Title'),
  close: { ...piece('', 903, 72, 41, 41), art: button('Close') },
  title: { x: 485, y: 96 },
  capacity: {
    lines: [{ x: 485, y: 157 }, { x: 485, y: 188 }],
    counts: { str: { used: 4, limit: 4, over: false }, dex: { used: 0, limit: 9, over: false }, int: { used: 9, limit: 8, over: true }, kalguuran: { used: 0, limit: 2, over: false } },
  },
  viewport: { x: 50, y: 233, width: 885, height: 1000 },
  contentHeight: 2000,
  rows: [
    row(0, {
      supports: [
        { ...piece('', 224, 123, 72, 72), index: 0, support: 'Tempo', pieces: [piece('SupportRing'), { ...piece('TempoItem', 220, 119, 80, 80), hole: { x: 236, y: 135, width: 48, height: 48 } }], problem: null },
        { ...piece('', 342, 123, 72, 72), index: 1, support: null, pieces: [piece('SupportRing')], problem: null },
        { ...piece('', 460, 123, 72, 72), index: 2, support: 'Wrong', pieces: [], problem: 'category' },
      ],
      stat: { ...piece('Stat'), text: text('DPS: 237', 'middle'), arrow: piece('Arrow'), weaponSet: piece('SetI'), minions: null },
      effect: { pieces: [piece('Effect')] },
    }),
    row(1, {
      stat: { ...piece('Stat'), text: text('6', 'middle'), arrow: piece('Arrow'), weaponSet: null, minions: { minus: piece('Minus'), plus: piece('Plus') } },
      commands: [
        { ...piece('', 17, 325, 840, 68), icon: piece('GasIcon'), frame: piece('CommandFrame', 91, 330, 63, 63), crown: piece('Crown'), name: text('Command: Gas Arrow'), stat: { ...piece('', 595, 340, 180, 37), text: text('-', 'middle') } },
        { ...piece('', 17, 393, 840, 68), icon: null, frame: piece('CommandFrame'), crown: piece('Crown'), name: text('Command: Halt'), stat: { ...piece('', 595, 408, 180, 37), text: null } },
      ],
    }),
    row(2, { collapsed: true, name: null, level: null, toggle: { ...piece(''), art: button('Expand') } }),
  ],
  scrollbar: { x: 946, y: 339, width: 18, height: 900, track: 'Track', thumb: 'Thumb' },
};

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });
const term = (text: string) => ({ term: text, definition: 'A part of the window.' });
const DATA: TooltipData = {
  colours: { title: '#e7b478' },
  keywords: { skill: term('skill'), command: term('command'), support: term('support') },
  art: {
    passive: { headers: { normal: header('normal'), notable: header('notable'), keystone: header('keystone'), jewel: header('jewel') } },
    gem: { title: 'gem-title', titleLineage: 'gem-title-lineage', background: 'gem-bg', statLine: 'gem-band', separator: 'gem-sep', iconFrame: 'gem-frame', tabActive: header('tab-on'), tabInactive: header('tab-off'), tabDivider: 'tab-line' },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {},
  strings: {},
  images: {},
  frames: {},
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const draw = (props: Partial<SkillPanelViewProps> = {}) => act(() => root.render(<SkillPanelView scene={SCENE} artUrl={(reference) => `/art/${reference}`} {...props} />));
const byLabel = (label: string) => host.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const event = (element: Element, type: string) => act(() => void element.dispatchEvent(new MouseEvent(type, { bubbles: true })));
const images = (selector: string) => [...host.querySelectorAll<HTMLImageElement>(`${selector} img`)].map((img) => img.getAttribute('src')!.replace('/art/', ''));
const tip = () => host.querySelector<HTMLElement>('.poe2-skillpanel-tooltip');

describe('SkillPanelView', () => {
  it('draws the window scaled to its width, the rows under the frame', () => {
    draw({ width: 485, className: 'mine' });

    const view = host.querySelector<HTMLElement>('.poe2-skillpanel')!;

    expect([view.style.width, view.style.height, view.classList.contains('mine')]).toEqual(['485px', '633px', true]);
    const all = images('.poe2-skillpanel');
    expect(all[0]).toBe('Background');
    expect(all.indexOf('Frame')).toBeGreaterThan(all.lastIndexOf('Row'));
    expect(all.at(-1)).toBe('Title');
    // The art larger than its socket, seen through its hole: 24 px round its own middle.
    expect(host.querySelector<HTMLElement>('img[src="/art/TempoItem"]')!.style.clipPath).toBe('circle(24px at 40px 40px)');
  });

  it("writes each skill's name, level and stat, and the capacity with too many in red", () => {
    draw();

    const words = (part: string) => [...host.querySelectorAll(`.poe2-skillpanel-${part}`)].map((element) => element.textContent);

    expect(words('name')).toEqual(['Skill 0', 'Skill 1', 'Command: Gas Arrow', 'Command: Halt']);
    expect(words('level')).toEqual(['Level:', '7', 'Level:', '7']);
    expect(words('stat')).toEqual(['DPS: 237', '6', '-']);
    expect(words('title')).toEqual(['Skills']);
    expect(words('capacity')).toEqual(['Support Gem Capacity:', 'Str (4/4), Dex (0/9), Int (9/8)']);
    expect([...host.querySelectorAll<HTMLElement>('.poe2-skillpanel-capacity span')].filter((span) => span.style.color.includes('over')).map((span) => span.textContent)).toEqual(['(9/8)']);
  });

  it('counts the Kalguuran supports once there is one, and nothing without a character', () => {
    const { counts, lines } = SCENE.capacity;

    draw({ scene: { ...SCENE, capacity: { lines, counts: { ...counts!, kalguuran: { used: 1, limit: 2, over: false } } } } });
    expect(host.querySelectorAll('.poe2-skillpanel-capacity')[1]!.textContent).toContain('Kal (1/2)');
    draw({ scene: { ...SCENE, capacity: { lines, counts: null } } });
    expect(host.querySelector('.poe2-skillpanel-capacity')).toBeNull();
  });

  it('expands and collapses a row, its button drawn by its state', () => {
    const onToggle = vi.fn();

    draw({ onToggle });
    const toggle = byLabel('Collapse Skill 0');
    const shown = () => toggle.querySelector('img')!.getAttribute('src');
    const seen = [shown()];

    for (const type of ['pointerover', 'pointerdown', 'pointerup', 'pointerout']) {
      event(toggle, type);
      seen.push(shown());
    }

    expect(seen).toEqual(['/art/Collapse', '/art/CollapseHover', '/art/CollapsePressed', '/art/CollapseHover', '/art/Collapse']);
    act(() => toggle.click());
    // A collapsed row shows no name: its gem's key.
    act(() => byLabel('Expand Gem2').click());
    expect(onToggle.mock.calls).toEqual([[0], [2]]);
  });

  it('picks a skill by its icon or its socket, a command, a support and an empty socket', () => {
    const onSelect = vi.fn<(target: SkillPanelTarget) => void>();

    draw({ onSelect });
    act(() => byLabel('Skill 0').click());
    act(() => byLabel('Skill 0, socketed').click());
    act(() => byLabel('Command: Gas Arrow').click());
    act(() => byLabel('Tempo').click());
    act(() => byLabel('Empty support socket 2 of Skill 0').click());
    expect(onSelect.mock.calls.map(([target]) => [target.kind, target.row.index, target.kind === 'support' ? target.socket.support : null])).toEqual([
      ['skill', 0, null],
      ['skill', 0, null],
      ['command', 1, null],
      ['support', 0, 'Tempo'],
      ['support', 0, null],
    ]);
  });

  it('has no button on an empty socket without a handler, and a click does nothing', () => {
    draw();
    expect(byLabel('Empty support socket 2 of Skill 0')).toBeNull();
    act(() => byLabel('Skill 0').click());
    act(() => byLabel('Collapse Skill 0').click());
    expect(byLabel('One Skill 1 more').hasAttribute('disabled')).toBe(true);
    expect(byLabel('Close')).toBeNull();
  });

  it('adds and takes a minion, and closes', () => {
    const onMinions = vi.fn();
    const onClose = vi.fn();

    draw({ onMinions, onClose });
    act(() => byLabel('One Skill 1 more').click());
    act(() => byLabel('One Skill 1 less').click());
    act(() => byLabel('Close').click());
    expect(onMinions.mock.calls).toEqual([[1, 1], [1, -1]]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('marks a support that should not be there, and outlines what the app picks', () => {
    draw({ highlighted: { row: 0 } });
    expect(host.querySelector('[data-problem="category"] button')!.getAttribute('style')).toContain('--poe2-skillpanel-problem');

    const outline = () => host.querySelector<HTMLElement>('.poe2-skillpanel-highlight');

    expect(outline()!.style.width).toBe('840px');
    draw({ highlighted: { row: 0, socket: 1 } });
    expect([outline()!.style.width, outline()!.style.borderRadius]).toEqual(['72px', '50%']);
    draw({ highlighted: { row: 0, socket: 9 } });
    expect(outline()).toBeNull();
  });

  describe('dragging a support', () => {
    /** A pointer event at a place of the window, in its reference pixels: drawn at its own size at the page's corner. */
    const pointer = (target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}) =>
      act(() => void target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, buttons: type === 'pointerup' ? 0 : 1, ...init })));
    // Tempo's socket, the empty one beside it and the wrong one, their middles on the window.
    const [TEMPO, EMPTY, WRONG] = [[310, 392], [428, 392], [546, 392]] as const;
    const drops = () => host.querySelectorAll('.poe2-skillpanel-drop');
    const carried = () => host.querySelector<HTMLElement>('.poe2-skillpanel-dragged');
    const take = () => pointer(byLabel('Tempo'), 'pointerdown', ...TEMPO);

    it('carries it to another socket, the ones it may go in marked, and picks nothing', () => {
      const onMove = vi.fn();
      const onSelect = vi.fn();

      draw({ onMove, onSelect, canMove: (_, to) => to.index === 1 });
      take();
      // Within the slop it is still a click.
      pointer(window, 'pointermove', TEMPO[0] + DRAG_SLOP, TEMPO[1]);
      expect(carried()).toBeNull();
      pointer(window, 'pointermove', ...EMPTY);
      expect([carried()!.style.left, carried()!.style.top]).toEqual(['168px', '233px']);
      expect([drops().length, drops()[0]!.getAttribute('data-over')]).toEqual([1, 'true']);
      // Its own socket is empty meanwhile.
      expect(byLabel('Tempo').parentElement!.querySelectorAll('img')).toHaveLength(1);
      pointer(window, 'pointerup', ...EMPTY);
      act(() => byLabel('Tempo').click());
      expect(onMove.mock.calls).toEqual([[{ skill: 0, index: 0 }, { skill: 0, index: 1 }]]);
      expect(onSelect).not.toHaveBeenCalled();
      expect([carried(), drops().length]).toEqual([null, 0]);
      act(() => void vi.runAllTimers());
      act(() => byLabel('Tempo').click());
      expect(onSelect).toHaveBeenCalledOnce();
    });

    it('lets it go on no socket it may not go in, on none and under the frame', () => {
      const onMove = vi.fn();

      draw({ onMove, canMove: (_, to) => to.index === 1 });

      // The wrong support's socket, its own, no socket, above the viewport.
      for (const [x, y] of [WRONG, [TEMPO[0] + 10, TEMPO[1]], [900, 392], [428, 100]] as const) {
        take();
        pointer(window, 'pointermove', x, y);
        pointer(window, 'pointerup', x, y);
      }

      expect(onMove).not.toHaveBeenCalled();
    });

    it('takes every socket where the app does not say, those scrolled into view too', () => {
      const onMove = vi.fn();

      draw({ onMove });
      const rows = host.querySelector<HTMLElement>('.poe2-skillpanel-rows')!;

      take();
      rows.scrollTop = 50;
      act(() => void rows.dispatchEvent(new Event('scroll', { bubbles: true })));
      pointer(window, 'pointermove', WRONG[0], WRONG[1] - 50);
      expect(drops()).toHaveLength(2);
      pointer(window, 'pointerup', WRONG[0], WRONG[1] - 50);
      expect(onMove).toHaveBeenCalledWith({ skill: 0, index: 0 }, { skill: 0, index: 2 });
    });

    it('gives up on Escape or a pointer taken away, and shows no tooltip meanwhile', () => {
      const onMove = vi.fn();
      const onSelect = vi.fn();
      const tooltips: SkillPanelTooltips = { data: DATA, artUrl: (reference) => reference, tooltip: (target) => buildTooltip({ kind: 'keyword', id: target.kind }, DATA) };

      draw({ onMove, onSelect, tooltips });

      for (const giveUp of [() => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))), () => pointer(window, 'pointercancel', 0, 0)]) {
        event(byLabel('Tempo'), 'pointerover');
        expect(tip()).not.toBeNull();
        take();
        pointer(window, 'pointermove', ...EMPTY);
        act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })));
        expect([carried() === null, tip()]).toEqual([false, null]);
        giveUp();
        expect(carried()).toBeNull();
        // Still held: it does not come back.
        pointer(window, 'pointermove', ...EMPTY);
        expect(carried()).toBeNull();
        pointer(window, 'pointerup', ...EMPTY);
        // The release's own click picks nothing, the next one does.
        act(() => byLabel('Skill 0').click());
        expect(onSelect).not.toHaveBeenCalled();
        act(() => void vi.runAllTimers());
        act(() => byLabel('Skill 0').click());
        expect(onSelect).toHaveBeenCalledOnce();
        onSelect.mockClear();
      }

      expect(onMove).not.toHaveBeenCalled();
    });

    it('follows the pointer that took it, no other', () => {
      const onMove = vi.fn();
      const other = { pointerId: 2 };

      draw({ onMove });
      take();
      pointer(window, 'pointermove', ...WRONG);
      pointer(window, 'pointermove', ...EMPTY, other);
      pointer(window, 'pointerup', ...EMPTY, other);
      pointer(window, 'pointercancel', ...EMPTY, other);
      expect(carried()).not.toBeNull();
      expect(onMove).not.toHaveBeenCalled();
      pointer(window, 'pointerup', ...WRONG);
      expect(onMove).toHaveBeenCalledWith({ skill: 0, index: 0 }, { skill: 0, index: 2 });
    });

    it('ends when the button turns out to be let go, its release never seen', () => {
      const onMove = vi.fn();

      draw({ onMove });
      take();
      pointer(window, 'pointermove', ...EMPTY);
      pointer(window, 'pointermove', ...EMPTY, { buttons: 0 });
      expect(carried()).toBeNull();
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).not.toHaveBeenCalled();
    });

    it("picks again after the app's own handler threw", () => {
      const onSelect = vi.fn();
      const thrown = vi.fn((event: ErrorEvent) => event.preventDefault());

      window.addEventListener('error', thrown);
      draw({
        onSelect,
        onMove: () => {
          throw new Error('unsupported');
        },
      });
      take();
      pointer(window, 'pointermove', ...EMPTY);
      pointer(window, 'pointerup', ...EMPTY);
      window.removeEventListener('error', thrown);
      expect(thrown).toHaveBeenCalledOnce();
      act(() => void vi.runAllTimers());
      act(() => byLabel('Skill 0').click());
      expect(onSelect).toHaveBeenCalledOnce();
    });

    it('starts by the main button only, and with a handler; one begun anew or left drops the last', () => {
      const onMove = vi.fn();

      draw();
      take();
      pointer(window, 'pointermove', ...EMPTY);
      expect(carried()).toBeNull();
      draw({ onMove });
      // Another button, and a Mac's Ctrl and click, whose menu may keep the release.
      pointer(byLabel('Tempo'), 'pointerdown', ...TEMPO, { button: 2 });
      pointer(byLabel('Tempo'), 'pointerdown', ...TEMPO, { ctrlKey: true });
      pointer(window, 'pointermove', ...EMPTY);
      expect(carried()).toBeNull();
      take();
      take();
      pointer(window, 'pointermove', ...EMPTY);
      // The support gone from the scene while it is dragged: nothing to carry.
      draw({ onMove, scene: { ...SCENE, rows: [] } });
      expect(carried()).toBeNull();
      act(() => root.render(null));
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).not.toHaveBeenCalled();
    });
  });

  it('scrolls the rows, the thumb with them, and has no scrollbar where they all fit', () => {
    draw();
    const rows = host.querySelector<HTMLElement>('.poe2-skillpanel-rows')!;
    const thumb = () => host.querySelector<HTMLElement>('.poe2-skillpanel-scrollbar > div')!;

    expect([thumb().style.top, thumb().style.height]).toEqual(['0%', '50%']);
    rows.scrollTop = 500;
    act(() => void rows.dispatchEvent(new Event('scroll', { bubbles: true })));
    expect(thumb().style.top).toBe('25%');
    draw({ scene: { ...SCENE, contentHeight: 900 } });
    expect(host.querySelector('.poe2-skillpanel-scrollbar')).toBeNull();
  });

  it('shows the tooltip of a skill, a command and a support beside it, where the scroll has it', () => {
    const tooltip = vi.fn<SkillPanelTooltips['tooltip']>((target) => buildTooltip({ kind: 'keyword', id: target.kind }, DATA));

    draw({ width: 485, tooltipScale: 0.5, tooltips: { data: DATA, artUrl: (reference) => reference, tooltip } });
    event(byLabel('Skill 0'), 'pointerover');
    expect(tip()!.textContent).toContain('skill');
    // Half the size: right of the icon at 50 + 91, 64 wide, and the gap.
    expect([tip()!.style.left, tip()!.style.top, tip()!.style.transform]).toEqual(['106.5px', '132.5px', 'scale(0.5)']);
    event(byLabel('Command: Gas Arrow'), 'pointerover');
    expect(tip()!.textContent).toContain('command');
    event(byLabel('Tempo'), 'pointerover');
    expect(tip()!.textContent).toContain('support');

    const rows = host.querySelector<HTMLElement>('.poe2-skillpanel-rows')!;

    rows.scrollTop = 100;
    act(() => void rows.dispatchEvent(new Event('scroll', { bubbles: true })));
    // (233 + 123 - 100) / 2.
    expect(tip()!.style.top).toBe('128px');
  });

  it('shows none for an empty socket, nor for what the scene no longer has', () => {
    const tooltips: SkillPanelTooltips = { data: DATA, artUrl: (reference) => reference, tooltip: (target) => buildTooltip({ kind: 'keyword', id: target.kind }, DATA) };

    draw({ tooltips, onSelect: () => {} });
    event(byLabel('Empty support socket 2 of Skill 0'), 'pointerover');
    expect(tip()).toBeNull();

    for (const [label, rows] of [['Tempo', [row(0)]], ['Command: Gas Arrow', [row(0), row(1)]], ['Skill 1', [row(0)]]] as const) {
      draw({ tooltips });
      event(byLabel(label), 'pointerover');
      expect(tip()).not.toBeNull();
      draw({ tooltips, scene: { ...SCENE, rows: [...rows] } });
      expect(tip()).toBeNull();
    }
  });
});
