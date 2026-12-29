import { describe, expect, it, vi } from 'vitest';
import { resolveZoomLimits } from '../src/interaction.js';
import { ViewController } from '../src/viewController.js';
import type { PointerInput, ViewOptions } from '../src/viewController.js';
import { centreViewport } from '../src/viewport.js';
import { DEADEYE, makeScene, placedNode, placedReward } from './scene.js';

// One node at (100, 100), radius 20. The views start at scale 1 with no shift, so screen and world coincide.
const node = placedNode({ skill: 7, x: 100, y: 100 });
const scene = makeScene({ nodes: [node] });
const target = {
  setPointerCapture: vi.fn(),
  releasePointerCapture: vi.fn(),
  getBoundingClientRect: () => ({ left: 0, top: 0 }),
} as unknown as Element;

function hostOf(width: number, height: number): HTMLElement {
  return { clientWidth: width, clientHeight: height, getBoundingClientRect: () => ({ left: 10, top: 20 }) } as unknown as HTMLElement;
}

function setup(over: Partial<ViewOptions> = {}) {
  const options = {
    scene,
    activeAscendancy: undefined,
    limits: resolveZoomLimits(undefined),
    host: () => hostOf(800, 600),
    sync: vi.fn(),
    onNodeClick: vi.fn(),
    onNodeDoubleClick: vi.fn(),
    onNodeHover: vi.fn(),
    onQuestRewardClick: vi.fn(),
    onQuestRewardHover: vi.fn(),
    onInteractStart: vi.fn(),
    ...over,
  };
  const view = new ViewController();
  view.configure(options);
  view.viewport = { scale: 1, tx: 0, ty: 0 };

  return { view, ...options };
}

function pointer(x: number, y: number, over: Partial<PointerInput> = {}): PointerInput {
  return { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, buttons: 1, currentTarget: target, ...over };
}

