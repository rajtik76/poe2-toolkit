import type { PlacedNode, Scene } from '@poe2-toolkit/tree-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no ResizeObserver; TreeView only uses it to trigger a resize
// render, which none of these tests exercise.
class StubResizeObserver {
  observe(): void {}
  disconnect(): void {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver = StubResizeObserver;

// jsdom never runs layout, so clientWidth/clientHeight are always 0 - TreeView treats that as "not laid out yet" and skips centring the viewport (and, with it, the first render).
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 800 });
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 });

// pixi.js needs a real WebGL context, which jsdom doesn't provide.
class FakeContainer {
  children: FakeContainer[] = [];
  isRenderGroup: boolean;
  constructor(options: { isRenderGroup?: boolean } = {}) {
    this.isRenderGroup = options.isRenderGroup ?? false;
  }
  visible = true;
  position = { set: vi.fn() };
  scale = { set: vi.fn() };
  addChild(...kids: FakeContainer[]): FakeContainer | undefined {
    this.children.push(...kids);

    return kids[0];
  }
  removeChildren(): FakeContainer[] {
    const removed = this.children;
    this.children = [];

    return removed;
  }
  destroy = vi.fn();
}

class FakeGraphicsContext {
  circles: number[][] = [];
  clear(): this {
    this.circles = [];

    return this;
  }
  circle(...args: number[]): this {
    this.circles.push(args);

    return this;
  }
  stroke(): this {
    return this;
  }
  destroy = vi.fn();
}

class FakeGraphics extends FakeContainer {
  alpha = 1;
  rotation = 0;
  context = new FakeGraphicsContext();
  /** Shapes drawn straight on the Graphics, in order: [method, ...args]. */
  drawn: (string | number)[][] = [];
  clear(): this {
    return this;
  }
  circle(...args: number[]): this {
    this.drawn.push(['circle', ...args]);

    return this;
  }
  rect(): this {
    return this;
  }
  arc(...args: number[]): this {
    this.drawn.push(['arc', ...args]);

    return this;
  }
  moveTo(...args: number[]): this {
    this.drawn.push(['moveTo', ...args]);

    return this;
  }
  lineTo(...args: number[]): this {
    this.drawn.push(['lineTo', ...args]);

    return this;
  }
  strokes: Record<string, unknown>[] = [];
  stroke(style: Record<string, unknown> = {}): this {
    this.strokes.push(style);

    return this;
  }
  fill(): this {
    return this;
  }
}

const appInstances: FakeApplication[] = [];

class FakeApplication {
  canvas = document.createElement('canvas');
  stage = new FakeContainer();
  ticker = { add: vi.fn() };
  renderer = { resize: vi.fn() };
  render = vi.fn();
  start = vi.fn();
  stop = vi.fn();
  destroy = vi.fn();
  initOptions: Record<string, unknown> | null = null;

  constructor() {
    appInstances.push(this);
  }

  async init(options: Record<string, unknown>): Promise<void> {
    this.initOptions = options;
  }
}

function latestApp(): FakeApplication | undefined {
  return appInstances.at(-1);
}

/** Every sprite TreeView made, with the texture it was given. */
const sprites: { texture: FakeTexture }[] = [];

class FakeTexture {
  constructor(public options: { source: FakeImageSource | FakeCanvasSource }) {}
}

/** jsdom has no ImageBitmap: a stand-in Pixi's image test accepts as one. */
class FakeBitmap {}

// The two source kinds with the `test` Pixi decides by: images and bitmaps, then canvases.
class FakeImageSource {
  static test = (resource: unknown): boolean => resource instanceof HTMLImageElement || resource instanceof FakeBitmap;
  constructor(public options: { resource: unknown }) {}
}

class FakeCanvasSource {
  static test = (resource: unknown): boolean => resource instanceof HTMLCanvasElement;
  constructor(public options: { resource: unknown }) {}
}

