import type { PlacedNode, Scene } from '@poe2-toolkit/tree-scene';
import { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TreeViewControls, TreeViewProps } from '../src/TreeView.js';
import { appInstances, Graphics, Sprite, sprites } from './fakePixi.js';
import type { Application, Container, Text } from './fakePixi.js';
import { jewelCircle, jewelInfo, makeScene, placedNode } from './scene.js';

vi.mock('pixi.js', () => import('./fakePixi.js'));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no ResizeObserver. This one records its callback, so a test can report a resize.
const observers: { callback: () => void; disconnect: ReturnType<typeof vi.fn> }[] = [];

class StubResizeObserver {
  disconnect = vi.fn();
  constructor(public callback: () => void) {
    observers.push(this);
  }
  observe(): void {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver = StubResizeObserver;

// jsdom never runs layout, so clientWidth/clientHeight are always 0 - TreeView treats that as "not laid out yet" and skips centring the viewport (and, with it, the first render).
function setHostSize(width: number, height: number): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: height });
}

const { TreeView } = await import('../src/TreeView.js');

/** A scene with node 1, which a highlight rings. */
function ringable(): Scene {
  return makeScene({ nodes: [placedNode({ skill: 1 })] });
}

function latestApp(): Application | undefined {
  return appInstances.at(-1);
}

/** The world container, whose transform is the viewport. */
function world(): Container {
  return latestApp()!.stage.children[0]!;
}

/** The scale the viewport last set on the world. */
function worldScale(): number {
  return world().scale.set.mock.calls.at(-1)![0] as number;
}

// Flush the microtask queue so `app.init(...).then(...)` (unawaited by
// TreeView itself) settles before assertions run.
async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

/** The wrapper TreeView renders, which takes the input. */
function host(): HTMLElement {
  return container.firstElementChild as HTMLElement;
}

async function mount(props: TreeViewProps): Promise<void> {
  await act(async () => {
    root.render(<TreeView {...props} />);
  });
  await flush();
}

beforeEach(() => {
  appInstances.length = 0;
  observers.length = 0;
  sprites.length = 0;
  setHostSize(800, 600);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  // jsdom has no pointer capture.
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('TreeView Pixi lifecycle', () => {
  it('sizes the application to the host and fills it with the canvas', async () => {
    setHostSize(1024, 768);
    vi.stubGlobal('devicePixelRatio', 2);

    await mount({ scene: makeScene() });

    expect(latestApp()?.initOptions).toMatchObject({ width: 1024, height: 768, resolution: 2 });
    expect(latestApp()?.canvas.parentElement).toBe(host());
    expect(latestApp()?.canvas.style).toMatchObject({ position: 'absolute', width: '100%', height: '100%' });
  });

  it('falls back to a default size and density before layout', async () => {
    setHostSize(0, 0);
    vi.stubGlobal('devicePixelRatio', 0);

    await mount({ scene: makeScene() });

    expect(latestApp()?.initOptions).toMatchObject({ width: 800, height: 600, resolution: 1 });
  });

  it('initialises the Pixi application with autoStart disabled', async () => {
    await mount({ scene: makeScene() });

    expect(latestApp()?.initOptions).toMatchObject({ autoStart: false });
  });

  it('turns off pixi pointer events, since TreeView hit-tests on its own', async () => {
    await mount({ scene: makeScene() });

    expect(latestApp()?.initOptions).toMatchObject({ eventFeatures: { move: false, globalMove: false, click: false, wheel: false } });
  });

  it('abandons an application unmounted before its init settled, and destroys it once it has', async () => {
    act(() => {
      root.render(<TreeView scene={makeScene()} />);
    });
    act(() => root.unmount());
    await flush();

    expect(latestApp()?.stage.children).toHaveLength(0);
    expect(latestApp()?.canvas.parentElement).toBeNull();
    expect(latestApp()?.destroy).toHaveBeenCalledOnce();
    root = createRoot(container);
  });

  it('tears down without releasing pixi global pools another live tree still uses', async () => {
    // Pixi's batch pool is module-level, shared by every Application on the page. `releaseGlobalResources`
    // (implied by `destroy(true)`) destroys batches a surviving tree still renders with, so its next
    // instruction rebuild throws "Cannot read properties of null (reading 'clear')".
    const other = document.createElement('div');
    document.body.appendChild(other);
    const otherRoot = createRoot(other);

    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
      otherRoot.render(<TreeView scene={makeScene()} />);
    });
    await flush();
    const [first] = appInstances;

    act(() => otherRoot.unmount());
    other.remove();
    await flush();

    const destroyed = appInstances.filter((app) => app !== first && app.destroy.mock.calls.length > 0);
    expect(destroyed).toHaveLength(1);
    const [rendererOptions] = destroyed[0]!.destroy.mock.calls[0]!;
    expect(rendererOptions).not.toBe(true);
    expect(rendererOptions).toMatchObject({ removeView: true });
    expect(rendererOptions).not.toHaveProperty('releaseGlobalResources', true);
    expect(first!.destroy).not.toHaveBeenCalled();
  });
});