describe('ViewController framing', () => {
  it('centres the tree once the host has a width, and leaves a set view alone', () => {
    const { view } = setup();
    view.viewport = null;

    view.frame(0, 600);
    expect(view.viewport).toBeNull();

    view.frame(800, 600);
    expect(view.viewport).toEqual(centreViewport(scene, 800, 600));

    const framed = view.viewport;
    view.frame(400, 300);
    expect(view.viewport).toBe(framed);
  });

  it('centres on the first resize and clamps on later ones, painting each', () => {
    const { view, sync } = setup();
    view.viewport = null;

    view.resize(800, 600);
    expect(view.viewport).toEqual(centreViewport(scene, 800, 600));

    view.viewport!.tx = 1e6;
    view.resize(800, 600);
    expect(view.viewport!.tx).toBeLessThan(1e6);
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it('frames a focus rect inside the host', () => {
    const { view, sync } = setup();

    view.focus({ minX: 0, minY: 0, maxX: 100, maxY: 100 });

    expect(view.viewport!.scale).toBeGreaterThan(1);
    expect(sync).toHaveBeenCalledOnce();
  });

  it.each([
    ['without a host', () => null],
    ['while the host has no width', () => hostOf(0, 600)],
    ['while the host has no height', () => hostOf(800, 0)],
  ])('ignores a focus rect %s', (_, host) => {
    const { view, sync } = setup({ host });

    view.focus({ minX: 0, minY: 0, maxX: 100, maxY: 100 });

    expect(view.viewport).toEqual({ scale: 1, tx: 0, ty: 0 });
    expect(sync).not.toHaveBeenCalled();
  });
});

describe('ViewController zoom', () => {
  it('zooms around a point, keeping it fixed', () => {
    const { view, sync } = setup();

    view.zoomAt(100, 100, 2);

    expect(view.viewport).toEqual({ scale: 2, tx: -100, ty: -100 });
    expect(sync).toHaveBeenCalledOnce();
  });

  it('zooms unclamped without a host, and not at all without a viewport', () => {
    const { view, sync } = setup({ host: () => null });

    view.zoomAt(0, 0, 0.01);
    expect(view.viewport!.scale).toBeLessThan(0.1);

    view.viewport = null;
    view.zoomAt(0, 0, 2);
    expect(view.viewport).toBeNull();
    expect(sync).toHaveBeenCalledOnce();
  });

  it('steps around the host centre, and not at all without a host', () => {
    let host: HTMLElement | null = hostOf(800, 600);
    const { view } = setup({ host: () => host });

    view.zoomBy(2);
    expect(view.viewport).toEqual({ scale: 2, tx: -400, ty: -300 });

    host = null;
    view.zoomBy(2);
    expect(view.viewport!.scale).toBe(2);
  });

  it('zooms in on a wheel turned forward, around the pointer on the host', () => {
    const { view } = setup();
    const preventDefault = vi.fn();

    view.wheel({ clientX: 110, clientY: 120, deltaY: -100, preventDefault });

    expect(preventDefault).toHaveBeenCalled();
    expect(view.viewport!.scale).toBeGreaterThan(1);
    // (110, 120) on the page is (100, 100) on a host at (10, 20).
    expect(view.viewport!.tx).toBeCloseTo(100 * (1 - view.viewport!.scale));
  });

  it('leaves the wheel to the page without a host', () => {
    const { view } = setup({ host: () => null });
    const preventDefault = vi.fn();

    view.wheel({ clientX: 0, clientY: 0, deltaY: -100, preventDefault });

    expect(preventDefault).not.toHaveBeenCalled();
    expect(view.viewport!.scale).toBe(1);
  });
});

describe('ViewController hover', () => {
  it('reports the node under the pointer once, then its leaving', () => {
    const { view, onNodeHover, sync } = setup();

    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    view.pointerMove(pointer(105, 100, { buttons: 0 }));
    expect(onNodeHover).toHaveBeenCalledOnce();
    expect(onNodeHover).toHaveBeenLastCalledWith(7, { x: 100, y: 100 });
    expect(view.hover).toBe(7);

    view.pointerMove(pointer(400, 400, { buttons: 0 }));
    expect(onNodeHover).toHaveBeenLastCalledWith(null);
    expect(view.hover).toBeNull();
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it('tracks the hover without a hover callback', () => {
    const { view, sync } = setup({ onNodeHover: undefined });

    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    expect(view.hover).toBe(7);

    view.pointerLeave({ pointerType: 'mouse' });
    expect(view.hover).toBeNull();
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it('ignores the pointer before there is a viewport', () => {
    const { view, onNodeHover } = setup();
    view.viewport = null;

    view.pointerMove(pointer(100, 100, { buttons: 0 }));

    expect(onNodeHover).not.toHaveBeenCalled();
  });

  it('ends the hover when a mouse leaves, but not when a touch lifts', () => {
    const { view, onNodeHover } = setup();

    view.pointerLeave({ pointerType: 'mouse' });
    expect(onNodeHover).not.toHaveBeenCalled();

    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    view.pointerLeave({ pointerType: 'touch' });
    expect(view.hover).toBe(7);

    view.pointerLeave({ pointerType: 'mouse' });
    expect(onNodeHover).toHaveBeenLastCalledWith(null);
  });

  it('hits the relocated ascendancy disc first', () => {
    const disc = placedNode({ skill: 9, x: 5100, y: 5100, kind: 'ascendancyNormal', ascendancy: 'Deadeye' });
    const { view, onNodeHover } = setup({
      scene: makeScene({ nodes: [node, disc], ascendancies: [DEADEYE] }),
      activeAscendancy: 'Deadeye',
    });

    view.pointerMove(pointer(100, 100, { buttons: 0 }));

    expect(onNodeHover).toHaveBeenLastCalledWith(9, { x: 100, y: 100 });
  });
});

describe('ViewController pan and click', () => {
  it('clicks the node under a press that stays within the slop', () => {
    const { view, onNodeClick, onInteractStart } = setup();

    view.pointerDown(pointer(100, 100));
    view.pointerMove(pointer(102, 101));
    view.pointerUp(pointer(102, 101, { buttons: 0 }));

    expect(target.setPointerCapture).toHaveBeenCalledWith(1);
    expect(target.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(onInteractStart).toHaveBeenCalledOnce();
    // The jitter still pans, so the node sits where the view moved it.
    expect(onNodeClick).toHaveBeenCalledWith(7, { x: 102, y: 101 });
  });

  it('pans with a press that strays past the slop, and does not click', () => {
    const { view, onNodeClick, onNodeHover } = setup();

    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    view.pointerDown(pointer(100, 100));
    view.pointerMove(pointer(130, 110));

    expect(view.viewport).toMatchObject({ tx: 30, ty: 10 });
    expect(onNodeHover).toHaveBeenLastCalledWith(null);

    view.pointerUp(pointer(130, 110, { buttons: 0 }));
    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('clamps the pan to the tree', () => {
    const { view } = setup();

    view.pointerDown(pointer(0, 0));
    view.pointerMove(pointer(1e5, 0));

    expect(view.viewport!.tx).toBeLessThan(1e5);
  });

  it('pans without a host, unclamped', () => {
    const { view } = setup({ host: () => null });

    view.pointerDown(pointer(0, 0));
    view.pointerMove(pointer(1e5, 0));

    expect(view.viewport!.tx).toBe(1e5);
  });

  it('drops the pan once the button is found up, and hovers again', () => {
    const { view, onNodeHover } = setup();

    view.pointerDown(pointer(0, 0));
    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    expect(view.viewport).toMatchObject({ tx: 0, ty: 0 });

    view.pointerMove(pointer(100, 100, { buttons: 0 }));
    expect(onNodeHover).toHaveBeenLastCalledWith(7, { x: 100, y: 100 });
  });

  it('drops the pan when pointer capture is lost', () => {
    const { view } = setup();

    view.pointerDown(pointer(0, 0));
    view.lostCapture({ pointerId: 1 });
    view.pointerMove(pointer(50, 50));

    expect(view.viewport).toMatchObject({ tx: 0, ty: 0 });
  });

  it.each([
    ['on empty canvas', pointer(400, 400), pointer(400, 400, { buttons: 0 })],
    ['for another pointer than the press', pointer(100, 100), pointer(100, 100, { pointerId: 2, buttons: 0 })],
  ])('does not click %s', (_, down, up) => {
    const { view, onNodeClick } = setup();

    view.pointerDown(down);
    view.pointerUp(up);

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('takes a press without a click callback', () => {
    const { view } = setup({ onNodeClick: undefined });

    view.pointerDown(pointer(100, 100));

    expect(() => view.pointerUp(pointer(100, 100, { buttons: 0 }))).not.toThrow();
  });

  it('does not click without a viewport, nor on a lift with no press', () => {
    const { view, onNodeClick } = setup({ onInteractStart: undefined });

    view.pointerUp(pointer(100, 100, { buttons: 0 }));
    view.pointerDown(pointer(100, 100));
    view.viewport = null;
    view.pointerUp(pointer(100, 100, { buttons: 0 }));

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('marks the press moved on the lift itself, when no move came in between', () => {
    const { view, onNodeClick } = setup();

    view.pointerDown(pointer(100, 100));
    view.pointerUp(pointer(140, 100, { buttons: 0 }));

    expect(onNodeClick).not.toHaveBeenCalled();
  });
});

describe('ViewController pinch', () => {
  function pinched() {
    const setupResult = setup();
    const { view } = setupResult;
    view.pointerDown(pointer(100, 100, { pointerId: 1, pointerType: 'touch' }));
    view.pointerDown(pointer(200, 100, { pointerId: 2, pointerType: 'touch' }));

    return setupResult;
  }

  it('zooms by the change in spread, around the midpoint', () => {
    const { view } = pinched();

    view.pointerMove(pointer(300, 100, { pointerId: 2 }));

    expect(view.viewport).toEqual({ scale: 2, tx: -200, ty: -100 });
  });

  it('waits for a spread before zooming, so two pointers on one spot cannot divide by zero', () => {
    const { view } = setup();
    view.pointerDown(pointer(100, 100, { pointerId: 1 }));
    view.pointerDown(pointer(100, 100, { pointerId: 2 }));

    view.pointerMove(pointer(100, 100, { pointerId: 2 }));
    expect(view.viewport!.scale).toBe(1);

    view.pointerMove(pointer(200, 100, { pointerId: 2 }));
    expect(view.viewport!.scale).toBe(1);

    view.pointerMove(pointer(300, 100, { pointerId: 2 }));
    expect(view.viewport!.scale).toBe(2);
  });

  it('never clicks from a pinch', () => {
    const { view, onNodeClick } = pinched();

    view.pointerUp(pointer(200, 100, { pointerId: 2, buttons: 0 }));
    view.pointerUp(pointer(100, 100, { pointerId: 1, buttons: 0 }));

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('pans on from the finger left down when one lifts', () => {
    const { view } = pinched();

    view.pointerUp(pointer(200, 100, { pointerId: 2, buttons: 0 }));
    view.pointerMove(pointer(110, 105, { pointerId: 1 }));

    expect(view.viewport).toMatchObject({ scale: 1, tx: 10, ty: 5 });
  });

  it('ends the pinch when capture of one pointer is lost', () => {
    const { view } = pinched();

    view.lostCapture({ pointerId: 2 });
    view.pointerMove(pointer(50, 100, { pointerId: 1 }));

    expect(view.viewport!.scale).toBe(1);
  });

  it('keeps pinching through a third pointer that comes and goes', () => {
    const { view } = pinched();

    view.pointerDown(pointer(500, 500, { pointerId: 3 }));
    // Three pointers down is no pinch: the move is a pan from the third pointer's press.
    view.pointerMove(pointer(500, 500, { pointerId: 3 }));
    view.lostCapture({ pointerId: 3 });
    view.pointerMove(pointer(300, 100, { pointerId: 2 }));

    expect(view.viewport!.scale).toBe(2);
  });
});

describe('ViewController double click', () => {
  it('reports the node under a double click', () => {
    const { view, onNodeDoubleClick } = setup();

    view.doubleClick({ clientX: 400, clientY: 400, currentTarget: target });
    view.doubleClick({ clientX: 100, clientY: 100, currentTarget: target });

    expect(onNodeDoubleClick).toHaveBeenCalledOnce();
    expect(onNodeDoubleClick).toHaveBeenCalledWith(7);
  });

  it('ignores a double click without a viewport or a callback', () => {
    const { view, onNodeDoubleClick } = setup();
    view.viewport = null;
    view.doubleClick({ clientX: 100, clientY: 100, currentTarget: target });
    expect(onNodeDoubleClick).not.toHaveBeenCalled();

    const bare = setup({ onNodeDoubleClick: undefined });
    expect(() => bare.view.doubleClick({ clientX: 100, clientY: 100, currentTarget: target })).not.toThrow();
  });
});

describe('ViewController quest rewards', () => {
  const quests = makeScene({ nodes: [node], questRewards: [placedReward({ skill: 40, x: 400, y: 100 }), placedReward({ skill: 41, x: 600, y: 100 })] });
  const move = (view: ViewController, x: number): void => view.pointerMove(pointer(x, 100, { buttons: 0 }));

  it('reports a click on one apart from the nodes, and no double click', () => {
    const { view, onNodeClick, onNodeDoubleClick, onQuestRewardClick } = setup({ scene: quests });
    view.viewport = { scale: 1, tx: 5, ty: 0 };

    view.pointerDown(pointer(450, 100));
    view.pointerUp(pointer(450, 100));
    view.doubleClick({ clientX: 450, clientY: 100, currentTarget: target });

    expect(onQuestRewardClick).toHaveBeenCalledExactlyOnceWith(40, { x: 405, y: 100 });
    expect(onNodeClick).not.toHaveBeenCalled();
    expect(onNodeDoubleClick).not.toHaveBeenCalled();
  });

  it('ends the hover of a node before that of a reward starts, and the other way round', () => {
    const calls: unknown[] = [];
    const { view, sync } = setup({ scene: quests, onNodeHover: (skill) => calls.push(['node', skill]), onQuestRewardHover: (skill) => calls.push(['reward', skill]) });

    for (const x of [100, 400, 410, 600, 100, 250]) {
      move(view, x);
    }

    expect(calls).toEqual([['node', 7], ['node', null], ['reward', 40], ['reward', 41], ['reward', null], ['node', 7], ['node', null]]);
    expect(sync).toHaveBeenCalledTimes(5);
    expect(view.hover).toBeNull();
  });

  it('works without the callbacks, the hover still drawn', () => {
    const { view } = setup({ scene: quests, onNodeHover: undefined, onQuestRewardHover: undefined, onQuestRewardClick: undefined });

    move(view, 100);
    move(view, 400);
    expect(view.hover).toBe(40);
    view.pointerDown(pointer(400, 100));
    expect(() => view.pointerUp(pointer(400, 100))).not.toThrow();
    move(view, 250);
    expect(view.hover).toBeNull();
  });
});
