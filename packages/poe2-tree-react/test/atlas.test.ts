import type { Scene } from '@poe2-toolkit/tree-scene';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sprite, sprites } from './fakePixi.js';
import type { Container, Graphics, Mesh, Text } from './fakePixi.js';
import { line, makeScene, placedNode } from './scene.js';

vi.mock('pixi.js', () => import('./fakePixi.js'));

const { buildScene, createLayers } = await import('../src/sceneGraph.js');
const { atlasRailPasses, DEFAULT_TREE_COLORS, nodeVisual } = await import('../src/sceneStyle.js');
const { createTextureContext, imageUrls, loadFont } = await import('../src/textures.js');
const { ViewController } = await import('../src/viewController.js');
const { centreViewport, viewportForRect } = await import('../src/viewport.js');

/** A scene of the Breach tree: root 10 and node 11, with the line between them. */
function atlasScene(over: Partial<Scene> = {}): Scene {
  return {
    ...makeScene({ nodes: [placedNode({ skill: 10, frameSize: 122, allocated: true, atlasRoot: 'Breach' }), placedNode({ skill: 11, icon: 'Art/a.dds' })], connections: [line(10, 11)] }),
    atlas: {
      id: 'Breach',
      background: { x: 5, y: -700, size: 2700 },
      counter: { x: 0, y: 250, width: 498, height: 127, used: 3, max: 32 },
    },
    ...over,
  };
}

const frame = { atlas: 'a', x: 0, y: 0, w: 8, h: 8 };
const resources = { manifest: { frames: { atlasCounter: frame, 'atlasRoot:Breach': frame } }, atlases: { a: document.createElement('canvas') } };

function build(scene: Scene, over: { atlasBackground?: string; art?: boolean } = {}, tex = readyContext()): ReturnType<typeof createLayers> {
  const layers = createLayers();
  buildScene(layers, {
    scene, resources: over.art ? resources : undefined, centreSprites: undefined, atlasBackground: over.atlasBackground, atlasFont: 'Fontin',
    activeClassId: undefined, activeAscendancy: undefined, debugIds: false, colors: DEFAULT_TREE_COLORS,
  }, tex);

  return layers;
}

const children = (layer: unknown): Container[] => (layer as Container).children;

beforeEach(() => {
  sprites.length = 0;
});

/** A context whose counter font has loaded. */
function readyContext(): ReturnType<typeof createTextureContext> {
  const tex = createTextureContext();
  tex.fonts.add('Fontin');

  return tex;
}

