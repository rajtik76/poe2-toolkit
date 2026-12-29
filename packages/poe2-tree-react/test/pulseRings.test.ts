import type { PlacedNode, Scene } from '@poe2-toolkit/tree-scene';
import { describe, expect, it, vi } from 'vitest';

// pixi.js needs WebGL; a context here only records what was drawn into it.
class FakeGraphicsContext {
  circles: number[][] = [];
  strokes: { width: number; color: number }[] = [];
  clears = 0;
  clear(): this {
    this.clears++;
    this.circles = [];
    this.strokes = [];

    return this;
  }
  circle(...args: number[]): this {
    this.circles.push(args);

    return this;
  }
  stroke(style: { width: number; color: number }): this {
    this.strokes.push(style);

    return this;
  }
}

class FakeGraphics {
  alpha = 1;
  context = new FakeGraphicsContext();
}

class FakeContainer {
  children: FakeGraphics[] = [];
  addChild(...kids: FakeGraphics[]): void {
    this.children.push(...kids);
  }
}

vi.mock('pixi.js', () => ({ Container: FakeContainer, Graphics: FakeGraphics }));

const { PulseRings, ringedNodes } = await import('../src/pulseRings.js');
const { DEFAULT_HIGHLIGHT, highlightPulse } = await import('../src/sceneStyle.js');

function node(over: Partial<PlacedNode> & Pick<PlacedNode, 'skill'>): PlacedNode {
  return { x: 100, y: 200, kind: 'normal', icon: '', iconSize: 40, frameSize: 0, radius: 20, allocated: false, ...over };
}

const scene: Scene = {
  nodes: [
    node({ skill: 1 }),
    node({ skill: 2, x: 300, frameSize: 60 }),
    node({ skill: 3, kind: 'mastery' }),
    node({ skill: 4, x: 5100, y: 4900, kind: 'ascendancyNotable', ascendancy: 'Deadeye' }),
  ],
  connections: [],
  jewelRadii: [],
  questRewards: [{ skill: 40, x: 500, y: 200, icon: '', iconSize: 120, frameSize: 180, radius: 90, taken: false, hasChoices: false, numberSize: 100 }],
  masteryEffects: [],
  bounds: { minX: 0, minY: 0, maxX: 1000, maxY: 500 },
  mainBounds: { minX: 0, minY: 0, maxX: 1000, maxY: 500 },
  centre: {
    centre: { x: 0, y: 0 },
    innerRadius: 100,
    ring: { artRadius: 1000, activeRadius: 1100, frameRadius: 1200 },
    rim: { inner: 900, outer: 1050, socketReach: 1150, socketHalfAngle: 0.15 },
    classes: [],
    ascendancies: [
      {
        id: 'Deadeye',
        name: 'Deadeye',
        internalId: 'Ranger1',
        image: '',
        worldAnchor: { x: 5000, y: 5000 },
        size: { width: 1500, height: 1500 },
      },
    ],
  },
};
const style = { ...DEFAULT_HIGHLIGHT, pulseMs: 100 };
const cycle = 2 * Math.PI * style.pulseMs;
const gap = style.radius + style.pulseGrow;
const input = (highlight: Set<number> | null, scale = 0.5, activeAscendancy?: string) => ({ scene, highlight, activeAscendancy, scale, style });

function parts(rings: InstanceType<typeof PulseRings>): { glow: FakeGraphics; core: FakeGraphics } {
  const [glow, core] = (rings.view as unknown as FakeContainer).children;

  return { glow: glow!, core: core! };
}

describe('PulseRings', () => {
  it('draws nothing without a highlight', () => {
    const rings = new PulseRings();

    rings.show(input(null), 0);
    expect(parts(rings).glow.context.circles).toHaveLength(0);
    rings.show(input(new Set()), 0);
    expect(parts(rings).core.context.circles).toHaveLength(0);
  });

  it('rings each highlighted node the tree draws, a glow under a core, at the peak size in screen pixels', () => {
    const rings = new PulseRings();

    rings.show(input(new Set([1, 2, 3, 4])), 0);

    const { glow, core } = parts(rings);

    expect(glow.context.circles).toEqual([
      [100, 200, 20 + gap / 0.5],
      [300, 200, 30 + gap / 0.5],
    ]);
    expect(core.context.circles).toEqual(glow.context.circles);
    expect(glow.context.strokes).toEqual([{ width: style.glowWidth / 0.5, color: style.glowColor }]);
    expect(core.context.strokes).toEqual([{ width: style.coreWidth / 0.5, color: style.coreColor }]);
  });

  it('rings a highlighted quest reward around its frame', () => {
    const rings = new PulseRings();

    rings.show(input(new Set([40]), 1), 0);

    expect(parts(rings).glow.context.circles).toEqual([[500, 200, 90 + gap]]);
  });

  it('rings a node of the active ascendancy disc where the hub draws it', () => {
    const rings = new PulseRings();

    rings.show(input(new Set([4]), 1, 'Deadeye'), 0);

    expect(parts(rings).glow.context.circles).toEqual([[100, -100, 20 + gap]]);
  });

  it('pulses through glow and core alpha alone, without redrawing', () => {
    const rings = new PulseRings();
    const highlight = new Set([1]);

    rings.show(input(highlight), cycle / 4);
    const { glow, core } = parts(rings);
    const drawn = glow.context.circles;

    rings.show(input(highlight), (cycle * 3) / 4);

    expect(glow.alpha).toBe(highlightPulse(style, (cycle * 3) / 4).glowAlpha);
    expect(core.alpha).toBe(highlightPulse(style, (cycle * 3) / 4).coreAlpha);
    expect(glow.context.circles).toBe(drawn);
    expect(glow.context.clears).toBe(1);
  });

  it('redraws once what the rings show changes', () => {
    const rings = new PulseRings();
    const highlight = new Set([1]);

    rings.show(input(highlight), 0);
    rings.show(input(highlight, 1), 0);

    expect(parts(rings).glow.context.clears).toBe(2);
    expect(parts(rings).glow.context.circles).toEqual([[100, 200, 20 + gap]]);
  });
});

describe('ringedNodes', () => {
  it('keeps the highlighted nodes the tree draws, never a mastery or an ascendancy node off the active disc', () => {
    expect(ringedNodes(scene, new Set([1, 3, 4, 99]), undefined).map((ringed) => ringed.skill)).toEqual([1]);
    expect(ringedNodes(scene, new Set([1, 3, 4]), 'Deadeye').map((ringed) => ringed.skill)).toEqual([1, 4]);
  });

  it('rings nothing for a missing or empty highlight', () => {
    expect(ringedNodes(scene, null, undefined)).toEqual([]);
    expect(ringedNodes(scene, new Set(), undefined)).toEqual([]);
  });
});
