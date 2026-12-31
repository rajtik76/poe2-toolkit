import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { PaperdollScene, SceneItem, SceneJewelSocket, SceneSocket, SceneTattoos } from '@poe2-toolkit/paperdoll-scene';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { POPUP_CLOSE_DELAY } from '@poe2-toolkit/tooltip-react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PaperdollView, SOCKET_REACH, TattooPanel } from '../src/index.js';
import type { PaperdollTarget, PaperdollViewProps } from '../src/index.js';
import { resized } from './setup.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const art = (name: string) => ({ image: `${name}.dds`, image4k: `4K/${name}.dds` });
const instance = (base: string, extra: Partial<ItemInstance> = {}): ItemInstance => ({ base, rarity: 'rare', sockets: [], ...extra });
const socket = (x: number, augment: string | null, extra: Partial<SceneSocket> = {}): SceneSocket => ({
  x,
  y: 100,
  width: 62,
  height: 62,
  ring: 'Ring',
  augment,
  name: augment,
  art: null,
  ...extra,
});

const HAT: SceneItem = {
  name: 'Iron Hat',
  item: instance('Hats/Iron', { sockets: ['Fire Rune', null, 'Idol of Silk'] }),
  image: 'Hat.dds',
  x: 408,
  y: 62,
  width: 156,
  height: 156,
  sockets: [socket(400, 'Fire Rune', { art: 'FireArt' }), socket(460, null), socket(520, 'Idol of Silk')],
  jewelSockets: [],
};
/** A jewel socket of the scene's: the jewel's fill over the ring, none for an empty one. */
const jewelSocket = (x: number, fill: string | null): SceneJewelSocket => ({
  x,
  y: 120,
  width: 62,
  height: 62,
  ring: 'JewelRing',
  jewel: fill === null ? null : instance('Jewels/Ruby'),
  name: fill === null ? null : 'Ruby',
  art: fill,
});
// A unique without art: drawn as its button alone, named by the unique.
// Its jewel sockets: a Ruby's fill over one ring, the other empty.
const CROWN: SceneItem = {
  name: 'Crown of Eyes',
  item: instance('Hats/Iron', { rarity: 'unique', unique: 'Crown' }),
  image: null,
  x: 714,
  y: 82,
  width: 156,
  height: 156,
  sockets: [],
  jewelSockets: [jewelSocket(730, 'JewelRed'), jewelSocket(800, null)],
};
const BOW: SceneItem = {
  name: 'Bow',
  item: instance('Bows/Bow', { sockets: [null] }),
  image: 'Bow.dds',
  x: 15,
  y: 73,
  width: 70,
  height: 140,
  sockets: [socket(20, null, { y: 120, width: 31, height: 31 })],
  jewelSockets: [jewelSocket(40, null)],
};

