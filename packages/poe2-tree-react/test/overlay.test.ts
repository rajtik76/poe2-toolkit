import { describe, expect, it, vi } from 'vitest';
import type { OverlayState } from '../src/overlay.js';
import { Graphics } from './fakePixi.js';
import { DEADEYE, line, makeScene, placedNode, placedReward } from './scene.js';

vi.mock('pixi.js', () => import('./fakePixi.js'));

const { drawOverlay } = await import('../src/overlay.js');
const { DEFAULT_TREE_COLORS, EDGE_OVERLAY_CORE_WIDTH, EDGE_OVERLAY_GLOW_WIDTH } = await import('../src/sceneStyle.js');

const scene = makeScene({
  nodes: [
    placedNode({ skill: 1, x: 10, y: 20, iconSize: 40 }),
    placedNode({ skill: 2, x: 30, y: 40, kind: 'mastery' }),
    placedNode({ skill: 5, x: 5100, y: 5000, kind: 'ascendancyNormal', ascendancy: 'Deadeye', radius: 10 }),
  ],
  connections: [line(1, 2, { active: true }), line(2, 3), line(5, 6, { active: true, ascendancy: 'Deadeye' }), line(7, 8, { active: true, ascendancy: 'Pathfinder' })],
  ascendancies: [DEADEYE],
});

function draw(over: Partial<OverlayState> = {}): Graphics {
  const g = new Graphics();
  g.drawn.push(['stale']);
  const state = { scene, viewport: { scale: 2, tx: 0, ty: 0 }, hover: null, preview: null, edgeOverlays: null, activeAscendancy: undefined, colors: DEFAULT_TREE_COLORS, ...over };
  drawOverlay(g as never, state);

  return g;
}

/** The rails a drawing started, by their first point. */
function starts(g: Graphics): unknown[] {
  return g.drawn.filter(([op]) => op === 'moveTo');
}

describe('drawOverlay', () => {
  it('clears what it drew last time, and draws nothing with nothing to show', () => {
    const g = draw();

    expect(g.clears).toBe(1);
    expect(g.drawn).toEqual([]);
  });

  it('paints an edge group\'s lit rails in its colour, glow under core', () => {
    const g = draw({ edgeOverlays: [{ edges: new Set(), color: 0x111111 }, { edges: new Set(['1-2', '2-3']), color: 0x222222 }] });

    expect(starts(g)).toEqual([
      ['moveTo', 0, 0],
      ['moveTo', 0, 0],
    ]);
    expect(g.strokes).toEqual([
      { width: EDGE_OVERLAY_GLOW_WIDTH, color: 0x222222, alpha: 0.3, cap: 'round' },
      { width: EDGE_OVERLAY_CORE_WIDTH, color: 0x222222, alpha: 0.95, cap: 'round' },
    ]);
  });

  it('paints dim rails too when the group asks for them', () => {
    const g = draw({ edgeOverlays: [{ edges: new Set(['2-3']), color: 0x222222, includeInactive: true }] });

    expect(g.strokes).toHaveLength(2);
  });

  it('moves the active disc\'s rails into the hub with its nodes, and no other disc\'s', () => {
    const edgeOverlays = [{ edges: new Set(['5-6', '7-8']), color: 0x222222 }];

    expect(starts(draw({ edgeOverlays, activeAscendancy: 'Deadeye' }))).toEqual([
      ['moveTo', -5000, -5000],
      ['moveTo', -5000, -5000],
      ['moveTo', 0, 0],
      ['moveTo', 0, 0],
    ]);
  });

  it('paints an add preview\'s rails without ringing its nodes', () => {
    const g = draw({ preview: { kind: 'add', nodes: new Set([1, 2]), edges: new Set(['1-2']) } });

    expect(starts(g)).toHaveLength(2);
    expect(g.drawn.filter(([op]) => op === 'circle')).toEqual([]);
  });

  it('cuts only lit rails in a remove preview, and rings its nodes', () => {
    const g = draw({ preview: { kind: 'remove', nodes: new Set([1, 5]), edges: new Set(['1-2', '2-3']) }, activeAscendancy: 'Deadeye' });

    expect(starts(g)).toHaveLength(2);
    expect(g.drawn.filter(([op]) => op === 'circle')).toEqual([
      ['circle', 10, 20, 20 * 0.92],
      ['circle', 100, 0, 10 * 0.92],
    ]);
  });

  it('paints the rails between two nodes an add also drops', () => {
    const g = draw({ preview: { kind: 'add', nodes: new Set(), edges: new Set(), removes: new Set([1, 2, 7]) } });

    // 1-2 joins two dropped nodes; 2-3 and 7-8 have an end outside them.
    expect(starts(g)).toEqual([
      ['moveTo', 0, 0],
      ['moveTo', 0, 0],
    ]);
  });

  it('outlines the hovered node at a constant on-screen width', () => {
    const g = draw({ hover: 1 });

    expect(g.drawn).toEqual([
      ['circle', 10, 20, 20 + 3 / 2],
      ['stroke', { width: 1, color: 0xffffff }],
    ]);
  });

  it.each([
    ['a mastery', 2],
    ['an id the scene lacks', 99],
  ])('outlines nothing when hovering %s', (_, hover) => {
    expect(draw({ hover }).drawn).toEqual([]);
  });

  it('rings a hovered quest reward around its frame', () => {
    const quests = makeScene({ questRewards: [placedReward({ skill: 40, x: 50, y: 60 })] });

    expect(draw({ scene: quests, hover: 40 }).drawn).toContainEqual(['circle', 50, 60, 90 + 1.5]);
    expect(draw({ scene: quests, hover: 41 }).drawn).toEqual([]);
  });
});
