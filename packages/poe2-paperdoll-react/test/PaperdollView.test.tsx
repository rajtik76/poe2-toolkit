import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { PaperdollScene, SceneItem, SceneSocket } from '@poe2-toolkit/paperdoll-core';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PaperdollView } from '../src/index.js';
import type { PaperdollTarget, PaperdollViewProps } from '../src/index.js';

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
  art: null,
  ...extra,
});

const HAT: SceneItem = {
  item: instance('Iron Hat', { sockets: ['Fire Rune', null, 'Idol of Silk'] }),
  image: 'Hat.dds',
  x: 408,
  y: 62,
  width: 156,
  height: 156,
  sockets: [socket(400, 'Fire Rune', { art: 'FireArt' }), socket(460, null), socket(520, 'Idol of Silk')],
};
// A unique without art: drawn as its button alone, named by the unique.
const CROWN: SceneItem = { item: instance('Iron Hat', { rarity: 'unique', unique: 'Crown of Eyes' }), image: null, x: 714, y: 82, width: 156, height: 156, sockets: [] };
const BOW: SceneItem = { item: instance('Bow'), image: 'Bow.dds', x: 15, y: 73, width: 70, height: 140, sockets: [] };

const SCENE: PaperdollScene = {
  width: 980,
  height: 764,
  background: art('Background'),
  weaponSet: 1,
  pieces: [{ id: 'LifeFlask', x: 232, y: 577, width: 128, height: 176, ...art('LifeFrame') }],
  slots: [
    { id: 'Helm1', x: 408, y: 62, width: 156, height: 156, item: HAT, locked: null, problem: null },
    { id: 'Offhand1', x: 714, y: 82, width: 156, height: 312, item: CROWN, locked: null, problem: null },
    { id: 'Belt1', x: 408, y: 490, width: 156, height: 78, item: null, locked: null, problem: null },
    { id: 'Charm3', x: 528, y: 622, width: 78, height: 78, item: null, locked: art('CharmBlocker'), problem: null },
  ],
  tabs: [
    { set: 1, side: 'weapon', x: 131, y: 48, width: 56, height: 48, active: true, art: art('Tab1Active') },
    { set: 2, side: 'weapon', x: 179, y: 48, width: 56, height: 48, active: false, art: art('Tab2') },
  ],
  otherSetSlots: [
    { side: 'weapon', slot: 'Weapon2', x: 8, y: 73, width: 84, height: 140, ...art('Mini'), item: BOW },
    { side: 'offhand', slot: 'Offhand2', x: 867, y: 73, width: 84, height: 140, ...art('Mini'), item: { ...BOW, image: null } },
  ],
};

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });
const term = (text: string) => ({ term: text, definition: 'A part of the doll.' });
const DATA: TooltipData = {
  colours: { title: '#e7b478' },
  keywords: { 'Iron Hat': term('Iron Hat'), 'Idol of Silk 2': term('Idol of Silk 2'), Hat: term('Hat'), item: term('item'), augment: term('augment') },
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
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const url = (reference: string) => `/art/${reference}.png`;

function draw(props: Partial<PaperdollViewProps> = {}) {
  act(() => root.render(<PaperdollView scene={SCENE} artUrl={url} {...props} />));
}

const srcs = (): string[] => [...host.querySelectorAll('img')].map((img) => img.getAttribute('src')!);
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const enter = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
const leave = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerout', { bubbles: true })));

describe('PaperdollView', () => {
  it("draws the panel's art, the items, the sockets, the locked charm slot, the tabs and the small slots, in reference pixels scaled to its width", () => {
    draw({ width: 490 });

    const doll = host.querySelector<HTMLElement>('.poe2-paperdoll')!;

    expect([doll.style.width, doll.style.height]).toEqual(['490px', '382px']);
    expect((doll.firstElementChild as HTMLElement).style.transform).toBe('scale(0.5)');
    expect(srcs()).toEqual([
      '/art/Background.dds.png',
      '/art/LifeFrame.dds.png',
      '/art/Hat.dds.png',
      // The fire rune: the ring and its socket art; the empty socket and the idol of no known art: the ring.
      '/art/Ring.png',
      '/art/FireArt.png',
      '/art/Ring.png',
      '/art/Ring.png',
      '/art/CharmBlocker.dds.png',
      '/art/Tab1Active.dds.png',
      '/art/Tab2.dds.png',
      '/art/Mini.dds.png',
      '/art/Bow.dds.png',
      '/art/Mini.dds.png',
    ]);
    expect(button('Iron Hat').style.left).toBe('408px');
    expect(button('Crown of Eyes').querySelector('img')).toBeNull();
    // An empty socket is no button: there is nothing to show.
    expect(host.querySelectorAll('button.poe2-paperdoll-socket')).toHaveLength(2);
    expect(host.querySelector('img.poe2-paperdoll-other')!.getAttribute('alt')).toBe('Bow');
  });

  it("draws the 4K art and the scene's own width when asked", () => {
    draw({ hiRes: true, itemLabel: (item) => `item ${item.item.base}` });

    expect(srcs()).toContain('/art/4K/Background.dds.png');
    expect(srcs()).toContain('/art/4K/Tab1Active.dds.png');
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

    draw({ onWeaponSet });
    act(() => button('Weapon set 2').click());
    expect(onWeaponSet).toHaveBeenCalledWith(2);
    expect(button('Weapon set 1').getAttribute('aria-pressed')).toBe('true');

    draw();
    act(() => button('Weapon set 2').click());
  });

  it("shows an item's tooltip beside it while the pointer is on it, an augment's on its socket", () => {
    const tooltip = vi.fn((target: PaperdollTarget) => (target.kind === 'item' ? TOOLTIP(target.item.item.base === 'Iron Hat' && target.item.item.unique === undefined ? 'Iron Hat' : 'Hat') : TOOLTIP(`${target.socket.augment} ${target.index}`)));

    draw({ tooltips: { data: DATA, artUrl: url, tooltip }, width: 490 });
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();

    enter(button('Iron Hat'));
    let popup = host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!;
    expect(popup.textContent).toContain('Iron Hat');
    // The hat's middle (486) is left of the panel's (490): its tooltip on its right, at its top, both scaled.
    expect([popup.style.left, popup.style.top]).toEqual([`${(408 + 156) / 2}px`, '31px']);
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'item', slot: 'Helm1', item: HAT });

    leave(button('Iron Hat'));
    // The crown is right of the middle: its tooltip on its left.
    enter(button('Crown of Eyes'));
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!.style.right).toBe(`${(980 - 714) / 2}px`);
    leave(button('Crown of Eyes'));
    enter(button('Idol of Silk'));
    popup = host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!;
    expect(popup.textContent).toContain('Idol of Silk 2');
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'augment', slot: 'Helm1', item: HAT, socket: HAT.sockets[2], index: 2 });

    leave(button('Idol of Silk'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });

  it('shows a tooltip on focus', () => {
    const scene = { ...SCENE, slots: [{ ...SCENE.slots[0]!, item: { ...HAT, x: 100 } }] };

    act(() => root.render(<PaperdollView scene={scene} artUrl={url} tooltips={{ data: DATA, artUrl: url, tooltip: () => TOOLTIP('Hat') }} />));
    act(() => button('Iron Hat').focus());
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!.style.left).toBe('256px');
    act(() => button('Iron Hat').blur());
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });

  it('shows no tooltip for an item that has none, or without tooltips', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => null } });
    enter(button('Iron Hat'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();

    draw();
    enter(button('Iron Hat'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });

  it('moves the tooltip in by what it overflows the window, and leaves one in view as it is', () => {
    const at = { left: 900, right: 1300, top: 600, bottom: 900 };
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return (this.classList.contains('poe2-paperdoll-tooltip') ? { ...at, width: at.right - at.left, height: at.bottom - at.top } : { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
    });

    draw({ tooltips: { data: DATA, artUrl: url, tooltip: () => TOOLTIP('item') } });
    enter(button('Iron Hat'));
    // jsdom's window is 1024 x 768: 1300 - (1024 - 8) to the left, 900 - (768 - 8) up.
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!.style.transform).toBe('translate(-284px, -140px)');

    Object.assign(at, { left: 10, right: 300, top: 10, bottom: 300 });
    leave(button('Iron Hat'));
    enter(button('Fire Rune'));
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!.style.transform).toBe('');

    // Over the left and the top edge: moved right and down.
    Object.assign(at, { left: -50, right: 250, top: -20, bottom: 280 });
    leave(button('Fire Rune'));
    enter(button('Iron Hat'));
    expect(host.querySelector<HTMLElement>('.poe2-paperdoll-tooltip')!.style.transform).toBe('translate(58px, 28px)');
    rect.mockRestore();
  });

  it('keeps the tooltip while Alt holds it, as tooltip-react holds it', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    leave(button('Iron Hat'));
    enter(button('Fire Rune'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('item');
    // Let go, it goes to what the pointer is on.
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('augment');
    leave(button('Fire Rune'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });

  it('closes the tooltip when it is let go with the pointer on nothing', () => {
    draw({ tooltips: { data: DATA, artUrl: url, tooltip: (target) => TOOLTIP(target.kind) } });
    enter(button('Iron Hat'));
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    leave(button('Iron Hat'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).not.toBeNull();
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });

  it('shows the item of the scene as it is now, and none for one the scene no longer has', () => {
    const tooltip = vi.fn((target: PaperdollTarget) => TOOLTIP(target.kind));
    const props = { tooltips: { data: DATA, artUrl: url, tooltip } };

    draw(props);
    enter(button('Idol of Silk'));
    // A scene built anew: the hat's idol taken out, its art moved.
    const hat = { ...HAT, image: 'Hat2.dds', sockets: [HAT.sockets[0]!, HAT.sockets[1]!, { ...HAT.sockets[2]!, augment: null }] };
    const scene = { ...SCENE, slots: [{ ...SCENE.slots[0]!, item: hat }, ...SCENE.slots.slice(1)] };

    act(() => root.render(<PaperdollView scene={scene} artUrl={url} {...props} />));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();

    // The item itself is the new one; a slot with no item, or a socket past the item's, shows none.
    enter(button('Iron Hat'));
    expect(tooltip).toHaveBeenLastCalledWith({ kind: 'item', slot: 'Helm1', item: hat });
    const fewer = { ...scene, slots: [{ ...scene.slots[0]!, item: { ...hat, sockets: [] } }, ...scene.slots.slice(1)] };
    act(() => root.render(<PaperdollView scene={fewer} artUrl={url} {...props} />));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).not.toBeNull();
    const gone = { ...scene, slots: [{ ...scene.slots[0]!, item: null }, ...scene.slots.slice(1)] };
    act(() => root.render(<PaperdollView scene={gone} artUrl={url} {...props} />));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
  });
});
