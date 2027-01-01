import type { PlacedNode, Scene } from '@poe2-toolkit/tree-scene';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SceneInput, SceneLayers } from '../src/sceneGraph.js';
import type { TextureContext } from '../src/textures.js';
import { Graphics, Sprite, sprites } from './fakePixi.js';
import type { BitmapText, Container } from './fakePixi.js';
import { DEADEYE, jewelCircle, jewelInfo, line, makeScene, placedNode, placedReward } from './scene.js';

vi.mock('pixi.js', () => import('./fakePixi.js'));

const { buildScene, createLayers } = await import('../src/sceneGraph.js');
const { DEFAULT_TREE_COLORS } = await import('../src/sceneStyle.js');
const { iconKeyFor } = await import('../src/spriteKeys.js');
const { createTextureContext } = await import('../src/textures.js');

const ICON = 'Art/2DArt/SkillIcons/passives/life.dds';
const atlas = document.createElement('canvas');

/** Resources whose manifest has every key given, all on one canvas atlas. */
function resourcesWith(...keys: string[]): SceneInput['resources'] {
  return { manifest: { frames: Object.fromEntries(keys.map((key) => [key, { atlas: 'a', x: 0, y: 0, w: 8, h: 8 }])) }, atlases: { a: atlas } };
}

function build(input: Partial<SceneInput> & { scene: Scene }, tex: TextureContext = createTextureContext(), layers: SceneLayers = createLayers()): SceneLayers {
  buildScene(
    layers,
    { resources: undefined, centreSprites: undefined, atlasBackground: undefined, atlasFont: 'serif', activeClassId: undefined, activeAscendancy: undefined, debugIds: false, colors: DEFAULT_TREE_COLORS, ...input },
    tex,
  );

  return layers;
}

function children(layer: unknown): Container[] {
  return (layer as Container).children;
}

beforeEach(() => {
  sprites.length = 0;
});

describe('createLayers', () => {
  it('stacks the layers back to front, the rings and overlay in a render group of their own', () => {
    const layers = createLayers();
    const [centre, effects, connections, rails, nodes, jewelRadii, ascendancy, group, labels] = children(layers.world);

    expect([centre, effects, connections, rails, nodes, jewelRadii, ascendancy, labels]).toEqual([layers.centre, layers.effects, layers.connections, layers.rails, layers.nodes, layers.jewelRadii, layers.ascendancy, layers.labels]);
    expect(group!.isRenderGroup).toBe(true);
    expect(group!.children).toEqual([layers.pulseRings.view, layers.jewelRings.view, layers.overlay]);
    expect(layers.labels.visible).toBe(false);
  });
});