describe('a scene of an Atlas tree', () => {
  it('draws the points counter in place of the hub, the numbers alone without the art', () => {
    const drawn = children(build(atlasScene()).centre);

    expect(drawn.map((child) => (child as Text).options)).toEqual([{ text: '3/32', style: { fontFamily: 'Fontin', fontSize: 61, fill: 0xdcdacf } }]);
    expect(drawn[0]!.position.set).toHaveBeenCalledWith(0, 250);
  });

  it('draws the background once it has loaded, under the counter', () => {
    const tex = readyContext();
    tex.images.set('/breach.png', new Image());

    const drawn = children(build(atlasScene(), { atlasBackground: '/breach.png', art: true }, tex).centre);

    expect(drawn).toHaveLength(3);
    expect((drawn[0] as Sprite).setSize).toHaveBeenCalledWith(2700, 2700);
    expect((drawn[1] as Sprite).setSize).toHaveBeenCalledWith(498, 127);
    expect(children(build(atlasScene(), { atlasBackground: '/not-yet.png', art: true }).centre)).toHaveLength(2);
  });

  it('waits for the font before it draws the numbers, whose measures Pixi would keep from the fallback', () => {
    expect(children(build(atlasScene(), {}, createTextureContext()).centre)).toEqual([]);
    expect(children(build(atlasScene(), { art: true }, createTextureContext()).centre)).toHaveLength(1);
  });

  it('loads a font once, and takes the fallback for one that fails or where there is no font set', async () => {
    const loaded = vi.fn();
    const tex = createTextureContext();
    loadFont(tex, 'Arial', loaded);
    expect([...tex.fonts]).toEqual(['Arial']);

    const load = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('offline'));
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load } });
    loadFont(tex, "'Fontin SmallCaps', serif", loaded);
    loadFont(tex, 'Fontin', loaded);
    expect(tex.fonts.size).toBe(1);
    await Promise.resolve();
    await Promise.resolve();
    loadFont(tex, 'Fontin', loaded);
    Reflect.deleteProperty(document, 'fonts');

    expect(load.mock.calls).toEqual([["16px 'Fontin SmallCaps', serif"], ['16px Fontin']]);
    expect([...tex.fonts]).toEqual(['Arial', "'Fontin SmallCaps', serif", 'Fontin']);
    expect(loaded).toHaveBeenCalledTimes(3);
  });

  it('asks for the background of an Atlas scene alone', () => {
    expect([...imageUrls(atlasScene(), undefined, '/breach.png')]).toEqual(['/breach.png']);
    expect([...imageUrls(atlasScene(), undefined)]).toEqual([]);
    expect([...imageUrls(makeScene(), undefined, '/breach.png')]).toEqual([]);
  });

  it('draws the root by its own sprite', () => {
    expect(nodeVisual(atlasScene().nodes[0]!)).toMatchObject({ icon: null, frame: { key: 'atlasRoot:Breach', tint: null } });
    expect(children(build(atlasScene(), { art: true }).nodes)[0]).toBeInstanceOf(Sprite);
  });

  it('dims an unallocated small node less than a large one', () => {
    const tint = (kind: 'normal' | 'notable', onAtlas: boolean): number | null | undefined =>
      nodeVisual(placedNode({ skill: 1, kind, icon: 'Art/a.dds' }), DEFAULT_TREE_COLORS, onAtlas)!.icon?.tint;

    expect([tint('normal', true), tint('notable', true), tint('normal', false)]).toEqual([0xb3b3b3, 0x808080, 0x808080]);
  });

  it('strokes dull twin lines, and glowing ones over them between allocated nodes', () => {
    const dull = line(1, 2);
    const lit = line(2, 3, { active: true });
    const passes = atlasRailPasses([lit, dull]);

    expect(passes.map(({ connections, width }) => [connections[0], width])).toEqual([[dull, 11], [dull, 7], [lit, 32], [lit, 11], [lit, 5]]);
    expect(atlasRailPasses([])).toEqual([]);

    const rails = build(atlasScene({ connections: [lit] })).connections as unknown as Graphics;

    expect(rails.strokes.map(({ width, alpha }) => [width, alpha])).toEqual([[32, 0.35], [11, undefined], [5, undefined]]);
  });

  it('draws the lines by the game\'s art, the lit ones on top, and strokes those it has no art of', () => {
    const drawImage = vi.fn();
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
    const cut = { atlas: 'a', x: 8, y: 0, w: 4, h: 49 };
    const withLines = { manifest: { frames: { LineConnectorNormal: cut, LineConnectorActive: cut } }, atlases: resources.atlases };
    const arc = { cx: 0, cy: 0, radius: 82, startAngle: 0, endAngle: 1, clockwise: false, orbit: 1 };
    const scene = atlasScene({ connections: [line(1, 2, { active: true }), line(2, 3), line(3, 4), line(4, 5, { kind: 'arc', arc })] });
    const tex = createTextureContext();
    const layers = createLayers();
    const draw = (): void => buildScene(layers, {
      scene, resources: withLines, centreSprites: undefined, atlasBackground: undefined, atlasFont: 'Fontin',
      activeClassId: undefined, activeAscendancy: undefined, debugIds: false, colors: DEFAULT_TREE_COLORS,
    }, tex);

    draw();
    const [unlit, lit] = children(layers.rails) as Mesh[];
    expect([unlit, lit].map((mesh) => mesh!.geometry.options.indices.length)).toEqual([12, 6]);
    expect(lit!.texture.options.source.options).toMatchObject({ autoGenerateMipmaps: true });
    expect(drawImage).toHaveBeenCalledWith(resources.atlases.a, 8, 0, 4, 49, 0, 0, 4, 49);
    // The arc alone, whose art is not there.
    expect((layers.connections as unknown as Graphics).strokes).toHaveLength(2);

    draw();
    expect(unlit!.destroy).toHaveBeenCalled();
    expect(unlit!.geometry.destroy).toHaveBeenCalledWith(true);
    expect(children(layers.rails)).toHaveLength(2);
    // The textures are made once.
    expect(drawImage).toHaveBeenCalledTimes(2);
    context.mockRestore();
  });

  it('draws the number of a picked option over the icon and the frame', () => {
    const node = placedNode({ skill: 3, kind: 'keystone', x: 7, y: 8, allocated: true, option: { number: 2, size: 100 } });
    const withNumber = { manifest: { frames: { 'atlasOption:2': frame, KeystoneFrameAllocated: frame } }, atlases: resources.atlases };
    const layers = createLayers();
    buildScene(layers, {
      scene: atlasScene({ nodes: [node] }), resources: withNumber, centreSprites: undefined, atlasBackground: undefined, atlasFont: 'Fontin',
      activeClassId: undefined, activeAscendancy: undefined, debugIds: false, colors: DEFAULT_TREE_COLORS,
    }, createTextureContext());
    const drawn = children(layers.nodes) as Sprite[];

    expect(drawn).toHaveLength(2);
    expect(drawn[1]!.setSize).toHaveBeenCalledWith(100, 100);
    expect(drawn[1]!.position.set).toHaveBeenCalledWith(7, 8);
  });

  it('frames the whole tree first, and again when another tree is shown', () => {
    const view = new ViewController();
    const show = (scene: Scene): void =>
      view.configure({
        scene, activeAscendancy: undefined, limits: { maxScale: 4, minFitFactor: 0.85, overscroll: 0.5 }, host: () => null, sync: () => {},
        onNodeClick: undefined, onNodeDoubleClick: undefined, onNodeHover: undefined, onQuestRewardClick: undefined, onQuestRewardHover: undefined, onInteractStart: undefined,
      });
    const breach = atlasScene();
    const abyss = atlasScene({ atlas: { ...breach.atlas!, id: 'Abyss' }, mainBounds: { minX: 5000, minY: 0, maxX: 6000, maxY: 500 } });

    show(breach);
    view.frame(800, 600);
    const first = view.viewport;
    expect(first).toEqual(viewportForRect(breach.mainBounds, 800, 600));

    // The same tree with another allocation keeps the view.
    show(atlasScene());
    view.frame(800, 600);
    expect(view.viewport).toBe(first);

    show(abyss);
    view.frame(800, 600);
    expect(view.viewport).toEqual(centreViewport(abyss, 800, 600));

    // Switched while hidden: framed once the host has its size back.
    show(breach);
    view.frame(0, 0);
    expect(view.viewport).toEqual(centreViewport(abyss, 800, 600));
    view.resize(800, 600);
    expect(view.viewport).toEqual(centreViewport(breach, 800, 600));
  });
});