describe('TreeView on an Atlas tree', () => {
  it('draws the counter in a serif face, and again in the one the page declares once it has loaded', async () => {
    const load = vi.fn().mockResolvedValue([]);
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load } });
    const atlas = { id: 'Breach', background: { x: 0, y: 0, size: 2700 }, counter: { x: 0, y: 250, width: 498, height: 127, used: 0, max: 32 } };
    const scene = { ...makeScene(), atlas };
    const counter = (): Text => world().children[0]!.children[0] as Text;

    await mount({ scene });
    expect(counter().options.style).toMatchObject({ fontFamily: 'serif' });

    await mount({ scene, atlasFont: 'Fontin' });
    Reflect.deleteProperty(document, 'fonts');

    expect(counter().options).toMatchObject({ text: '0/32', style: { fontFamily: 'Fontin' } });
    expect(load.mock.calls).toEqual([['16px serif'], ['16px Fontin']]);
  });
});

describe('TreeView render-on-demand', () => {
  it('keeps the rings and the overlay in their own render group, so the pulse never rebuilds the node layers', async () => {
    await mount({ scene: makeScene() });

    const groups = world().children.filter((child) => child.isRenderGroup);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.children).toHaveLength(3);
    expect(groups[0]?.children[2]).toBeInstanceOf(Graphics);
  });

  it('pulses the rings from the ticker through alpha alone, never redrawing them', async () => {
    const node: PlacedNode = placedNode({ skill: 7, x: 500, y: 250 });
    // The default pulse (320 ms) peaks a quarter cycle in and troughs three quarters in.
    const peak = 320 * (Math.PI / 2);
    const now = vi.spyOn(performance, 'now').mockReturnValue(peak);

    await mount({ scene: makeScene({ nodes: [node] }), highlight: new Set([7]) });

    const glow = world().children.find((child) => child.isRenderGroup)?.children[0]?.children[0] as Graphics;
    const tick = latestApp()?.ticker.add.mock.calls[0]?.[0] as () => void;
    const drawn = glow.context.circles;

    expect(drawn).toHaveLength(1);
    expect(glow.alpha).toBeCloseTo(0.65);
    now.mockReturnValue(peak * 3);
    tick();
    expect(glow.alpha).toBeCloseTo(0.2);
    expect(glow.context.circles).toBe(drawn);
  });

  it('leaves the rings be on a tick once the pulse has stopped, or before there is a view', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    setHostSize(0, 0);
    await mount({ scene: ringable(), highlight: new Set([1]) });
    const glow = world().children.find((child) => child.isRenderGroup)?.children[0]?.children[0] as Graphics;
    const tick = latestApp()?.ticker.add.mock.calls[0]?.[0] as () => void;

    // No size, so no viewport yet: nothing to pulse.
    tick();
    expect(glow.context.circles).toHaveLength(0);

    setHostSize(800, 600);
    act(() => observers.at(-1)!.callback());
    await mount({ scene: ringable(), highlight: null });
    const alpha = glow.alpha;
    now.mockReturnValue(1000);

    tick();
    expect(glow.alpha).toBe(alpha);
  });

  it('renders one frame after the initial scene build, with the ticker left stopped', async () => {
    await mount({ scene: makeScene() });

    expect(latestApp()?.render).toHaveBeenCalled();
    expect(latestApp()?.start).not.toHaveBeenCalled();
  });

  it('does not render additional frames while idle (no perpetual loop)', async () => {
    const scene = makeScene();

    await mount({ scene });

    // Pin down an exact count (not just "unchanged from whatever it was") so
    // this test can't pass vacuously if mount itself stopped rendering.
    const callsAfterMount = latestApp()?.render.mock.calls.length ?? 0;
    expect(callsAfterMount).toBeGreaterThan(0);

    // Re-rendering with wholly unchanged props must not paint extra frames -
    // otherwise the fix regresses back into a per-frame loop.
    await mount({ scene });

    expect(latestApp()?.render.mock.calls.length).toBe(callsAfterMount);
  });

  it('starts the ticker for a pulsing highlight that is already active on the first render', async () => {
    // Regression test: mounting directly with an active highlight raced the
    // async `app.init()` against the state-sync effect that toggles
    // start()/stop() - the toggle used to run while there was no app yet,
    // silently no-op'ing and leaving the pulse un-started.
    await mount({ scene: ringable(), highlight: new Set([1]) });

    expect(latestApp()?.start).toHaveBeenCalledTimes(1);
  });

  it('starts the ticker only while a pulsing highlight is active, and stops it once cleared', async () => {
    await mount({ scene: ringable() });
    expect(latestApp()?.start).not.toHaveBeenCalled();

    await mount({ scene: ringable(), highlight: new Set([1]) });
    expect(latestApp()?.start).toHaveBeenCalledTimes(1);

    await mount({ scene: ringable(), highlight: null });
    expect(latestApp()?.stop).toHaveBeenCalled();
  });

  it('leaves the ticker stopped for a highlight that rings nothing, such as a lone mastery', async () => {
    await mount({ scene: makeScene({ nodes: [placedNode({ skill: 2, kind: 'mastery' })] }), highlight: new Set([2, 99]) });

    expect(latestApp()?.start).not.toHaveBeenCalled();
  });

  it('renders a frame when a still (non-pulsing) highlight is set, without starting the ticker', async () => {
    await mount({ scene: makeScene() });
    const callsBefore = latestApp()?.render.mock.calls.length ?? 0;

    await mount({ scene: makeScene(), highlight: new Set([1]), highlightStyle: { pulseMs: 0 } });

    expect(latestApp()?.start).not.toHaveBeenCalled();
    expect(latestApp()?.render.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('shows the debug ids only once zoomed in far enough', async () => {
    const controls = createRef<TreeViewControls>();
    await mount({ scene: makeScene({ nodes: [placedNode({ skill: 1 })] }), debugIds: true, controls });
    const labels = world().children.at(-1)!;

    // The first frame shows the whole tree, below the 0.35 the labels need.
    expect(worldScale()).toBeLessThan(0.35);
    expect(labels.visible).toBe(false);

    act(() => controls.current!.zoomIn());

    expect(worldScale()).toBeGreaterThan(0.35);
    expect(labels.visible).toBe(true);
  });
});

describe('TreeView view changes', () => {
  it('resizes the renderer to the host and keeps the view inside it', async () => {
    await mount({ scene: makeScene() });
    const app = latestApp()!;
    const renders = app.render.mock.calls.length;

    setHostSize(400, 300);
    act(() => observers.at(-1)!.callback());

    expect(app.renderer.resize).toHaveBeenCalledWith(400, 300);
    expect(app.render.mock.calls.length).toBeGreaterThan(renders);
  });

  it('centres the tree on the first size the host reports', async () => {
    setHostSize(0, 0);
    await mount({ scene: makeScene() });
    expect(latestApp()?.render).not.toHaveBeenCalled();

    setHostSize(800, 600);
    act(() => observers.at(-1)!.callback());

    expect(latestApp()?.render).toHaveBeenCalled();
  });

  it('takes the size the host got while the application was starting, before the first frame', async () => {
    act(() => {
      root.render(<TreeView scene={makeScene()} />);
    });
    const app = latestApp()!;
    expect(app.initOptions).toMatchObject({ width: 800, height: 600 });

    setHostSize(800, 1200);
    observers.at(-1)!.callback();
    expect(app.renderer.resize).not.toHaveBeenCalled();
    await flush();

    expect(app.renderer.resize).toHaveBeenCalledWith(800, 1200);
    expect(app.renderer.resize.mock.invocationCallOrder[0]).toBeLessThan(app.render.mock.invocationCallOrder[0]!);
  });

  it('ignores a resize to no size', async () => {
    await mount({ scene: makeScene() });
    const { resize } = latestApp()!.renderer;
    resize.mockClear();

    setHostSize(0, 0);
    observers.at(-1)!.callback();

    expect(resize).not.toHaveBeenCalled();
  });

  it('stops observing the host on unmount', async () => {
    await mount({ scene: makeScene() });

    act(() => root.unmount());

    expect(observers.at(-1)!.disconnect).toHaveBeenCalled();
    root = createRoot(container);
  });

  it('zooms in and out through the controls', async () => {
    const controls = createRef<TreeViewControls>();
    await mount({ scene: makeScene(), controls, zoom: { minFitFactor: 0.1 } });
    const fit = worldScale();

    act(() => controls.current!.zoomIn());
    expect(worldScale()).toBeCloseTo(fit * 1.3);

    act(() => controls.current!.zoomOut());
    expect(worldScale()).toBeCloseTo(fit);
  });

  it('zooms by wheel only when asked to, leaving the page scroll alone otherwise', async () => {
    const wheel = (): WheelEvent => {
      const event = new WheelEvent('wheel', { deltaY: -100, clientX: 400, clientY: 300, cancelable: true });
      act(() => {
        host().dispatchEvent(event);
      });

      return event;
    };

    await mount({ scene: makeScene() });
    const fit = worldScale();
    expect(wheel().defaultPrevented).toBe(false);

    await mount({ scene: makeScene(), wheelZoom: true });
    expect(wheel().defaultPrevented).toBe(true);
    expect(worldScale()).toBeGreaterThan(fit);

    await mount({ scene: makeScene(), wheelZoom: false });
    expect(wheel().defaultPrevented).toBe(false);
  });

  it('frames a focus rect whenever a new one comes in', async () => {
    await mount({ scene: makeScene() });
    const fit = worldScale();

    await mount({ scene: makeScene(), focus: { minX: 0, minY: 0, maxX: 100, maxY: 100 } });

    expect(worldScale()).toBeGreaterThan(fit);
  });

  it('rebuilds with each hub and jewel image as it loads', async () => {
    const made: { src: string; onload: () => void }[] = [];
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        onload = (): void => undefined;
        constructor() {
          made.push(this);
        }
      },
    );
    const scene = makeScene({ nodes: [placedNode({ skill: 1, kind: 'jewel', jewel: jewelInfo({ icon: '/ruby.png' }) })] });

    await mount({ scene, centreSprites: { portrait: { url: '/portrait.png' } } });
    expect(made.map((image) => image.src)).toEqual(['/portrait.png', '/ruby.png']);
    expect(sprites).toHaveLength(0);

    act(() => made[0]!.onload());
    expect(world().children[0]!.children).toEqual([expect.any(Sprite)]);

    act(() => made[1]!.onload());
    // The jewel's node layer: its fallback disc, then its icon.
    expect(world().children[3]!.children).toEqual([expect.any(Graphics), expect.any(Sprite)]);
  });
});