describe('buildScene', () => {
  it('destroys what the last build drew before drawing again', () => {
    const layers = build({ scene: makeScene({ nodes: [placedNode({ skill: 1 })] }), debugIds: true });
    const before = [...children(layers.nodes), ...children(layers.labels), ...children(layers.centre)];

    build({ scene: makeScene() }, createTextureContext(), layers);

    expect(before.every((child) => child.destroy.mock.calls.length === 1)).toBe(true);
    expect(children(layers.nodes)).toHaveLength(0);
    expect((layers.connections as unknown as Graphics).clears).toBe(2);
  });

  it('draws a quest reward as its frame, the icon on it and the number of its pick, in their sizes', () => {
    const scene = makeScene({ questRewards: [placedReward({ skill: 40, x: 10, y: 20, taken: true, hasChoices: true, picked: 42, number: 2 })] });
    const resources = resourcesWith('questRewardNumber:2', 'questRewardActive:Art/Wolf', 'QuestRewardChoiceFrameAllocated');

    const drawn = children(build({ scene, resources }).nodes) as unknown as Sprite[];

    expect(drawn.map((sprite) => sprite.setSize.mock.calls[0]![0])).toEqual([180, 120, 100]);
    expect(drawn.map((sprite) => sprite.position.set.mock.calls[0])).toEqual([[10, 20], [10, 20], [10, 20]]);
  });

  it('draws a quest reward as a disc without its art, fainter when it is not taken, and labels it', () => {
    const scene = makeScene({ questRewards: [placedReward({ skill: 40, x: 10, y: 20 }), placedReward({ skill: 41, taken: true })] });
    const layers = build({ scene, debugIds: true });
    const discs = children(layers.nodes) as unknown as Graphics[];

    expect(discs[0]!.drawn).toEqual([['circle', 10, 20, 90]]);
    expect(discs.map((disc) => (disc.fills[0] as { alpha: number }).alpha)).toEqual([0.4, 1]);
    expect(children(layers.labels)).toHaveLength(2);
    // Atlases from before the quest rewards.
    expect(children(build({ scene, resources: resourcesWith('PSSkillFrame') }).nodes)).toHaveLength(2);
  });

  it('draws each mastery pattern, faded while its group is unallocated', () => {
    const effect = { skill: 1, x: 10, y: 20, size: 300, patternKey: 'Art/a', active: true };
    const scene = makeScene({ masteryEffects: [effect, { ...effect, skill: 2, active: false }, { ...effect, skill: 3, patternKey: 'Art/missing' }] });

    const drawn = children(build({ scene, resources: resourcesWith('masteryEffectActive:Art/a.png') }).effects);

    expect(drawn.map((sprite) => sprite.alpha)).toEqual([1, 0.15]);
    expect(children(build({ scene }).effects)).toHaveLength(0);
  });

  it('draws the rails along lines and arcs', () => {
    const arc = { cx: 0, cy: 0, radius: 100, startAngle: 0, endAngle: Math.PI / 2, clockwise: false, orbit: 1 };
    const scene = makeScene({ connections: [line(1, 2, { active: true }), line(2, 3, { kind: 'arc', arc })] });

    const rails = build({ scene }).connections as unknown as Graphics;

    expect(rails.drawn).toContainEqual(['moveTo', 0, 0]);
    expect(rails.drawn).toContainEqual(['lineTo', 100, 0]);
    expect(rails.drawn).toContainEqual(['moveTo', 100, 0]);
    expect(rails.drawn).toContainEqual(['arc', 0, 0, 100, 0, Math.PI / 2, false]);
  });

  it('draws an arc without its geometry as a straight rail', () => {
    const rails = build({ scene: makeScene({ connections: [line(1, 2, { kind: 'arc' })] }) }).connections as unknown as Graphics;

    expect(rails.drawn).toContainEqual(['lineTo', 100, 0]);
  });

  it('labels every node with its id in debug mode', () => {
    const scene = makeScene({ nodes: [placedNode({ skill: 41, x: 5, y: 6 })] });

    const [label] = children(build({ scene, debugIds: true }).labels);

    expect((label!.children[1] as BitmapText).options.text).toBe('41');
    expect(label!.position.set).toHaveBeenCalledWith(5, 6);
    expect(children(build({ scene }).labels)).toHaveLength(0);
  });
});

describe('buildScene jewel circles', () => {
  const art = resourcesWith('jewelRadius:Art/C1', 'jewelRadius:Art/C2', 'jewelRadius:Art/I1', 'jewelRadius:Art/I2');
  const circles = (circle: Scene['jewelRadii'][number], resources?: SceneInput['resources']): Container[] =>
    children(build({ scene: makeScene({ jewelRadii: [circle] }), resources }).jewelRadii);

  it('draws a circle as its two sprites, turned apart', () => {
    const drawn = circles(jewelCircle({ skill: 1, x: 5, y: 6 }), art) as Sprite[];

    expect(drawn.map((sprite) => sprite.rotation)).toEqual([-0.7, 0.7]);
    expect(drawn[0]!.position.set).toHaveBeenCalledWith(5, 6);
    expect(drawn[0]!.setSize).toHaveBeenCalledWith(1680, 1680);
  });

  it("puts the line of a ring's inner sprites on the inner radius", () => {
    const drawn = circles(jewelCircle({ skill: 1, radius: 798, innerRadius: 943 }), art) as Sprite[];

    expect(drawn).toHaveLength(4);
    expect(drawn[2]!.setSize.mock.calls[0]![0]).toBeCloseTo(2000);
  });

  it('outlines the edges without the art', () => {
    const shapes = (drawn: Container[]): unknown[] => (drawn[0] as Graphics).drawn.filter(([method]) => method === 'circle');

    expect(shapes(circles(jewelCircle({ skill: 1 })))).toEqual([['circle', 0, 0, 840]]);
    expect(shapes(circles(jewelCircle({ skill: 1, innerRadius: 546 }), resourcesWith()))).toEqual([['circle', 0, 0, 840], ['circle', 0, 0, 546]]);
  });
});