const SCENE: PaperdollScene = {
  width: 980,
  height: 764,
  view: { x: 0, y: 30, width: 980, height: 734 },
  background: art('Background'),
  weaponSet: 1,
  weaponSets: 2,
  pieces: [{ id: 'LifeFlask', x: 232, y: 577, width: 128, height: 176, ...art('LifeFrame') }],
  slots: [
    { id: 'Helm1', x: 408, y: 62, width: 156, height: 156, frame: null, item: HAT, emptyArt: null, locked: null, closed: false, problem: null, ghost: null, blocked: false },
    { id: 'Offhand1', x: 714, y: 82, width: 156, height: 312, frame: null, item: CROWN, emptyArt: null, locked: null, closed: false, problem: null, ghost: null, blocked: false },
    { id: 'Belt1', x: 408, y: 490, width: 156, height: 78, frame: null, item: null, emptyArt: null, locked: null, closed: false, problem: null, ghost: null, blocked: false },
    { id: 'Charm3', x: 528, y: 622, width: 78, height: 78, frame: null, item: null, emptyArt: null, locked: art('CharmBlocker'), closed: true, problem: null, ghost: null, blocked: false },
    // The third ring: its own frame, drawn where the panel's art has none.
    { id: 'Ring3', x: 294, y: 218, width: 78, height: 78, frame: { x: 283, y: 207, width: 100, height: 100, ...art('RingFrame') }, item: null, emptyArt: null, locked: null, closed: false, problem: null, ghost: null, blocked: false },
  ],
  tabs: [
    { set: 1, side: 'weapon', x: 131, y: 48, width: 56, height: 48, active: true, art: art('Tab1Active') },
    { set: 2, side: 'weapon', x: 179, y: 48, width: 56, height: 48, active: false, art: art('Tab2') },
  ],
  otherSetSlots: [
    { side: 'weapon', slot: 'Weapon2', x: 8, y: 73, width: 84, height: 140, ...art('Mini'), item: BOW, ghost: null, blocked: false },
    { side: 'offhand', slot: 'Offhand2', x: 867, y: 73, width: 84, height: 140, ...art('Mini'), item: { ...BOW, image: null, sockets: [], jewelSockets: [] }, ghost: null, blocked: false },
    { side: 'offhand', slot: 'Offhand3', x: 867, y: 233, width: 84, height: 140, ...art('Mini'), item: null, ghost: { ...BOW, x: 880, y: 240, sockets: [], jewelSockets: [] }, blocked: true },
  ],
  tattoos: null,
  unshown: [],
};

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });
const term = (text: string) => ({ term: text, definition: 'A part of the doll.' });
const DATA: TooltipData = {
  colours: { title: '#e7b478' },
  keywords: { 'Iron Hat': term('Iron Hat'), 'Idol of Silk 2': term('Idol of Silk 2'), Hat: term('Hat'), item: term('item'), augment: term('augment'), 'Ruby jewel': term('Ruby jewel'), Crown: term('Crown'), Anything: term('Anything') },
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
/** A keyword's tooltip: its term is its title. */
const TOOLTIP = (title: string): Tooltip => buildTooltip({ kind: 'keyword', id: title }, DATA);

let root: Root;
let host: HTMLDivElement;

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

const url = (reference: string) => `/art/${reference}.png`;

function draw(props: Partial<PaperdollViewProps> = {}) {
  act(() => root.render(<PaperdollView scene={SCENE} artUrl={url} {...props} />));
}

const srcs = (): string[] => [...host.querySelectorAll('img')].map((img) => img.getAttribute('src')!);
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const enter = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
const leave = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerout', { bubbles: true })));
/** The pointer gone from it long enough for its tooltip to close. */
const away = (element: Element) => {
  leave(element);
  act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
};
const popup = () => host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip');
const alt = (type: 'keydown' | 'keyup') => act(() => window.dispatchEvent(new KeyboardEvent(type, { key: 'Alt' })));

describe('PaperdollView', () => {
  it("draws the panel's art, the items, the sockets, the locked charm slot, the tabs and the small slots, in reference pixels scaled to its width", () => {
    draw({ width: 490 });

    const doll = host.querySelector<HTMLElement>('.poe2-paperdoll')!;
    const view = host.querySelector<HTMLElement>('.poe2-paperdoll-view')!;
    const panel = view.firstElementChild as HTMLElement;

    // The view, the panel from its top frame down, at the width: 734 x 0.5 tall, the panel moved up by its top.
    expect([doll.style.width, doll.style.height, doll.style.overflow]).toEqual(['490px', '367px', '']);
    expect(view.style.overflow).toBe('hidden');
    expect([panel.style.transform, panel.style.left, panel.style.top]).toEqual(['scale(0.5)', '0px', '-15px']);
    expect(srcs()).toEqual([
      '/art/Background.dds.png',
      '/art/LifeFrame.dds.png',
      '/art/Hat.dds.png',
      // The fire rune: the ring and its socket art; the empty socket and the idol of no known art: the ring.
      '/art/Ring.png',
      '/art/FireArt.png',
      '/art/Ring.png',
      '/art/Ring.png',
      // The unique's jewel sockets: the ring, the Ruby's fill over one.
      '/art/JewelRing.png',
      '/art/JewelRed.png',
      '/art/JewelRing.png',
      '/art/CharmBlocker.dds.png',
      '/art/RingFrame.dds.png',
      '/art/Tab1Active.dds.png',
      '/art/Tab2.dds.png',
      // A small slot's item, its socket with it; one with no art, its frame alone; one with a two-handed weapon's ghost.
      '/art/Mini.dds.png',
      '/art/Bow.dds.png',
      '/art/Ring.png',
      '/art/JewelRing.png',
      '/art/Mini.dds.png',
      '/art/Mini.dds.png',
      '/art/Bow.dds.png',
    ]);
    // The item's button is its whole slot.
    expect([button('Iron Hat').style.left, button('Iron Hat').style.width]).toEqual(['408px', '156px']);
    expect(button('Crown of Eyes').querySelector('img')).toBeNull();
    // An empty socket is no button: there is nothing to show.
    expect(host.querySelectorAll('button.poe2-paperdoll-socket')).toHaveLength(2);
    expect(host.querySelector('img.poe2-paperdoll-other')!.getAttribute('alt')).toBe('Bow');
  });

  it('takes a mouse on the round ring of a socket alone, a finger past it, and follows a change of the pointer', () => {
    const boxes = () => ['Fire Rune', 'Ruby'].map((name) => (({ left, width, padding, borderRadius }) => [left, width, padding, borderRadius])(button(name).style));
    const mouse = [['400px', '62px', '0px', '50%'], ['730px', '62px', '0px', '50%']];
    const finger = [400, 730].map((x) => [`${x - SOCKET_REACH}px`, `${62 + 2 * SOCKET_REACH}px`, `${SOCKET_REACH}px`, '50%']);

    // No matchMedia at all: a mouse.
    draw();
    expect(boxes()).toEqual(mouse);
    // The art's square corners are not the socket's.
    expect((button('Fire Rune').firstElementChild as HTMLElement).style.pointerEvents).toBe('none');
    act(() => root.unmount());
    root = createRoot(host);

    const query = Object.assign(new EventTarget(), { matches: true });

    vi.stubGlobal('matchMedia', () => query);
    draw();
    expect(boxes()).toEqual(finger);
    act(() => {
      query.matches = false;
      query.dispatchEvent(new Event('change'));
    });
    expect(boxes()).toEqual(mouse);
    act(() => root.unmount());
    root = createRoot(host);
    vi.unstubAllGlobals();
  });

  it('is drawn on a server as for a mouse', () => {
    expect(renderToString(<PaperdollView scene={SCENE} artUrl={url} />)).toContain('left:400px;top:100px;width:62px;height:62px;padding:0');
  });

  it("draws the 4K art and the view's own width when asked", () => {
    draw({ hiRes: true, itemLabel: (item) => `item ${item.name}` });

    expect(srcs()).toContain('/art/4K/Background.dds.png');
    expect(srcs()).toContain('/art/4K/Tab1Active.dds.png');
    expect(srcs()).toContain('/art/4K/RingFrame.dds.png');
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll')!.style.width).toBe('980px');
    expect(button('item Iron Hat')).not.toBeNull();
  });

  it('picks an item or a socketed augment on a click, and does nothing without a handler', () => {
    const onSelect = vi.fn();

    draw({ onSelect });
    act(() => button('Iron Hat').click());
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'item', slot: 'Helm1', item: HAT });
    act(() => button('Fire Rune').click());
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'augment', slot: 'Helm1', item: HAT, socket: HAT.sockets[0], index: 0 });

    draw();
    act(() => button('Iron Hat').click());
  });

  it('picks a weapon set from its tab, and does nothing without a handler', () => {
    const onWeaponSet = vi.fn();
    const scene: PaperdollScene = {
      ...SCENE,
      weaponSets: 3,
      tabs: [...SCENE.tabs, { set: 3, side: 'weapon', x: 204, y: 48, width: 56, height: 48, active: false, art: art('Tab3') }],
    };

    draw({ scene, onWeaponSet });
    act(() => button('Weapon set 3').click());
    expect(onWeaponSet).toHaveBeenCalledWith(3);
    expect(button('Weapon set 1').getAttribute('aria-pressed')).toBe('true');

    draw();
    act(() => button('Weapon set 2').click());
  });

  it("shows an item's tooltip beside it while the pointer is on it, an augment's on its socket", () => {
    const tooltip = vi.fn((target: PaperdollTarget) =>
      target.kind === 'item' ? TOOLTIP(target.item.item.unique === undefined ? 'Iron Hat' : 'Hat') : TOOLTIP(`${target.kind === 'augment' ? target.socket.augment : target.socket.name} ${target.index}`),
    );

    draw({ tooltips: { data: DATA, artUrl: url, tooltip }, width: 490 });
    expect(popup()).toBeNull();

    // jsdom lays nothing out: the tooltip is 0 x 0 and the area the window, 1024 x 768 less the margin.
    enter(button('Iron Hat'));
    expect(popup()!.textContent).toContain('Iron Hat');
    // The hat's middle is left of the panel's: its tooltip on its right, level with its top, in the view's pixels.
    expect([popup()!.style.left, popup()!.style.top]).toEqual([`${(408 + 156) / 2 + 4}px`, `${(62 - 30) / 2}px`]);
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'item', slot: 'Helm1', item: HAT }, { held: false, alt: false });
    // It takes no pointer: the pointer stays on the item under it.
    expect(popup()!.style.pointerEvents).toBe('none');
    expect(popup()!.style.transform).toBe('');

    away(button('Iron Hat'));
    expect(popup()).toBeNull();
    // The crown is right of the middle: its tooltip on its left.
    enter(button('Crown of Eyes'));
    expect(popup()!.style.left).toBe(`${714 / 2 - 4}px`);
    away(button('Crown of Eyes'));
    // An augment's beside its socket's reach.
    enter(button('Idol of Silk'));
    expect(popup()!.textContent).toContain('Idol of Silk 2');
    expect([popup()!.style.left, popup()!.style.top]).toEqual([`${(520 - SOCKET_REACH) / 2 - 4}px`, `${(100 - SOCKET_REACH - 30) / 2}px`]);
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'augment', slot: 'Helm1', item: HAT, socket: HAT.sockets[2], index: 2 }, { held: false, alt: false });
    away(button('Idol of Silk'));
  });

  it('places the tooltip again when it changes its size after it opened (a font arriving), and stops watching it once closed', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => TOOLTIP('Iron Hat') }, width: 490 });
    enter(button('Iron Hat'));
    const shown = popup()!;
    const watch = [...resized].reverse().find((entry) => entry.target === shown)!;

    expect(shown.style.left).toBe(`${(408 + 156) / 2 + 4}px`);
    // Grown too wide for the hat's right: its left, moved into the window.
    vi.spyOn(shown, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 900, bottom: 100, width: 900, height: 100 } as DOMRect);
    act(() => watch.callback([], {} as ResizeObserver));
    expect(shown.style.left).not.toBe(`${(408 + 156) / 2 + 4}px`);
    away(button('Iron Hat'));
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
    expect(watch.disconnected).toBe(true);
  });

  it("shows a jewel's tooltip alone beside its socket, as an augment's, and picks the jewel; an empty jewel socket is the item's", () => {
    const tooltip = vi.fn((target: PaperdollTarget) => TOOLTIP(target.kind === 'jewel' ? 'Ruby jewel' : 'Crown'));
    const onSelect = vi.fn();

    draw({ tooltips: { data: DATA, artUrl: url, tooltip }, onSelect, width: 490 });
    // The Ruby's socket is a button; the empty one, and those of the small slots, are not.
    expect([...host.querySelectorAll('button.poe2-paperdoll-jewel')].map((jewel) => jewel.getAttribute('aria-label'))).toEqual(['Ruby']);
    expect(host.querySelectorAll('span.poe2-paperdoll-jewel')).toHaveLength(2);

    enter(button('Ruby'));
    // The jewel's alone: what the pointer is on, not the item it is in.
    expect(popup()!.textContent).toContain('Ruby jewel');
    expect(popup()!.textContent).not.toContain('Crown');
    // As wide as it is, never squeezed to the room left in the doll: measured whole, placed beside its socket.
    expect(popup()!.style.width).toBe('max-content');
    expect(popup()!.style.left).not.toBe(`${714 / 2 - 4}px`);
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'jewel', slot: 'Offhand1', item: CROWN, socket: CROWN.jewelSockets[0], index: 0 }, { held: false, alt: false });
    act(() => button('Ruby').click());
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'jewel', slot: 'Offhand1', item: CROWN, socket: CROWN.jewelSockets[0], index: 0 });

    // The item: its tooltip only. A jewel with no tooltip: none, not its item's.
    away(button('Ruby'));
    enter(button('Crown of Eyes'));
    expect(popup()!.textContent).toContain('Crown');
    away(button('Crown of Eyes'));
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => (target.kind === 'jewel' ? null : TOOLTIP('Crown')) }, width: 490 });
    enter(button('Ruby'));
    expect(popup()).toBeNull();
  });

  it('forgets a jewel the scene no longer has', () => {
    const tooltip = vi.fn(() => TOOLTIP('Anything'));

    draw({ tooltips: { data: DATA, artUrl: url, tooltip }, width: 490 });
    enter(button('Ruby'));
    expect(popup()).not.toBeNull();
    // The same scene, the jewel taken out of its socket while the pointer is on it.
    const emptied = { ...CROWN, jewelSockets: [{ ...CROWN.jewelSockets[0]!, jewel: null, art: null }, CROWN.jewelSockets[1]!] };

    draw({ scene: { ...SCENE, slots: SCENE.slots.map((slot) => (slot.item === CROWN ? { ...slot, item: emptied } : slot)) }, tooltips: { data: DATA, artUrl: url, tooltip }, width: 490 });
    expect(popup()).toBeNull();
  });

  it('places a tooltip that comes after the pointer, its data arriving later', () => {
    draw({ width: 490 });
    enter(button('Iron Hat'));
    draw({ width: 490, tooltips: { data: DATA, artUrl: url, tooltip: () => TOOLTIP('Hat') } });

    expect(popup()!.style.left).toBe(`${(408 + 156) / 2 + 4}px`);
  });

  it('keeps the tooltip a moment after the pointer leaves, so it does not blink between an item and its socket', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    leave(button('Iron Hat'));
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY - 1));
    expect(popup()!.textContent).toContain('item');

    // On the socket before it closes: the socket's, and the close is dropped.
    enter(button('Fire Rune'));
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
    expect(popup()!.textContent).toContain('augment');
  });

  it('draws the tooltip at its scale', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => TOOLTIP('Hat') }, tooltipScale: 2 });
    enter(button('Iron Hat'));

    expect([popup()!.style.transform, popup()!.style.transformOrigin]).toEqual(['scale(2)', '0px 0px']);
  });

  it('shows a tooltip on focus', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => TOOLTIP('Hat') } });
    act(() => button('Iron Hat').focus());
    expect(popup()).not.toBeNull();
    act(() => button('Iron Hat').blur());
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
    expect(popup()).toBeNull();
  });

  it('shows no tooltip for an item that has none, or without tooltips', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => null } });
    enter(button('Iron Hat'));
    expect(popup()).toBeNull();

    draw();
    enter(button('Iron Hat'));
    expect(popup()).toBeNull();
  });

  it("tells the tooltip Alt is down, for the game's advanced view, and passes the app's class and gem tooltips on", () => {
    const tooltip = vi.fn((_target: PaperdollTarget, state: { held: boolean; alt: boolean }) => TOOLTIP(state.alt ? 'augment' : 'item'));
    const gemTooltip = vi.fn(() => null);

    draw({ tooltips: { data: DATA, artUrl: url, tooltip, className: 'game-tooltip', gemTooltip } });
    enter(button('Iron Hat'));
    expect(tooltip).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'item' }), { held: false, alt: false });
    expect(popup()!.querySelector('.poe2-tooltip')!.classList.contains('game-tooltip')).toBe(true);
    alt('keydown');
    expect(tooltip).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'item' }), { held: true, alt: true });
    expect(popup()!.textContent).toContain('augment');
    // Let go and pinned by its pin: held, Alt up.
    alt('keyup');
    act(() => popup()!.querySelector<HTMLButtonElement>('.poe2-tooltip__pin')!.click());
    expect(tooltip).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'item' }), { held: true, alt: false });
  });

  it('keeps the tooltip while Alt holds it, as tooltip-react holds it, and then takes the pointer', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    alt('keydown');
    expect(popup()!.style.pointerEvents).toBe('auto');
    away(button('Iron Hat'));
    enter(button('Fire Rune'));
    expect(popup()!.textContent).toContain('item');
    // Let go, it goes to what the pointer is on.
    alt('keyup');
    expect(popup()!.textContent).toContain('augment');
    away(button('Fire Rune'));
    expect(popup()).toBeNull();
  });

  it('drops a close the pointer started once Alt holds the tooltip', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    leave(button('Iron Hat'));
    alt('keydown');
    act(() => vi.advanceTimersByTime(POPUP_CLOSE_DELAY));
    expect(popup()).not.toBeNull();
  });

  it('closes the tooltip when it is let go with the pointer on nothing', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    alt('keydown');
    leave(button('Iron Hat'));
    expect(popup()).not.toBeNull();
    alt('keyup');
    expect(popup()).toBeNull();
  });

  it('shows the item of the scene as it is now, and none for one the scene no longer has', () => {
    const tooltip = vi.fn((target: PaperdollTarget) => TOOLTIP(target.kind));
    const props = { tooltips: { data: DATA, artUrl: url, tooltip } };

    draw(props);
    enter(button('Idol of Silk'));
    // A scene built anew: the hat's idol taken out, its art moved.
    const hat = { ...HAT, image: 'Hat2.dds', sockets: [HAT.sockets[0]!, HAT.sockets[1]!, { ...HAT.sockets[2]!, augment: null }] };
    const scene = { ...SCENE, slots: [{ ...SCENE.slots[0]!, item: hat }, ...SCENE.slots.slice(1)] };

    draw({ scene, ...props });
    expect(popup()).toBeNull();

    // The item itself is the new one; a slot with no item, or a socket past the item's, shows none.
    enter(button('Iron Hat'));
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'item', slot: 'Helm1', item: hat }, { held: false, alt: false });
    draw({ scene: { ...scene, slots: [{ ...scene.slots[0]!, item: { ...hat, sockets: [] } }, ...scene.slots.slice(1)] }, ...props });
    expect(popup()).not.toBeNull();
    draw({ scene: { ...scene, slots: [{ ...scene.slots[0]!, item: null }, ...scene.slots.slice(1)] }, ...props });
    expect(popup()).toBeNull();
  });

  it("draws a two-handed weapon's ghost dimmed, without its sockets, in its empty off hand", () => {
    const ghost = { ...HAT, x: 714, y: 82, image: 'Greatsword.dds', sockets: [] };
    const scene: PaperdollScene = { ...SCENE, slots: [{ ...SCENE.slots[2]!, id: 'Offhand1', ghost }] };

    draw({ scene });
    const img = host.querySelector<HTMLImageElement>('[data-slot="Offhand1"] img.poe2-paperdoll-ghost')!;

    expect([img.getAttribute('src'), img.style.left, img.style.opacity, img.style.pointerEvents]).toEqual([
      '/art/Greatsword.dds.png',
      '714px',
      'var(--poe2-paperdoll-ghost-opacity, 0.35)',
      'none',
    ]);
    // A ghost with no art: none drawn.
    draw({ scene: { ...scene, slots: [{ ...scene.slots[0]!, ghost: { ...ghost, image: null } }] } });
    expect(host.querySelector('[data-slot="Offhand1"] img.poe2-paperdoll-ghost')).toBeNull();
  });

  it("draws an empty limb slot's picture dimmed, in 4K too", () => {
    const limb = { id: 'IncursionArmLeft', x: 151, y: 456, width: 68, height: 68, frame: null, item: null, emptyArt: art('Hand1'), locked: null, closed: false, problem: null, ghost: null, blocked: false };
    const empty = () => host.querySelector<HTMLImageElement>('img.poe2-paperdoll-empty')!;

    draw({ scene: { ...SCENE, slots: [limb] } });
    expect(empty().getAttribute('src')).toContain('Hand1');
    expect(empty().style.left).toBe('151px');
    draw({ scene: { ...SCENE, slots: [limb] }, hiRes: true });
    expect(empty().getAttribute('src')).toContain('4K');
  });

  it("draws a limb's 4K picture on a large panel, an item's one art at any size", () => {
    const limb = { ...SCENE.slots[0]!, id: 'IncursionArmLeft', item: { ...HAT, ...art('Hand1') } };
    const drawn = (id: string) => host.querySelector(`[data-slot="${id}"] .poe2-paperdoll-item img`)!.getAttribute('src');

    draw({ scene: { ...SCENE, slots: [limb, SCENE.slots[0]!] } });
    expect(drawn('IncursionArmLeft')).not.toContain('4K');
    const own = drawn('Helm1');
    draw({ scene: { ...SCENE, slots: [limb, SCENE.slots[0]!] }, hiRes: true });
    expect(drawn('IncursionArmLeft')).toContain('4K');
    expect(drawn('Helm1')).toBe(own);
  });

  it('picks an empty slot with a handler, and has no button for it without one', () => {
    const onSelect = vi.fn();

    draw();
    expect(host.querySelector('button.poe2-paperdoll-slot')).toBeNull();
    draw({ onSelect });
    act(() => button('Belt1').click());
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'slot', slot: 'Belt1' });
    // A locked charm slot is a slot to pick too; one with an item is the item's.
    expect([...host.querySelectorAll('button.poe2-paperdoll-slot')].map((each) => each.getAttribute('aria-label'))).toEqual(['Belt1', 'Charm3', 'Ring3']);
  });

  it("draws the app's own overlay over each slot, and an outline over the highlighted ones", () => {
    draw({ slotOverlay: (slot) => (slot.id === 'Helm1' ? <b className="badge">1</b> : null), highlighted: ['Belt1'] });

    const overlays = [...host.querySelectorAll<HTMLElement>('.poe2-paperdoll-overlay')];

    expect(overlays).toHaveLength(SCENE.slots.length);
    expect(overlays[0]!.querySelector('.badge')!.textContent).toBe('1');
    expect([overlays[0]!.style.left, overlays[0]!.style.pointerEvents]).toEqual(['408px', 'none']);
    const outline = host.querySelectorAll<HTMLElement>('.poe2-paperdoll-highlight');

    expect([outline.length, outline[0]!.style.left, outline[0]!.style.boxShadow]).toEqual([1, '408px', 'var(--poe2-paperdoll-highlight, inset 0 0 0 3px #e7b478)']);
    draw();
    expect(host.querySelector('.poe2-paperdoll-overlay')).toBeNull();
  });

  describe('the runes on the body', () => {
    const tattoo = (x: number, rune: string | null, shown: string | null = null, problem: 'slot' | null = null) => ({ x, y: 69, width: 62, height: 62, itemClass: 'Helmet', rune, name: rune, slots: [], problem, art: shown });
    const TATTOOS: SceneTattoos = {
      button: { x: 52, y: 662, width: 62, height: 62, ...art('Button'), frame: { normal: art('Frame'), hover: art('FrameHover'), pressed: art('FramePressed') } },
      panel: { x: -322, y: 745, width: 332, height: 448, ...art('Panel') },
      sockets: [tattoo(100, 'Fire Rune', 'FireArt'), tattoo(180, null), tattoo(260, 'Wrong', null, 'slot')],
    };
    const scene = { ...SCENE, tattoos: TATTOOS };
    const modal = () => host.querySelector<HTMLElement>('[role="dialog"]');
    const escape = (key: string) => act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key })));

    it('opens the panel over the doll by its button, as high as the doll lets it, and closes it by its cross, Escape or a click beside it', () => {
      draw();
      expect(button('Tattooed Runes')).toBeNull();
      draw({ scene, width: 490 });
      expect([modal(), srcs().includes(url('Button.dds'))]).toEqual([null, true]);
      button('Tattooed Runes').focus();
      act(() => button('Tattooed Runes').click());
      // 0.94 of the doll's 367 px, at the panel's proportions.
      expect(parseFloat(host.querySelector<HTMLElement>('.poe2-tattoos')!.style.width)).toBeCloseTo((367 * 0.94 * 332) / 448, 3);
      expect(document.activeElement).toBe(button('Close'));
      escape('a');
      act(() => host.querySelector<HTMLElement>('.poe2-tattoos')!.click());
      expect(modal()).not.toBeNull();
      escape('Escape');
      expect([modal(), document.activeElement]).toEqual([null, button('Tattooed Runes')]);
      act(() => button('Tattooed Runes').click());
      act(() => modal()!.click());
      expect(modal()).toBeNull();
      act(() => button('Tattooed Runes').click());
      act(() => button('Close').click());
      expect(modal()).toBeNull();
    });

    it('is no wider than the doll, draws the 4K art, and is gone with the sockets', () => {
      draw({ scene: { ...scene, view: { x: 0, y: 0, width: 100, height: 764 } }, width: 100, hiRes: true });
      expect(srcs()).toContain(url('4K/Button.dds'));
      act(() => button('Tattooed Runes').click());
      expect(host.querySelector<HTMLElement>('.poe2-tattoos')!.style.width).toBe('100px');
      expect(srcs()).toContain(url('4K/Panel.dds'));
      draw();
      expect(modal()).toBeNull();
    });

    it("draws the button's frame by its state, the sign over it", () => {
      draw({ scene });
      const shown = () => [...button('Tattooed Runes').querySelectorAll('img')].map((img) => img.getAttribute('src'));
      const fire = (type: string) => act(() => button('Tattooed Runes').dispatchEvent(new PointerEvent(type, { bubbles: true })));

      expect(shown()).toEqual([url('Frame.dds'), url('Button.dds')]);
      fire('pointerover');
      expect(shown()[0]).toBe(url('FrameHover.dds'));
      fire('pointerdown');
      expect(shown()[0]).toBe(url('FramePressed.dds'));
      fire('pointerup');
      expect(shown()[0]).toBe(url('FrameHover.dds'));
      fire('pointerout');
      expect(shown()[0]).toBe(url('Frame.dds'));
    });

    it('leaves the opening to an app that asks for it', () => {
      const onTattoos = vi.fn();

      draw({ scene, onTattoos });
      act(() => button('Tattooed Runes').click());
      expect([onTattoos.mock.calls.length, modal()]).toEqual([1, null]);
    });

    it('draws each rune in its socket, its tooltip beside it, an empty socket a button only where one is picked', () => {
      const onSelect = vi.fn();
      const tooltip = vi.fn(({ rune }: { rune: string | null }) => (rune === 'Wrong' ? null : TOOLTIP('augment')));
      const panel = (props = {}) => act(() => root.render(<TattooPanel tattoos={TATTOOS} artUrl={url} {...props} />));

      panel();
      expect(srcs()).toEqual([url('Panel.dds'), url('FireArt')]);
      expect([button('Fire Rune').style.left, button('Fire Rune').style.width, button('Empty Helmet socket')]).toEqual(['94px', '74px', null]);
      expect(button('Wrong').dataset.problem).toBe('slot');
      act(() => button('Fire Rune').click());
      panel({ onSelect, tooltips: { data: DATA, artUrl: url, tooltip }, className: 'mine' });
      act(() => button('Empty Helmet socket').click());
      expect(onSelect).toHaveBeenCalledWith(1);
      enter(button('Fire Rune'));
      expect(popup()!.textContent).toContain('augment');
      expect(tooltip).toHaveBeenLastCalledWith(TATTOOS.sockets[0], 0, expect.objectContaining({ alt: false }));
      away(button('Fire Rune'));
      enter(button('Empty Helmet socket'));
      expect(popup()).toBeNull();
      expect(host.querySelector('.poe2-tattoos')!.classList.contains('mine')).toBe(true);
    });
  });
});