describe('TreeView input', () => {
  // One node covering the whole canvas, so any press lands on it.
  const node = placedNode({ skill: 7, x: 500, y: 250, iconSize: 0, radius: 100_000 });

  async function mountWithCallbacks() {
    const callbacks = { onNodeClick: vi.fn(), onNodeHover: vi.fn(), onNodeDoubleClick: vi.fn(), onInteractStart: vi.fn() };
    await mount({ scene: makeScene({ nodes: [node] }), ...callbacks });

    return callbacks;
  }

  // jsdom has no PointerEvent; React reads pointerId off the native event.
  function pointer(type: string, x: number, y: number, buttons = 1, init: MouseEventInit = {}): void {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, buttons, ...init });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    act(() => {
      host().dispatchEvent(event);
    });
  }

  it('clicks a node despite small hand jitter spread over several moves', async () => {
    const { onNodeClick, onInteractStart } = await mountWithCallbacks();

    pointer('pointerdown', 400, 300);
    pointer('pointermove', 401, 301);
    pointer('pointermove', 403, 303);
    pointer('pointerup', 403, 303, 0);

    expect(onInteractStart).toHaveBeenCalledOnce();
    expect(onNodeClick).toHaveBeenCalledWith(7, expect.any(Object));
  });

  it('still clicks when pointer capture is lost before the pointer-up', async () => {
    const { onNodeClick } = await mountWithCallbacks();

    pointer('pointerdown', 400, 300);
    pointer('pointermove', 402, 300, 0);
    pointer('lostpointercapture', 402, 300, 0);
    pointer('pointerup', 402, 300, 0);

    expect(onNodeClick).toHaveBeenCalledOnce();
  });

  it('treats a press that strays past the slop as a pan, not a click', async () => {
    const { onNodeClick } = await mountWithCallbacks();

    pointer('pointerdown', 400, 300);
    pointer('pointermove', 420, 300);
    pointer('pointerup', 420, 300, 0);

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('never clicks from a cancelled press', async () => {
    const { onNodeClick } = await mountWithCallbacks();

    pointer('pointerdown', 400, 300);
    pointer('pointercancel', 420, 300, 0);
    pointer('pointerup', 400, 300, 0);

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('keeps the hover through a press until it turns into a pan', async () => {
    const { onNodeHover } = await mountWithCallbacks();

    pointer('pointermove', 400, 300, 0);
    expect(onNodeHover).toHaveBeenLastCalledWith(7, expect.any(Object));

    pointer('pointerdown', 400, 300);
    pointer('pointermove', 403, 302);
    expect(onNodeHover).toHaveBeenLastCalledWith(7, expect.any(Object));

    pointer('pointermove', 420, 300);
    expect(onNodeHover).toHaveBeenLastCalledWith(null);
    expect(onNodeHover).toHaveBeenCalledTimes(2);
  });

  it('ends the hover when the pointer leaves the canvas', async () => {
    const { onNodeHover } = await mountWithCallbacks();

    pointer('pointermove', 400, 300, 0);
    pointer('pointerout', 400, 300, 0, { relatedTarget: document.body });

    expect(onNodeHover).toHaveBeenLastCalledWith(null);
  });

  it("pulses white rings around the nodes in a jewel's radius, only while its socket is hovered", async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(320 * (Math.PI / 2));
    // Node 8 is inside the jewel's circle, node 9 is not.
    const scene = makeScene({
      nodes: [node, placedNode({ skill: 8, x: 5000, y: 0 }), placedNode({ skill: 9, x: 6000, y: 0 })],
      jewelRadii: [jewelCircle({ skill: 7, nodes: [8] })],
    });
    await mount({ scene });
    const app = latestApp()!;
    const glow = world().children.find((child) => child.isRenderGroup)!.children[1]!.children[0] as Graphics;
    const tick = app.ticker.add.mock.calls[0]![0] as () => void;

    expect(glow.context.circles).toHaveLength(0);
    expect(app.start).not.toHaveBeenCalled();

    pointer('pointermove', 400, 300, 0);
    const drawn = glow.context.circles;

    expect(drawn).toEqual([[5000, 0, expect.any(Number)]]);
    expect(app.start).toHaveBeenCalledTimes(1);
    expect(glow.alpha).toBeCloseTo(0.65);

    // A tick changes the alpha alone, as for the search's rings.
    now.mockReturnValue(320 * (Math.PI / 2) * 3);
    tick();
    expect(glow.alpha).toBeCloseTo(0.2);
    expect(glow.context.circles).toBe(drawn);

    pointer('pointerout', 400, 300, 0, { relatedTarget: document.body });
    expect(glow.context.circles).toHaveLength(0);
    expect(app.stop).toHaveBeenCalledTimes(1);
  });

  it("rings the nodes of the active jewel without a hover, a hovered jewel's before them, and stops with neither", async () => {
    const scene = makeScene({
      nodes: [node, placedNode({ skill: 8, x: 5000, y: 0 }), placedNode({ skill: 9, x: 6000, y: 0 })],
      jewelRadii: [jewelCircle({ skill: 7, nodes: [8] }), jewelCircle({ skill: 70, nodes: [9] })],
    });
    await mount({ scene });
    const app = latestApp()!;
    const glow = world().children.find((child) => child.isRenderGroup)!.children[1]!.children[0] as Graphics;
    const ringed = () => glow.context.circles.map(([x]) => x);

    expect(app.start).not.toHaveBeenCalled();

    await mount({ scene, activeJewel: 70 });
    expect(ringed()).toEqual([6000]);
    expect(app.start).toHaveBeenCalledTimes(1);

    pointer('pointermove', 400, 300, 0);
    expect(ringed()).toEqual([5000]);
    pointer('pointerout', 400, 300, 0, { relatedTarget: document.body });
    expect(ringed()).toEqual([6000]);
    expect(app.stop).not.toHaveBeenCalled();

    // A socket without a circle rings nothing, as none does.
    await mount({ scene, activeJewel: 8 });
    expect(ringed()).toEqual([]);
    expect(app.stop).toHaveBeenCalledTimes(1);

    await mount({ scene, activeJewel: 70 });
    await mount({ scene, activeJewel: null });
    expect(ringed()).toEqual([]);
    expect(app.stop).toHaveBeenCalledTimes(2);
  });

  it("leaves a highlighted node in a jewel's radius to the highlight's ring", async () => {
    const scene = makeScene({
      nodes: [node, placedNode({ skill: 8, x: 5000, y: 0 }), placedNode({ skill: 9, x: 6000, y: 0 })],
      jewelRadii: [jewelCircle({ skill: 7, nodes: [8, 9] })],
    });
    await mount({ scene, activeJewel: 7, highlight: new Set([8]) });
    const rings = world().children.find((child) => child.isRenderGroup)!.children;
    const ringed = (index: number) => (rings[index]!.children[0] as Graphics).context.circles.map(([x]) => x);

    expect(ringed(0)).toEqual([5000]);
    expect(ringed(1)).toEqual([6000]);

    await mount({ scene, activeJewel: 7, highlight: null });
    expect(ringed(1)).toEqual([5000, 6000]);
  });

  it("keeps the ticker stopped for a jewel's rings that do not pulse", async () => {
    const scene = makeScene({ nodes: [node], jewelRadii: [jewelCircle({ skill: 7, nodes: [7] })] });
    await mount({ scene, highlightStyle: { pulseMs: 0 } });

    pointer('pointermove', 400, 300, 0);

    expect(latestApp()!.start).not.toHaveBeenCalled();
  });

  it('reports a double-clicked node', async () => {
    const { onNodeDoubleClick } = await mountWithCallbacks();

    pointer('dblclick', 400, 300, 0);

    expect(onNodeDoubleClick).toHaveBeenCalledWith(7);
  });
});
