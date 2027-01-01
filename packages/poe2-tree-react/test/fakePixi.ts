import { vi } from 'vitest';
import type { Mock } from 'vitest';

// pixi.js needs a real WebGL context, which jsdom doesn't provide. These stand-ins record what was built and drawn.
// A test mocks pixi with this module: `vi.mock('pixi.js', () => import('./fakePixi.js'))`.

export class Container {
  children: Container[] = [];
  isRenderGroup: boolean;
  visible = true;
  alpha = 1;
  rotation = 0;
  tint: number | undefined;
  position: { set: Mock } = { set: vi.fn() };
  scale: { set: Mock } = { set: vi.fn() };
  destroy: Mock = vi.fn();

  constructor(options: { isRenderGroup?: boolean } = {}) {
    this.isRenderGroup = options.isRenderGroup ?? false;
  }

  addChild(...kids: Container[]): Container | undefined {
    this.children.push(...kids);

    return kids[0];
  }

  removeChildren(): Container[] {
    const removed = this.children;
    this.children = [];

    return removed;
  }
}

class GraphicsContext {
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
  destroy: Mock = vi.fn();
}

export class Graphics extends Container {
  context = new GraphicsContext();
  /** Shapes and paints drawn straight on the Graphics, in order: [method, ...args]. */
  drawn: unknown[][] = [];
  strokes: Record<string, unknown>[] = [];
  fills: Record<string, unknown>[] = [];
  clears = 0;
  clear(): this {
    this.clears++;
    this.drawn = [];
    this.strokes = [];

    return this;
  }
  circle(...args: number[]): this {
    this.drawn.push(['circle', ...args]);

    return this;
  }
  rect(...args: number[]): this {
    this.drawn.push(['rect', ...args]);

    return this;
  }
  arc(...args: unknown[]): this {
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
  stroke(style: Record<string, unknown> = {}): this {
    this.strokes.push(style);
    this.drawn.push(['stroke', style]);

    return this;
  }
  fill(style: Record<string, unknown> = {}): this {
    this.fills.push(style);

    return this;
  }
}

/** Every Application made, newest last. */
export const appInstances: Application[] = [];

export class Application {
  canvas = document.createElement('canvas');
  stage = new Container();
  ticker: { add: Mock } = { add: vi.fn() };
  renderer: { resize: Mock } = { resize: vi.fn() };
  render: Mock = vi.fn();
  start: Mock = vi.fn();
  stop: Mock = vi.fn();
  destroy: Mock = vi.fn();
  initOptions: Record<string, unknown> | null = null;

  constructor() {
    appInstances.push(this);
  }

  async init(options: Record<string, unknown>): Promise<void> {
    this.initOptions = options;
  }
}

export class Texture {
  constructor(public options: { source: ImageSource | CanvasSource; frame?: Rectangle }) {}
}

/** Every sprite made, with the texture it was given. */
export const sprites: Sprite[] = [];

export class Sprite extends Container {
  anchor: { set: Mock } = { set: vi.fn() };
  setSize: Mock = vi.fn();
  constructor(public texture: Texture) {
    super();
    sprites.push(this);
  }
}

export class MeshGeometry {
  destroy: Mock = vi.fn();
  constructor(public options: { positions: Float32Array; uvs: Float32Array; indices: Uint32Array }) {}
}

export class Mesh extends Container {
  geometry: MeshGeometry;
  texture: Texture;
  constructor({ geometry, texture }: { geometry: MeshGeometry; texture: Texture }) {
    super();
    this.geometry = geometry;
    this.texture = texture;
  }
}

export class BitmapText extends Container {
  anchor: { set: Mock } = { set: vi.fn() };
  width = 30;
  height = 20;
  constructor(public options: { text: string }) {
    super();
  }
}

export class Text extends Container {
  anchor: { set: Mock } = { set: vi.fn() };
  constructor(public options: { text: string; style: Record<string, unknown> }) {
    super();
  }
}

/** jsdom has no ImageBitmap: a stand-in Pixi's image test accepts as one. */
export class FakeBitmap {}

// The two source kinds with the `test` Pixi decides by: images and bitmaps, then canvases.
export class ImageSource {
  static test = (resource: unknown): boolean => resource instanceof HTMLImageElement || resource instanceof FakeBitmap;
  constructor(public options: { resource: unknown }) {}
}

export class CanvasSource {
  static test = (resource: unknown): boolean => resource instanceof HTMLCanvasElement;
  constructor(public options: { resource: unknown; autoGenerateMipmaps?: boolean }) {}
}

export class Rectangle {
  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
  ) {}
}