vi.mock('pixi.js', () => ({
  Application: FakeApplication,
  Container: FakeContainer,
  Graphics: FakeGraphics,
  Sprite: class extends FakeContainer {
    anchor = { set: vi.fn() };
    setSize = vi.fn();
    constructor(public texture: FakeTexture) {
      super();
      sprites.push(this);
    }
  },
  BitmapText: class extends FakeContainer {
    anchor = { set: vi.fn() };
    width = 0;
    height = 0;
  },
  Texture: FakeTexture,
  ImageSource: FakeImageSource,
  CanvasSource: FakeCanvasSource,
  Rectangle: class {
    constructor(
      public x: number,
      public y: number,
      public w: number,
      public h: number,
    ) {}
  },
}));

const { TreeView } = await import('../src/TreeView.js');
const { iconKeyFor } = await import('../src/spriteKeys.js');

function makeScene(over: { nodes?: PlacedNode[]; classes?: Scene['centre']['classes'] } = {}): Scene {
  const mainBounds = { minX: 0, minY: 0, maxX: 1000, maxY: 500 };

  return {
    nodes: over.nodes ?? [],
    connections: [],
    masteryEffects: [],
    bounds: mainBounds,
    mainBounds,
    centre: {
      centre: { x: 0, y: 0 },
      innerRadius: 100,
      ring: { artRadius: 1000, activeRadius: 1100, frameRadius: 1200 },
      rim: { inner: 900, outer: 1050, socketReach: 1150, socketHalfAngle: 0.15 },
      classes: over.classes ?? [],
      ascendancies: [],
    },
  };
}

/** A scene with node 1, which a highlight rings. */
function ringable(): Scene {
  return makeScene({ nodes: [{ skill: 1, x: 0, y: 0, kind: 'normal', icon: '', iconSize: 40, frameSize: 0, radius: 20, allocated: false }] });
}