describe('buildScene nodes', () => {
  function nodesOf(node: PlacedNode, input: Partial<SceneInput> = {}, tex?: TextureContext): Container[] {
    return children(build({ scene: makeScene({ nodes: [node] }), ...input }, tex).nodes);
  }

  it('draws nothing for a mastery, which shows as its pattern', () => {
    expect(nodesOf(placedNode({ skill: 1, kind: 'mastery', icon: ICON }), { resources: resourcesWith(iconKeyFor('normal', ICON)!) })).toHaveLength(0);
  });

  it('draws the icon dimmed and the frame plain on an unallocated node', () => {
    const node = placedNode({ skill: 1, x: 3, y: 4, icon: ICON, iconSize: 40, frameSize: 50 });

    const [icon, frame] = nodesOf(node, { resources: resourcesWith(iconKeyFor('normal', ICON)!, 'PSSkillFrame') }) as Sprite[];

    expect(icon!.tint).toBe(0x808080);
    expect(icon!.setSize).toHaveBeenCalledWith(40, 40);
    expect(frame!.tint).toBeUndefined();
    expect(frame!.setSize).toHaveBeenCalledWith(50, 50);
  });

  it('tints the frame of an allocated weapon-set node', () => {
    const node = placedNode({ skill: 1, kind: 'notable', icon: ICON, allocated: true, weaponSet: 1 });

    const [icon, frame] = nodesOf(node, { resources: resourcesWith(iconKeyFor('notable', ICON)!, 'NotableFrameAllocated') }) as Sprite[];

    expect(icon!.tint).toBeUndefined();
    expect(frame!.tint).toBe(DEFAULT_TREE_COLORS.weaponSet[1]);
  });

  it('draws just the frame of a node with no icon', () => {
    expect(nodesOf(placedNode({ skill: 1 }), { resources: resourcesWith('PSSkillFrame') })).toHaveLength(1);
  });

  it.each([
    ['without resources', undefined],
    ['when the atlas has neither sprite', resourcesWith()],
  ])('falls back to a disc %s', (_, resources) => {
    const [disc] = nodesOf(placedNode({ skill: 1, kind: 'keystone', x: 3, y: 4, radius: 25, allocated: true }), { resources }) as Graphics[];

    expect(disc!.drawn).toEqual([['circle', 3, 4, 25]]);
    expect(disc!.fills).toEqual([{ color: 0xd9b86a, alpha: 1 }]);
  });

  it('shows a socketed jewel by its icon once loaded, and as a gem until then', () => {
    const jewel = placedNode({ skill: 1, kind: 'jewel', frameSize: 50, jewel: jewelInfo({ icon: '/ruby.png', rarity: 'RARE' }) });
    const tex = createTextureContext();

    const [, gem] = nodesOf(jewel, {}, tex) as Graphics[];
    expect(gem!.fills).toEqual([{ color: 0xe8e84a }]);

    tex.images.set('/ruby.png', document.createElement('img'));
    const [, icon] = nodesOf(jewel, {}, tex);
    expect(icon).toBeInstanceOf(Sprite);
  });

  it('shows a jewel without an icon as a gem', () => {
    const [, gem] = nodesOf(placedNode({ skill: 1, kind: 'jewel', jewel: jewelInfo() }));

    expect(gem).toBeInstanceOf(Graphics);
  });
});

describe('buildScene ascendancy disc', () => {
  const main = placedNode({ skill: 1 });
  const deadeye = placedNode({ skill: 2, x: 5100, y: 5200, kind: 'ascendancyNormal', ascendancy: 'Deadeye' });
  const other = placedNode({ skill: 3, x: 9000, y: 9000, kind: 'ascendancyNormal', ascendancy: 'Pathfinder' });
  const scene = makeScene({
    nodes: [main, deadeye, other],
    connections: [line(1, 2), line(2, 4, { ascendancy: 'Deadeye' })],
    ascendancies: [DEADEYE],
  });

  it('leaves every ascendancy node out of the main layer', () => {
    const layers = build({ scene, activeAscendancy: 'Deadeye' });

    expect(children(layers.nodes)).toHaveLength(1);
  });

  it('draws only the active disc, moved into the hub with its rails and labels', () => {
    const layers = build({ scene, activeAscendancy: 'Deadeye', debugIds: true });
    const [rails, node] = children(layers.ascendancy) as Graphics[];

    expect(layers.ascendancy.position.set).toHaveBeenCalledWith(-5000, -5000);
    expect(rails!.drawn).toContainEqual(['moveTo', 0, 0]);
    expect(children(layers.ascendancy)).toHaveLength(2);
    expect(node!.drawn).toEqual([['circle', 5100, 5200, 20]]);
    expect(children(layers.labels).map((label) => label.position.set.mock.calls[0])).toEqual([
      [0, 0],
      [100, 200],
    ]);
  });

  it('draws no disc without an active ascendancy', () => {
    expect(children(build({ scene }).ascendancy)).toHaveLength(0);
  });

  it('draws the disc rails black over the portrait and bronze on the bare canvas', () => {
    const tex = createTextureContext();
    const centreSprites = { portrait: { url: '/portrait.png' } };
    const railColour = (): unknown => (children(build({ scene, activeAscendancy: 'Deadeye', centreSprites }, tex).ascendancy)[0] as Graphics).strokes[0]!.color;

    const bare = railColour();
    tex.images.set('/portrait.png', document.createElement('img'));

    expect(railColour()).not.toBe(bare);
  });
});

