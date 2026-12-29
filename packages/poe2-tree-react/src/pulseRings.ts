import { ascendancyDiscOwner } from '@poe2-toolkit/tree-scene';
import type { PlacedNode, PlacedQuestReward, Scene } from '@poe2-toolkit/tree-scene';
import { Container, Graphics } from 'pixi.js';
import type { GraphicsContext } from 'pixi.js';
import { highlightPulse, outlineBase } from './sceneStyle.js';
import type { ResolvedHighlightStyle } from './types.js';
import { nodeWorldPoint } from './viewport.js';

/** Everything the rings depend on. A change to any of it redraws them; the pulse alone never does. */
export interface PulseRingInput {
  scene: Scene;
  highlight: Set<number> | null;
  activeAscendancy: string | undefined;
  /** Viewport scale: ring gap and stroke widths are set in screen pixels. */
  scale: number;
  style: ResolvedHighlightStyle;
}

/**
 * The highlight rings, drawn once per change of what they show. The pulse only sets the glow and core alpha, which
 * pixi applies without re-tessellating. Redrawn every frame, the rings cost a full re-tessellation at the display's
 * refresh rate; cached at several sizes, the geometry pixi pools after each redraw kept growing.
 */
export class PulseRings {
  readonly view = new Container();
  private readonly glow = new Graphics();
  private readonly core = new Graphics();
  private input: PulseRingInput | null = null;

  constructor() {
    this.view.addChild(this.glow, this.core);
  }

  /** Shows the rings for `input` as they look at time `now` (ms). */
  show(input: PulseRingInput, now: number): void {
    if (!this.input || !sameInput(this.input, input)) {
      this.input = input;
      drawRings(this.glow.context, this.core.context, input);
    }

    const pulse = highlightPulse(input.style, now);
    this.glow.alpha = pulse.glowAlpha;
    this.core.alpha = pulse.coreAlpha;
  }
}

function sameInput(a: PulseRingInput, b: PulseRingInput): boolean {
  return (
    a.scene === b.scene &&
    a.highlight === b.highlight &&
    a.activeAscendancy === b.activeAscendancy &&
    a.scale === b.scale &&
    a.style === b.style
  );
}

/** The highlighted nodes that get a ring: those the tree draws, but never a mastery nor an ascendancy node off the active disc. */
export function ringedNodes(scene: Scene, highlight: Set<number> | null, activeAscendancy: string | undefined): PlacedNode[] {
  if (!highlight || highlight.size === 0) {
    return [];
  }

  const discOwner = ascendancyDiscOwner(scene, activeAscendancy);

  return scene.nodes.filter(
    (node) => highlight.has(node.skill) && node.kind !== 'mastery' && (!node.ascendancy || node.ascendancy === discOwner),
  );
}

/** The highlighted quest rewards: each gets a ring. */
export function ringedQuestRewards(scene: Scene, highlight: Set<number> | null): PlacedQuestReward[] {
  return highlight ? scene.questRewards.filter(({ skill }) => highlight.has(skill)) : [];
}

/** Glow and core apart, so the pulse can fade each through its own alpha. */
function drawRings(glow: GraphicsContext, core: GraphicsContext, input: PulseRingInput): void {
  const { scene, highlight, activeAscendancy, scale, style } = input;
  const rings = [
    ...ringedNodes(scene, highlight, activeAscendancy).map((node) => ({ ...nodeWorldPoint(scene, node, activeAscendancy), base: outlineBase(node) })),
    ...ringedQuestRewards(scene, highlight).map((reward) => ({ x: reward.x, y: reward.y, base: outlineBase(reward) })),
  ];
  const gap = (style.radius + style.pulseGrow) / scale;

  glow.clear();
  core.clear();

  if (rings.length === 0) {
    return;
  }

  for (const { x, y, base } of rings) {
    glow.circle(x, y, base + gap);
    core.circle(x, y, base + gap);
  }

  glow.stroke({ width: style.glowWidth / scale, color: style.glowColor });
  core.stroke({ width: style.coreWidth / scale, color: style.coreColor });
}