// Flush the microtask queue so `app.init(...).then(...)` (unawaited by
// TreeView itself) settles before assertions run.
async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('TreeView render-on-demand', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    appInstances.length = 0;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('initialises the Pixi application with autoStart disabled', async () => {
    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
    });
    await flush();

    expect(latestApp()?.initOptions).toMatchObject({ autoStart: false });
  });

  it('turns off pixi pointer events, since TreeView hit-tests on its own', async () => {
    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
    });
    await flush();

    expect(latestApp()?.initOptions).toMatchObject({ eventFeatures: { move: false, globalMove: false, click: false, wheel: false } });
  });

  it('keeps the rings and the overlay in their own render group, so the pulse never rebuilds the node layers', async () => {
    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
    });
    await flush();

    const world = latestApp()?.stage.children[0];
    const groups = world?.children.filter((child) => child.isRenderGroup) ?? [];

    expect(groups).toHaveLength(1);
    expect(groups[0]?.children).toHaveLength(2);
    expect(groups[0]?.children[1]).toBeInstanceOf(FakeGraphics);
  });

  it('pulses the rings from the ticker through alpha alone, never redrawing them', async () => {
    const node: PlacedNode = { skill: 7, x: 500, y: 250, kind: 'normal', icon: '', iconSize: 40, frameSize: 0, radius: 20, allocated: false };
    // The default pulse (320 ms) peaks a quarter cycle in and troughs three quarters in.
    const peak = 320 * (Math.PI / 2);
    const now = vi.spyOn(performance, 'now').mockReturnValue(peak);

    await act(async () => {
      root.render(<TreeView scene={makeScene({ nodes: [node] })} highlight={new Set([7])} />);
    });
    await flush();

    const glow = latestApp()?.stage.children[0]?.children.find((child) => child.isRenderGroup)?.children[0]?.children[0] as FakeGraphics;
    const tick = latestApp()?.ticker.add.mock.calls[0]?.[0] as () => void;
    const drawn = glow.context.circles;

    expect(drawn).toHaveLength(1);
    expect(glow.alpha).toBeCloseTo(0.65);
    now.mockReturnValue(peak * 3);
    tick();
    expect(glow.alpha).toBeCloseTo(0.2);
    expect(glow.context.circles).toBe(drawn);
    now.mockRestore();
  });

  it('renders one frame after the initial scene build, with the ticker left stopped', async () => {
    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
    });
    await flush();

    expect(latestApp()?.render).toHaveBeenCalled();
    expect(latestApp()?.start).not.toHaveBeenCalled();
  });

  it('does not render additional frames while idle (no perpetual loop)', async () => {
    const scene = makeScene();

    await act(async () => {
      root.render(<TreeView scene={scene} />);
    });
    await flush();

    // Pin down an exact count (not just "unchanged from whatever it was") so
    // this test can't pass vacuously if mount itself stopped rendering: with
    // the fix reverted (`render` never wired up) both counts would be equal
    // at 0 and this assertion would still catch it.
    const callsAfterMount = latestApp()?.render.mock.calls.length ?? 0;
    expect(callsAfterMount).toBeGreaterThan(0);

    // Re-rendering with wholly unchanged props must not paint extra frames -
    // otherwise the fix regresses back into a per-frame loop.
    await act(async () => {
      root.render(<TreeView scene={scene} />);
    });
    await flush();

    expect(latestApp()?.render.mock.calls.length).toBe(callsAfterMount);
  });

  it('starts the ticker for a pulsing highlight that is already active on the first render', async () => {
    // Regression test: mounting directly with an active highlight raced the
    // async `app.init()` against the state-sync effect that toggles
    // start()/stop() - the toggle used to run while `appRef.current` was
    // still null, silently no-op'ing and leaving the pulse un-started.
    await act(async () => {
      root.render(<TreeView scene={ringable()} highlight={new Set([1])} />);
    });
    await flush();

    expect(latestApp()?.start).toHaveBeenCalledTimes(1);
  });

  it('starts the ticker only while a pulsing highlight is active, and stops it once cleared', async () => {
    await act(async () => {
      root.render(<TreeView scene={ringable()} />);
    });
    await flush();

    expect(latestApp()?.start).not.toHaveBeenCalled();

    await act(async () => {
      root.render(<TreeView scene={ringable()} highlight={new Set([1])} />);
    });
    await flush();

    expect(latestApp()?.start).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.render(<TreeView scene={ringable()} highlight={null} />);
    });
    await flush();

    expect(latestApp()?.stop).toHaveBeenCalled();
  });

  it('leaves the ticker stopped for a highlight that rings nothing, such as a lone mastery', async () => {
    const mastery: PlacedNode = { skill: 2, x: 0, y: 0, kind: 'mastery', icon: '', iconSize: 40, frameSize: 0, radius: 20, allocated: false };

    await act(async () => {
      root.render(<TreeView scene={makeScene({ nodes: [mastery] })} highlight={new Set([2, 99])} />);
    });
    await flush();

    expect(latestApp()?.start).not.toHaveBeenCalled();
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

  it('renders a frame when a still (non-pulsing) highlight is set, without starting the ticker', async () => {
    await act(async () => {
      root.render(<TreeView scene={makeScene()} />);
    });
    await flush();
    const callsBefore = latestApp()?.render.mock.calls.length ?? 0;

    await act(async () => {
      root.render(<TreeView scene={makeScene()} highlight={new Set([1])} highlightStyle={{ pulseMs: 0 }} />);
    });
    await flush();

    expect(latestApp()?.start).not.toHaveBeenCalled();
    expect(latestApp()?.render.mock.calls.length).toBeGreaterThan(callsBefore);
  });
});

