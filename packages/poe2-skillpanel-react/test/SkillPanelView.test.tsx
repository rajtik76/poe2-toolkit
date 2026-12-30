/** The view of a scene of three skills: what it draws, picks, scrolls and shows a tooltip of. */

import type { PanelPiece, SceneRow, SceneText, SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DRAG_SLOP, RELEASE_WAIT, SkillPanelView } from '../src/index.js';
import type { SkillPanelTarget, SkillPanelTooltips, SkillPanelViewProps } from '../src/index.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const piece = (image: string, x = 0, y = 0, width = 10, height = 10): PanelPiece => ({ image, x, y, width, height });
const text = (value: string, align: SceneText['align'] = 'left'): SceneText => ({ text: value, at: { x: 5, y: 6 }, align });
const button = (name: string) => ({ normal: name, hover: `${name}Hover`, pressed: `${name}Pressed` });

const row = (index: number, more: Partial<SceneRow> = {}): SceneRow => ({
  index,
  skill: { gem: `Gem${index}`, level: 7, supports: [] },
  meta: false,
  label: `Skill ${index}`,
  collapsed: false,
  ...piece('', 17, 25 + index * 220, 840, 190),
  bands: [piece('Row')],
  toggle: { ...piece('', 6, 10), art: button('Collapse') },
  icon: { ...piece('', 91, 32 + index * 220, 64, 64), pieces: [piece('Icon')] },
  name: text(`Skill ${index}`),
  level: { label: text('Level:'), value: text('7', 'middle'), changed: false },
  stat: { ...piece('Stat'), text: null, arrow: piece('Arrow'), weaponSet: null, minions: null },
  effect: null,
  socket: { ...piece('', 73, 110 + index * 220, 98, 98), pieces: [piece('Ring')] },
  carried: [piece(`Gem${index}Item`, -39, -39, 78, 78)],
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
        { ...piece('', 224, 123, 72, 72), index: 0, support: 'Tempo', skill: false, label: 'Arcane Tempo', pieces: [piece('SupportRing'), { ...piece('TempoItem', 220, 119, 80, 80), hole: { x: 236, y: 135, width: 48, height: 48 } }], carried: [piece('TempoCarried', -39, -39, 78, 78)], problem: null },
        { ...piece('', 342, 123, 72, 72), index: 1, support: null, skill: false, label: null, pieces: [piece('SupportRing')], carried: [], problem: null },
        { ...piece('', 460, 123, 72, 72), index: 2, support: 'Wrong', skill: false, label: 'Wrong', pieces: [], carried: [], problem: 'category' },
      ],
      stat: { ...piece('Stat'), text: text('text', 'middle'), arrow: piece('Arrow'), weaponSet: piece('SetI'), minions: null },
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

  it("breaks a name longer than the scene's width into two lines, a command's too, and leaves one without a width in one", () => {
    const long = (words: string) => ({ ...text(words), width: 270 });
    const [, second] = SCENE.rows;
    const rows = [row(0, { name: long('Whispers of the Damned') }), row(1, { commands: [{ ...second!.commands[0]!, name: long("Command: Ruzhan's Trap") }] })];

    draw({ scene: { ...SCENE, rows } });
    expect([...host.querySelectorAll<HTMLElement>('.poe2-skillpanel-name')].map(({ textContent, style }) => [textContent, style.width, style.whiteSpace])).toEqual([
      ['Whispers of the Damned', '270px', 'normal'],
      ['Skill 1', '', 'nowrap'],
      ["Command: Ruzhan's Trap", '270px', 'normal'],
    ]);
  });

  it("draws a level something changes in its own colour, as the game does in blue", () => {
    draw({ scene: { ...SCENE, rows: [row(0), row(1, { level: { label: text('Level:'), value: text('12', 'middle'), changed: true } })] } });

    const values = [...host.querySelectorAll<HTMLElement>('.poe2-skillpanel-level')].filter((element) => element.textContent !== 'Level:');

    expect(values.map((element) => [element.textContent, element.outerHTML.includes('--poe2-skillpanel-level-changed')])).toEqual([['7', false], ['12', true]]);
  });

  it("writes each skill's name, level and stat, and the capacity with too many in red", () => {
    draw();

    const words = (part: string) => [...host.querySelectorAll(`.poe2-skillpanel-${part}`)].map((element) => element.textContent);

    expect(words('name')).toEqual(['Skill 0', 'Skill 1', 'Command: Gas Arrow', 'Command: Halt']);
    expect(words('level')).toEqual(['Level:', '7', 'Level:', '7']);
    expect(words('stat')).toEqual(['text', '6', '-']);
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
    act(() => byLabel('Expand Skill 2').click());
    expect(onToggle.mock.calls).toEqual([[0], [2]]);
  });

  it('picks a skill by its icon or its socket, a command, a support and an empty socket', () => {
    const onSelect = vi.fn<(target: SkillPanelTarget, element: HTMLElement) => void>();

    draw({ onSelect });
    act(() => byLabel('Skill 0').click());
    act(() => byLabel('Skill 0, socketed').click());
    act(() => byLabel('Command: Gas Arrow').click());
    act(() => byLabel('Arcane Tempo').click());
    act(() => byLabel('Empty support socket 2 of Skill 0').click());
    expect(onSelect.mock.calls.map(([target]) => [target.kind, target.row.index, target.kind === 'support' ? target.socket.support : null])).toEqual([
      ['skill', 0, null],
      ['skill', 0, null],
      ['command', 1, null],
      ['support', 0, 'Tempo'],
      ['support', 0, null],
    ]);
    expect(onSelect.mock.calls[3]![1]).toBe(byLabel('Arcane Tempo'));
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
    const take = () => pointer(byLabel('Arcane Tempo'), 'pointerdown', ...TEMPO);

    it('carries it to another socket, the ones it may go in marked, and picks nothing', () => {
      const onMove = vi.fn();
      const onSelect = vi.fn();

      draw({ onMoveSupport: onMove, onSelect, supportMoveProblem: (_, to) => (to.index === 1 ? null : 'category') });
      take();
      // Within the slop it is still a click.
      pointer(window, 'pointermove', TEMPO[0] + DRAG_SLOP, TEMPO[1]);
      expect(carried()).toBeNull();
      pointer(window, 'pointermove', ...EMPTY);
      expect([carried()!.style.left, carried()!.style.top]).toEqual(['428px', '392px']);
      expect(images('.poe2-skillpanel-dragged')).toEqual(['TempoCarried']);
      expect([drops().length, drops()[0]!.getAttribute('data-over')]).toEqual([1, 'true']);
      // Its own socket is empty meanwhile.
      expect(byLabel('Arcane Tempo').parentElement!.querySelectorAll('img')).toHaveLength(1);
      pointer(window, 'pointerup', ...EMPTY);
      act(() => byLabel('Arcane Tempo').click());
      expect(onMove.mock.calls).toEqual([[{ skill: 0, index: 0 }, { skill: 0, index: 1 }]]);
      expect(onSelect).not.toHaveBeenCalled();
      expect([carried(), drops().length]).toEqual([null, 0]);
      act(() => void vi.runAllTimers());
      act(() => byLabel('Arcane Tempo').click());
      expect(onSelect).toHaveBeenCalledOnce();
    });

    it('lets it go on no socket it may not go in, on none and under the frame', () => {
      const onMove = vi.fn();

      draw({ onMoveSupport: onMove, supportMoveProblem: (_, to) => (to.index === 1 ? null : 'category') });

      // The wrong support's socket, its own, no socket, above the viewport.
      for (const [x, y] of [WRONG, [TEMPO[0] + 10, TEMPO[1]], [900, 392], [428, 100]] as const) {
        take();
        pointer(window, 'pointermove', x, y);
        // Over a socket that does not take it, why not.
        expect(host.querySelector('.poe2-skillpanel-refused')?.textContent).toBe(x === WRONG[0] ? 'Warning:- You already have 1 support of this category socketed in this skill.' : undefined);
        // Only the one that takes it is marked.
        expect(drops()).toHaveLength(1);
        pointer(window, 'pointerup', x, y);
      }

      expect(onMove).not.toHaveBeenCalled();
    });

    it('takes every socket where the app does not say, those scrolled into view too', () => {
      const onMove = vi.fn();

      draw({ onMoveSupport: onMove });
      const rows = host.querySelector<HTMLElement>('.poe2-skillpanel-rows')!;

      take();
      rows.scrollTop = 50;
      act(() => void rows.dispatchEvent(new Event('scroll', { bubbles: true })));
      pointer(window, 'pointermove', WRONG[0], WRONG[1] - 50);
      expect(drops()).toHaveLength(2);
      pointer(window, 'pointerup', WRONG[0], WRONG[1] - 50);
      expect(onMove).toHaveBeenCalledWith({ skill: 0, index: 0 }, { skill: 0, index: 2 });
    });

    it('looks again at what is under a pointer that stays while the rows or the page scroll', () => {
      const onMove = vi.fn();
      let top = 0;
      const over = () => [...drops()].findIndex((mark) => mark.hasAttribute('data-over'));

      draw({ onMoveSupport: onMove });
      const rows = host.querySelector<HTMLElement>('.poe2-skillpanel-rows')!;

      host.querySelector('.poe2-skillpanel')!.getBoundingClientRect = () => new DOMRect(0, top, 970, 1266);
      take();
      // Not dragged yet: nothing to look at.
      act(() => void window.dispatchEvent(new Event('scroll')));
      expect(carried()).toBeNull();
      pointer(window, 'pointermove', ...EMPTY);
      expect(over()).toBe(0);
      rows.scrollTop = 100;
      act(() => void rows.dispatchEvent(new Event('scroll', { bubbles: true })));
      expect(over()).toBe(-1);
      // The page moves the window down by as much: the socket is under it again.
      top = 100;
      act(() => void window.dispatchEvent(new Event('scroll')));
      expect([over(), carried()!.style.top]).toEqual([0, '292px']);
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).toHaveBeenCalledWith({ skill: 0, index: 0 }, { skill: 0, index: 1 });
    });

    it('gives up on Escape or a pointer taken away, and shows no tooltip meanwhile', () => {
      const onMove = vi.fn();
      const onSelect = vi.fn();
      const tooltips: SkillPanelTooltips = { data: DATA, artUrl: (reference) => reference, tooltip: (target) => buildTooltip({ kind: 'keyword', id: target.kind }, DATA) };

      draw({ onMoveSupport: onMove, onSelect, tooltips });

      for (const giveUp of [() => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))), () => pointer(window, 'pointercancel', 0, 0)]) {
        event(byLabel('Arcane Tempo'), 'pointerover');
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

      draw({ onMoveSupport: onMove });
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

      draw({ onMoveSupport: onMove });
      take();
      pointer(window, 'pointermove', ...EMPTY);
      pointer(window, 'pointermove', ...EMPTY, { buttons: 0 });
      pointer(window, 'pointermove', ...WRONG, { buttons: 0 });
      act(() => void vi.advanceTimersByTime(RELEASE_WAIT));
      expect(carried()).toBeNull();
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).not.toHaveBeenCalled();
    });

    it('is not let go by the release of another press, its own never seen', () => {
      const onMove = vi.fn();

      draw({ onMoveSupport: onMove });
      take();
      pointer(window, 'pointermove', ...EMPTY);
      pointer(window, 'pointermove', ...EMPTY, { buttons: 0 });
      // Another finger does not end it.
      pointer(document.body, 'pointerdown', ...EMPTY, { pointerId: 2 });
      expect(carried()).not.toBeNull();
      pointer(document.body, 'pointerdown', ...EMPTY);
      expect(carried()).toBeNull();
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).not.toHaveBeenCalled();
    });

    it('is let go by a release right after a move with the button up, as Chrome may give them', () => {
      const onMove = vi.fn();

      draw({ onMoveSupport: onMove });
      take();
      pointer(window, 'pointermove', ...EMPTY);
      pointer(window, 'pointermove', ...EMPTY, { buttons: 0 });
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove.mock.calls).toEqual([[{ skill: 0, index: 0 }, { skill: 0, index: 1 }]]);
      // The next drag is not ended by the wait of the last.
      take();
      pointer(window, 'pointermove', ...EMPTY);
      act(() => void vi.advanceTimersByTime(RELEASE_WAIT));
      expect(carried()).not.toBeNull();
    });

    it("picks again after the app's own handler threw", () => {
      const onSelect = vi.fn();
      const thrown = vi.fn((event: ErrorEvent) => event.preventDefault());

      window.addEventListener('error', thrown);
      draw({
        onSelect,
        onMoveSupport: () => {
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
      draw({ onMoveSupport: onMove });
      // Another button, and a Mac's Ctrl and click, whose menu may keep the release.
      pointer(byLabel('Arcane Tempo'), 'pointerdown', ...TEMPO, { button: 2 });
      pointer(byLabel('Arcane Tempo'), 'pointerdown', ...TEMPO, { ctrlKey: true });
      pointer(window, 'pointermove', ...EMPTY);
      expect(carried()).toBeNull();
      take();
      take();
      pointer(window, 'pointermove', ...EMPTY);
      // The support gone from the scene while it is dragged: nothing to carry.
      draw({ onMoveSupport: onMove, scene: { ...SCENE, rows: [] } });
      expect(carried()).toBeNull();
      act(() => root.render(null));
      pointer(window, 'pointerup', ...EMPTY);
      expect(onMove).not.toHaveBeenCalled();
    });
  });

  describe('dragging a skill', () => {
    const pointer = (target: EventTarget, type: string, x: number, y: number) =>
      act(() => void target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, buttons: type === 'pointerup' ? 0 : 1 })));
    const empty = row(2, { skill: null, label: null, name: null, level: null, stat: null, carried: [] });
    const scene = { ...SCENE, rows: [SCENE.rows[0]!, row(1, { carried: [] }), empty] };
    const refused = () => host.querySelector('.poe2-skillpanel-refused')?.textContent;

    it('carries it with its supports to another slot, let go anywhere on its row', () => {
      const onMoveSkill = vi.fn();

      draw({ scene, onMoveSkill, skillMoveProblem: (_, to) => (to === 1 ? 'granted' : null) });
      pointer(byLabel('Skill 0, socketed'), 'pointerdown', 172, 392);
      // On the row of a skill that does not move: why not, and it is not let go there.
      pointer(window, 'pointermove', 600, 500);
      expect(refused()).toBe('Warning:- A granted Skill cannot be moved');
      expect(images('.poe2-skillpanel-dragged')).toEqual(['Gem0Item']);
      // Its slot is empty meanwhile, its supports' sockets too, and only slots are marked.
      expect([...host.querySelectorAll('[data-row="0"] img')].map((img) => img.getAttribute('src')).filter((src) => src?.includes('TempoItem'))).toEqual([]);
      pointer(window, 'pointermove', 600, 750);
      expect(refused()).toBeUndefined();
      expect([...host.querySelectorAll('.poe2-skillpanel-drop')].map((mark) => mark.getAttribute('data-over'))).toEqual(['true']);
      pointer(window, 'pointermove', 600, 200);
      expect(host.querySelector('.poe2-skillpanel-drop')!.getAttribute('data-over')).toBeNull();
      pointer(window, 'pointermove', 600, 750);
      pointer(window, 'pointerup', 600, 750);
      expect(onMoveSkill.mock.calls).toEqual([[0, 2]]);
    });

    it('says why over the gem, inside the sides of the window', () => {
      draw({ scene, onMoveSkill: vi.fn(), skillMoveProblem: () => 'granted' });
      pointer(byLabel('Skill 0, socketed'), 'pointerdown', 172, 392);

      for (const [x, left] of [[500, '200px'], [100, '0px'], [900, '370px']] as const) {
        pointer(window, 'pointermove', x, 600);
        const { style } = host.querySelector<HTMLElement>('.poe2-skillpanel-refused')!;

        expect([style.left, style.bottom]).toEqual([left, '713px']);
      }
    });

    it('takes any slot where the app does not say, and drags no granted skill, nor one without a handler', () => {
      const onMoveSkill = vi.fn();

      draw({ scene, onMoveSkill });
      pointer(byLabel('Skill 1, socketed'), 'pointerdown', 172, 612);
      pointer(window, 'pointermove', 600, 750);
      expect(host.querySelector('.poe2-skillpanel-dragged')).toBeNull();
      pointer(byLabel('Skill 0, socketed'), 'pointerdown', 172, 392);
      pointer(window, 'pointermove', 600, 500);
      pointer(window, 'pointerup', 600, 500);
      expect(onMoveSkill.mock.calls).toEqual([[0, 1]]);
      draw({ scene });
      pointer(byLabel('Skill 0, socketed'), 'pointerdown', 172, 392);
      pointer(window, 'pointermove', 600, 500);
      expect(host.querySelector('.poe2-skillpanel-dragged')).toBeNull();
    });

    describe('into a meta gem and out of it', () => {
      // The second row a meta gem's, a skill in its first socket and a support in its second; the third a free slot.
      const [tempo] = SCENE.rows[0]!.supports;
      const sockets = [
        { ...tempo!, y: 343, support: 'Arc', skill: true, label: 'Arc' },
        { ...tempo!, x: 342, y: 343, index: 1, support: 'Chain', label: 'Chain' },
      ];
      const metaScene = { ...SCENE, rows: [SCENE.rows[0]!, row(1, { meta: true, supports: sockets }), empty] };
      const [ARC, CHAIN] = [[310, 612], [428, 612]] as const;
      const drag = (label: string, from: readonly [number, number], to: readonly [number, number]) => {
        pointer(byLabel(label), 'pointerdown', ...from);
        pointer(window, 'pointermove', ...to);
      };

      it('puts a skill in the socket it is let go on, and changes slots on the rest of the row', () => {
        const onSwapSocketedSkill = vi.fn();
        const onMoveSkill = vi.fn();

        draw({ scene: metaScene, onSwapSocketedSkill, onMoveSkill, socketedSkillProblem: ({ index }) => (index === 1 ? 'taken' : null) });
        drag('Skill 0, socketed', [172, 392], CHAIN);
        expect(refused()).toBe('Warning:- A Support Gem is socketed there');
        // The meta gem's own slot, the socket that takes it, and the free slot.
        expect(host.querySelectorAll('.poe2-skillpanel-drop')).toHaveLength(3);
        pointer(window, 'pointermove', ...ARC);
        pointer(window, 'pointerup', ...ARC);
        expect(onSwapSocketedSkill.mock.calls).toEqual([[{ skill: 1, index: 0 }, 0]]);
        drag('Skill 0, socketed', [172, 392], [800, 612]);
        pointer(window, 'pointerup', 800, 612);
        expect(onMoveSkill.mock.calls).toEqual([[0, 1]]);
      });

      it('takes a skill out to another row, not a support, nor onto its own', () => {
        const onSwapSocketedSkill = vi.fn();
        const onMoveSupport = vi.fn();

        draw({ scene: metaScene, onSwapSocketedSkill, onMoveSupport });

        for (const [label, from, to] of [['Chain', CHAIN, [600, 750]], ['Arc', ARC, [800, 612]], ['Arc', ARC, [600, 750]], ['Arc', ARC, CHAIN]] as const) {
          drag(label, from, to);
          pointer(window, 'pointerup', to[0], to[1]);
        }

        expect(onSwapSocketedSkill.mock.calls).toEqual([[{ skill: 1, index: 0 }, 2]]);
        expect(onMoveSupport.mock.calls).toEqual([[{ skill: 1, index: 0 }, { skill: 1, index: 1 }]]);
      });

      it('changes slots over a socket that never takes what is dragged', () => {
        const handlers = { onSwapSocketedSkill: vi.fn(), onMoveSkill: vi.fn(), onMoveSupport: vi.fn() };
        const other = row(0, { meta: true });
        const granted = row(0, { skill: { gem: 'Gem0', supports: [], source: 'item' } });

        // Another meta gem, and a granted skill that may move.
        for (const first of [other, granted]) {
          draw({ scene: { ...metaScene, rows: [first, ...metaScene.rows.slice(1)] }, ...handlers });
          drag('Skill 0, socketed', [172, 392], ARC);
          pointer(window, 'pointerup', ...ARC);
        }

        expect(handlers.onMoveSkill.mock.calls).toEqual([[0, 1], [0, 1]]);
        // A skill out of the meta gem on a socket of a skill that is none.
        draw({ scene: metaScene, ...handlers });
        drag('Arc', ARC, [428, 392]);
        pointer(window, 'pointerup', 428, 392);
        expect(handlers.onSwapSocketedSkill.mock.calls).toEqual([[{ skill: 1, index: 0 }, 0]]);
        expect(handlers.onMoveSupport).not.toHaveBeenCalled();
      });

      it('drags only skills with that handler alone, and none into a socket without it', () => {
        const onSwapSocketedSkill = vi.fn();
        const onMoveSkill = vi.fn();

        draw({ scene: metaScene, onSwapSocketedSkill });
        drag('Chain', CHAIN, ARC);
        expect(host.querySelector('.poe2-skillpanel-dragged')).toBeNull();
        // A slot onto a slot is not its business.
        drag('Skill 0, socketed', [172, 392], [600, 750]);
        expect(host.querySelector('[data-over]')).toBeNull();
        pointer(window, 'pointerup', 600, 750);
        draw({ scene: metaScene, onMoveSkill });
        drag('Skill 0, socketed', [172, 392], ARC);
        pointer(window, 'pointerup', ...ARC);
        expect(onSwapSocketedSkill).not.toHaveBeenCalled();
        expect(onMoveSkill.mock.calls).toEqual([[0, 1]]);
        // The skill gone from the scene while it is dragged.
        draw({ scene: metaScene, onSwapSocketedSkill });
        drag('Arc', ARC, [600, 750]);
        draw({ scene: { ...metaScene, rows: [empty] }, onSwapSocketedSkill });
        expect(host.querySelector('[data-over]')).toBeNull();
        pointer(window, 'pointercancel', 0, 0);
      });
    });

    it('draws an empty slot with its button and its ring, a button to pick with a handler, and no tooltip', () => {
      const onSelect = vi.fn();
      const tooltips: SkillPanelTooltips = { data: DATA, artUrl: (reference) => reference, tooltip: () => buildTooltip({ kind: 'keyword', id: 'skill' }, DATA) };

      draw({ scene });
      expect(byLabel('Empty skill slot 3')).toBeNull();
      expect(images('[data-row="2"]')).toEqual(['Row', 'Collapse', 'Icon', 'Ring']);
      draw({ scene, onSelect, tooltips });
      event(byLabel('Empty skill slot 3'), 'pointerover');
      expect(tip()).toBeNull();
      act(() => byLabel('Empty skill slot 3').click());
      expect(onSelect.mock.calls[0]![0]).toMatchObject({ kind: 'skill', row: { index: 2, skill: null } });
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
    event(byLabel('Arcane Tempo'), 'pointerover');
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

    for (const [label, rows] of [['Arcane Tempo', [row(0)]], ['Command: Gas Arrow', [row(0), row(1)]], ['Skill 1', [row(0)]]] as const) {
      draw({ tooltips });
      event(byLabel(label), 'pointerover');
      expect(tip()).not.toBeNull();
      draw({ tooltips, scene: { ...SCENE, rows: [...rows] } });
      expect(tip()).toBeNull();
    }
  });
});