describe('buildScene hub', () => {
  const witch = { classId: 3, name: 'Witch', startNode: 7, startAngle: -2, ringRotation: Math.PI / 2 - 2 };
  const ranger = { classId: 1, name: 'Ranger', startNode: 8, startAngle: 0.5, ringRotation: Math.PI / 2 + 0.5 };
  const art = { portrait: { url: '/p.png' }, ringActive: { url: '/a.png' }, ringStatic: { url: '/s.png' } };

  function loadedArt(...urls: string[]): TextureContext {
    const tex = createTextureContext();

    for (const url of urls) {
      tex.images.set(url, document.createElement('img'));
    }

    return tex;
  }

  it('draws the loaded art back to front, the active ring turned to the class', () => {
    const layers = build({ scene: makeScene({ classes: [witch] }), centreSprites: art, activeClassId: 3 }, loadedArt('/p.png', '/a.png', '/s.png'));
    const [portrait, active, frame] = children(layers.centre) as Sprite[];

    expect([portrait, active, frame].map((sprite) => sprite!.setSize.mock.calls[0])).toEqual([
      [2000, 2000],
      [2200, 2200],
      [2400, 2400],
    ]);
    expect(active!.rotation).toBe(witch.ringRotation);
  });

  it('leaves out the active ring without an active class', () => {
    const layers = build({ scene: makeScene({ classes: [witch] }), centreSprites: art }, loadedArt('/p.png', '/a.png', '/s.png'));

    expect(children(layers.centre)).toHaveLength(2);
  });

  it('outlines the frame band and a socket at each class start, the active class\'s in gold', () => {
    // A PoE1 leftover sharing the Witch's start node: one socket between them.
    const sharer = { classId: 9, name: 'Templar', startNode: 7, startAngle: -2, ringRotation: Math.PI / 2 - 2 };

    const [band, ...sockets] = children(build({ scene: makeScene({ classes: [sharer, witch, ranger] }), activeClassId: 3 }).centre) as Graphics[];

    // The ring layers' radii (1000-1200) are their sprites' half extent; the visible frame is the rim.
    expect(band!.drawn.filter(([shape]) => shape === 'circle')).toEqual([
      ['circle', 0, 0, 900],
      ['circle', 0, 0, 1050],
      ['circle', 0, 0, 100],
    ]);
    expect(sockets).toHaveLength(2);
    // Each socket is drawn around angle 0 from its own start point, so no stray line runs in from the origin.
    expect(sockets[0]!.drawn.filter(([shape]) => shape !== 'stroke')).toEqual([
      ['moveTo', 1050, 0],
      ['lineTo', 1150, 0],
      ['arc', 0, 0, 1150, 0, 0.3],
      ['arc', 0, 0, 1050, 0.3, 0, true],
    ]);
    expect(sockets[0]!.rotation).toBeCloseTo(-2 - 0.15);
    expect(sockets[1]!.rotation).toBeCloseTo(0.5 - 0.15);
    expect(sockets[0]!.strokes[0]).toMatchObject({ width: 6 });
    expect(sockets[1]!.strokes[0]).toMatchObject({ width: 2 });
  });

  it('keeps a shared socket gold whichever class comes first', () => {
    const sharer = { classId: 9, name: 'Templar', startNode: 7, startAngle: -2, ringRotation: Math.PI / 2 - 2 };

    const sockets = children(build({ scene: makeScene({ classes: [witch, sharer] }), activeClassId: 3 }).centre).slice(1) as Graphics[];

    expect(sockets).toHaveLength(1);
    expect(sockets[0]!.strokes[0]).toMatchObject({ width: 6 });
  });

  it('draws every socket plain without an active class', () => {
    const sockets = children(build({ scene: makeScene({ classes: [ranger] }) }).centre).slice(1) as Graphics[];

    expect(sockets).toHaveLength(1);
    expect(sockets[0]!.strokes[0]).toMatchObject({ width: 2 });
  });

  it('keeps the outline while the hub art has not loaded', () => {
    const [band] = children(build({ scene: makeScene({ classes: [ranger] }), centreSprites: art, activeClassId: 1 }).centre) as Graphics[];

    expect(band!.drawn[0]).toEqual(['circle', 0, 0, 900]);
  });
});