describe('TreeView node click', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  // One node covering the whole canvas, so any press lands on it.
  const node: PlacedNode = { skill: 7, x: 500, y: 250, kind: 'normal', icon: '', iconSize: 0, frameSize: 0, radius: 100_000, allocated: false };

  beforeEach(() => {
    appInstances.length = 0;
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
  });

  async function mountWithClick(): Promise<{ onNodeClick: ReturnType<typeof vi.fn>; onNodeHover: ReturnType<typeof vi.fn>; stage: HTMLElement }> {
    const onNodeClick = vi.fn();
    const onNodeHover = vi.fn();

    await act(async () => {
      root.render(<TreeView scene={makeScene({ nodes: [node] })} onNodeClick={onNodeClick} onNodeHover={onNodeHover} />);
    });
    await flush();

    return { onNodeClick, onNodeHover, stage: container.firstElementChild as HTMLElement };
  }

  // jsdom has no PointerEvent; React reads pointerId off the native event.
  function pointer(stage: HTMLElement, type: string, x: number, y: number, buttons = 1): void {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, buttons });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    act(() => {
      stage.dispatchEvent(event);
    });
  }

  it('clicks a node despite small hand jitter spread over several moves', async () => {
    const { onNodeClick, stage } = await mountWithClick();

    pointer(stage, 'pointerdown', 400, 300);
    pointer(stage, 'pointermove', 401, 301);
    pointer(stage, 'pointermove', 403, 303);
    pointer(stage, 'pointerup', 403, 303, 0);

    expect(onNodeClick).toHaveBeenCalledWith(7, expect.any(Object));
  });

  it('still clicks when pointer capture is lost before the pointer-up', async () => {
    const { onNodeClick, stage } = await mountWithClick();

    pointer(stage, 'pointerdown', 400, 300);
    pointer(stage, 'pointermove', 402, 300, 0);
    pointer(stage, 'lostpointercapture', 402, 300, 0);
    pointer(stage, 'pointerup', 402, 300, 0);

    expect(onNodeClick).toHaveBeenCalledOnce();
  });

  it('treats a press that strays past the slop as a pan, not a click', async () => {
    const { onNodeClick, stage } = await mountWithClick();

    pointer(stage, 'pointerdown', 400, 300);
    pointer(stage, 'pointermove', 420, 300);
    pointer(stage, 'pointerup', 420, 300, 0);

    expect(onNodeClick).not.toHaveBeenCalled();
  });

  it('keeps the hover through a press until it turns into a pan', async () => {
    const { onNodeHover, stage } = await mountWithClick();

    pointer(stage, 'pointermove', 400, 300, 0);
    expect(onNodeHover).toHaveBeenLastCalledWith(7, expect.any(Object));

    pointer(stage, 'pointerdown', 400, 300);
    pointer(stage, 'pointermove', 403, 302);
    expect(onNodeHover).toHaveBeenLastCalledWith(7, expect.any(Object));

    pointer(stage, 'pointermove', 420, 300);
    expect(onNodeHover).toHaveBeenLastCalledWith(null);
    expect(onNodeHover).toHaveBeenCalledTimes(2);
  });
});

describe('TreeView hub without centre art', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    appInstances.length = 0;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('outlines the frame band and a socket at each class start, the active class\'s in gold', async () => {
    const witch = { classId: 3, name: 'Witch', startNode: 7, startAngle: -2, ringRotation: Math.PI / 2 - 2 };
    const ranger = { classId: 1, name: 'Ranger', startNode: 8, startAngle: 0.5, ringRotation: Math.PI / 2 + 0.5 };
    // A PoE1 leftover sharing the Witch's start node: one socket between them.
    const sharer = { classId: 9, name: 'Templar', startNode: 7, startAngle: -2, ringRotation: Math.PI / 2 - 2 };

    await act(async () => {
      root.render(<TreeView scene={makeScene({ classes: [sharer, witch, ranger] })} activeClassId={3} />);
    });
    await flush();

    const [band, ...sockets] = latestApp()?.stage.children[0]?.children[0]?.children as FakeGraphics[];

    // The ring layers' radii (1000-1200) are their sprites' half extent; the visible frame is the rim.
    expect(band?.drawn).toEqual([
      ['circle', 0, 0, 900],
      ['circle', 0, 0, 1050],
      ['circle', 0, 0, 100],
    ]);
    expect(sockets).toHaveLength(2);
    // Each socket is drawn around angle 0 from its own start point, so no stray line runs in from the origin.
    expect(sockets[0]?.drawn).toEqual([
      ['moveTo', 1050, 0],
      ['lineTo', 1150, 0],
      ['arc', 0, 0, 1150, 0, 0.3],
      ['arc', 0, 0, 1050, 0.3, 0, true],
    ]);
    expect(sockets[0]?.rotation).toBeCloseTo(-2 - 0.15);
    expect(sockets[1]?.rotation).toBeCloseTo(0.5 - 0.15);
    expect(sockets[0]?.strokes[0]).toMatchObject({ width: 6 });
    expect(sockets[1]?.strokes[0]).toMatchObject({ width: 2 });
  });

  it('draws every socket plain without an active class', async () => {
    const ranger = { classId: 1, name: 'Ranger', startNode: 8, startAngle: 0.5, ringRotation: Math.PI / 2 + 0.5 };

    await act(async () => {
      root.render(<TreeView scene={makeScene({ classes: [ranger] })} />);
    });
    await flush();

    const sockets = (latestApp()?.stage.children[0]?.children[0]?.children as FakeGraphics[]).slice(1);

    expect(sockets).toHaveLength(1);
    expect(sockets[0]?.strokes[0]).toMatchObject({ width: 2 });
  });

  it('keeps the outline while the hub art has not loaded', async () => {
    const ranger = { classId: 1, name: 'Ranger', startNode: 8, startAngle: 0.5, ringRotation: Math.PI / 2 + 0.5 };
    // jsdom never loads an image, the same as a slow network or a missing file.
    const sprites = { portrait: { url: '/centre/portrait-ranger.png' }, ringStatic: { url: '/centre/ring-static.png' } };

    await act(async () => {
      root.render(<TreeView scene={makeScene({ classes: [ranger] })} activeClassId={1} centreSprites={sprites} />);
    });
    await flush();

    const [band] = latestApp()?.stage.children[0]?.children[0]?.children as FakeGraphics[];

    expect(band?.drawn[0]).toEqual(['circle', 0, 0, 900]);
  });
});

describe('TreeView atlases', () => {
  const ICON = 'Art/2DArt/SkillIcons/passives/life.dds';
  const KEY = iconKeyFor('normal', ICON)!;
  const manifest = { frames: { [KEY]: { atlas: 'skills', x: 0, y: 0, w: 64, h: 64 } } };
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  /** Two nodes on the same icon, so one atlas serves both. */
  function twoNodes(): Scene {
    const node = (skill: number): PlacedNode => ({ skill, x: skill * 100, y: 0, kind: 'normal', icon: ICON, iconSize: 40, frameSize: 0, radius: 20, allocated: false });

    return makeScene({ nodes: [node(1), node(2)] });
  }

  async function renderWith(atlas: CanvasImageSource | undefined): Promise<void> {
    const atlases = atlas ? { skills: atlas } : {};

    await act(async () => {
      root.render(<TreeView scene={twoNodes()} resources={{ manifest, atlases }} />);
    });
    await flush();
  }

  beforeEach(() => {
    appInstances.length = 0;
    sprites.length = 0;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it.each([
    ['an <img>', () => document.createElement('img'), FakeImageSource],
    ['an ImageBitmap', () => new FakeBitmap() as unknown as ImageBitmap, FakeImageSource],
    ['a canvas', () => document.createElement('canvas'), FakeCanvasSource],
  ])('draws the icons from %s, one source for the atlas', async (_, atlas, kind) => {
    const image = atlas();

    await renderWith(image);

    expect(sprites).toHaveLength(2);
    expect(sprites[0]!.texture.options.source).toBeInstanceOf(kind);
    expect(sprites[0]!.texture.options.source.options.resource).toBe(image);
    // The second node reuses the texture, and with it the one source.
    expect(sprites[1]!.texture).toBe(sprites[0]!.texture);
  });

  it('says once which atlas it cannot draw from, and draws no sprite from it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await renderWith(document.createElement('video'));

    expect(sprites).toHaveLength(0);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain('atlas "skills" is a HTMLVideoElement');
  });

  it('says nothing for an atlas that was not given at all', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await renderWith(undefined);

    expect(sprites).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });
});
