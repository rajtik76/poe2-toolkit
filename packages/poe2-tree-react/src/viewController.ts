import { projectPoint, questRewardAt } from '@poe2-toolkit/tree-scene';
import type { Scene, Viewport, WorldRect } from '@poe2-toolkit/tree-scene';
import { isDragMotion, pinchSpread, wheelZoomFactor, zoomedViewport } from './interaction.js';
import type { ResolvedZoom } from './viewport.js';
import { centreViewport, clampViewport, hitTest, nodeScreenPoint, viewportForRect } from './viewport.js';

interface ScreenPoint {
  x: number;
  y: number;
}

/** What the controller reads on every event. TreeView hands in a fresh copy after each render. */
export interface ViewOptions {
  scene: Scene;
  activeAscendancy: string | undefined;
  limits: ResolvedZoom;
  /** The element the canvas fills; null once it is gone. */
  host: () => HTMLElement | null;
  /** Paints the current viewport and hover. */
  sync: () => void;
  onNodeClick: ((skill: number, screen: ScreenPoint) => void) | undefined;
  onNodeDoubleClick: ((skill: number) => void) | undefined;
  onNodeHover: ((skill: number | null, screen?: ScreenPoint) => void) | undefined;
  onQuestRewardClick: ((skill: number, screen: ScreenPoint) => void) | undefined;
  onQuestRewardHover: ((skill: number | null, screen?: ScreenPoint) => void) | undefined;
  onInteractStart: (() => void) | undefined;
}

/** What the pointer is over: a node, or a quest reward, which is reported apart, as it is no node of the tree. */
interface Target {
  kind: 'node' | 'questReward';
  skill: number;
  /** Its centre on screen. */
  screen: ScreenPoint;
}

/** The fields of a mouse event the controller reads, so a test can hand in a plain object. */
export interface MouseInput {
  clientX: number;
  clientY: number;
  currentTarget: Element;
}

export interface PointerInput extends MouseInput {
  pointerId: number;
  pointerType: string;
  buttons: number;
}

export interface WheelInput {
  clientX: number;
  clientY: number;
  deltaY: number;
  preventDefault: () => void;
}

/** The press a pointer-up may turn into a node click. */
interface Press {
  pointerId: number;
  x: number;
  y: number;
  moved: boolean;
}

/**
 * The view's transform and the input that drives it: pan, pinch, wheel and button zoom, hover, click and double click.
 * No React and no Pixi, so every gesture is testable with plain objects. The arithmetic lives in `interaction.ts` and
 * `viewport.ts`; this only keeps the state between events.
 */
export class ViewController {
  /** The world-to-screen transform; null until the host first has a size. */
  viewport: Viewport | null = null;
  /** The Atlas tree the viewport was set for: another one lies elsewhere in the world, so it is framed anew. */
  private framed: string | undefined;
  private hovered: Target | null = null;
  private options!: ViewOptions;
  // Last pan position of the held pointer; dropped when the button is up or capture is lost.
  private drag: ScreenPoint | null = null;
  // Kept apart from the pan so a late or lost pointer capture can't swallow the click; motion is measured from the
  // press origin, never per event.
  private press: Press | null = null;
  // Active touch/pen pointers (client coords): one pans, two pinch.
  private readonly pointers = new Map<number, ScreenPoint>();
  // Spread between the pinch pointers on the previous move.
  private pinch: number | null = null;

  /** The skill id of the hovered node or quest reward. */
  get hover(): number | null {
    return this.hovered?.skill ?? null;
  }

  configure(options: ViewOptions): void {
    this.options = options;
  }

  /** Centres the tree, unless a viewport is already set for it or the host has no width yet. */
  frame(width: number, height: number): void {
    const tree = this.options.scene.atlas?.id;

    if ((!this.viewport || this.framed !== tree) && width > 0) {
      this.viewport = centreViewport(this.options.scene, width, height);
      this.framed = tree;
    }
  }

  /** Keeps the view inside the resized host, or centres the tree: on the first size, and for another one shown while the host had none. */
  resize(width: number, height: number): void {
    if (this.viewport && this.framed === this.options.scene.atlas?.id) {
      clampViewport(this.viewport, this.options.scene, width, height, this.options.limits);
    } else {
      this.frame(width, height);
    }

    this.options.sync();
  }

  /** Frames a world rect. Ignored while the host has no size. */
  focus(rect: WorldRect): void {
    const host = this.options.host();

    if (!host || host.clientWidth <= 0 || host.clientHeight <= 0) {
      return;
    }

    this.viewport = viewportForRect(rect, host.clientWidth, host.clientHeight);
    this.framed = this.options.scene.atlas?.id;
    this.clamp(this.viewport);
    this.options.sync();
  }

  /** Zooms by `factor` around a canvas point. */
  zoomAt(px: number, py: number, factor: number): void {
    const viewport = this.viewport;

    if (!viewport) {
      return;
    }

    Object.assign(viewport, zoomedViewport(viewport, px, py, factor, this.options.limits.maxScale));
    this.clamp(viewport);
    this.options.sync();
  }

  /** Zooms by `factor` around the host's centre. */
  zoomBy(factor: number): void {
    const host = this.options.host();

    if (host) {
      this.zoomAt(host.clientWidth / 2, host.clientHeight / 2, factor);
    }
  }

  wheel(event: WheelInput): void {
    const host = this.options.host();

    if (!host) {
      return;
    }

    event.preventDefault();
    const rect = host.getBoundingClientRect();
    this.zoomAt(event.clientX - rect.left, event.clientY - rect.top, wheelZoomFactor(event.deltaY));
  }

  pointerDown(event: PointerInput): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pinched = pinchPair(this.pointers);

    if (pinched) {
      this.pinch = pinchSpread(...pinched);
      this.drag = null;
      this.press = null;
    } else {
      this.drag = { x: event.clientX, y: event.clientY };
      this.press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    }

    this.options.onInteractStart?.();
  }

  pointerMove(event: PointerInput): void {
    const viewport = this.viewport;

    if (!viewport) {
      return;
    }

    if (this.pointers.has(event.pointerId)) {
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    // A press that turns into a pan ends the hover, so the caller's hover UI goes with it.
    if (markPressMoved(this.press, event)) {
      this.setHover(null);
    }

    const pinched = pinchPair(this.pointers);

    if (pinched && this.pinch !== null) {
      this.pinchMove(event, pinched, this.pinch);

      return;
    }

    const drag = this.drag;

    if (drag && (event.buttons & 1) === 0) {
      this.drag = null;

      return;
    }

    if (drag) {
      viewport.tx += event.clientX - drag.x;
      viewport.ty += event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      // Clamp the pan so the tree can't be dragged off-screen.
      this.clamp(viewport);
      this.options.sync();

      return;
    }

    this.setHover(this.targetAt(viewport, event));
  }

  // Leaving the canvas ends the hover, or a tooltip stays pinned to the last node. Touch pointers are
  // exempt: they always "leave" on lift, which would wipe the tap-driven detail the caller just showed.
  pointerLeave(event: { pointerType: string }): void {
    if (event.pointerType !== 'touch') {
      this.setHover(null);
    }
  }

  /** Pointer up and pointer cancel alike. */
  pointerUp(event: PointerInput): void {
    event.currentTarget.releasePointerCapture(event.pointerId);
    this.pointers.delete(event.pointerId);

    // Lifting one finger of a pinch: keep panning from the other, seeded at its position so the view doesn't jump.
    if (this.pinch !== null) {
      this.pinch = null;
      // A pinch holds two pointers, and only this lift took one away: one is left.
      const [remaining] = this.pointers.values();
      this.drag = { ...remaining! };

      return;
    }

    const press = this.press;
    this.drag = null;
    this.press = null;
    markPressMoved(press, event);
    const viewport = this.viewport;

    if (!press || press.pointerId !== event.pointerId || press.moved || !viewport) {
      return;
    }

    const target = this.targetAt(viewport, event);

    if (target) {
      const { onNodeClick, onQuestRewardClick } = this.options;
      (target.kind === 'node' ? onNodeClick : onQuestRewardClick)?.(target.skill, target.screen);
    }
  }

  lostCapture(event: { pointerId: number }): void {
    this.drag = null;
    this.pointers.delete(event.pointerId);

    if (this.pointers.size < 2) {
      this.pinch = null;
    }
  }

  doubleClick(event: MouseInput): void {
    const viewport = this.viewport;
    const onNodeDoubleClick = this.options.onNodeDoubleClick;

    if (!viewport || !onNodeDoubleClick) {
      return;
    }

    const target = this.targetAt(viewport, event);

    if (target?.kind === 'node') {
      onNodeDoubleClick(target.skill);
    }
  }

  private pinchMove(event: PointerInput, [a, b]: [ScreenPoint, ScreenPoint], previous: number): void {
    const dist = pinchSpread(a, b);

    if (previous > 0 && dist > 0) {
      const rect = event.currentTarget.getBoundingClientRect();
      this.zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, dist / previous);
    }

    this.pinch = dist;
  }

  /** Reports the change of what is hovered: its own callback hears a target, and `null` when the hover leaves for nothing or for the other kind. */
  private setHover(target: Target | null): void {
    const previous = this.hovered;

    if ((target?.skill ?? null) === (previous?.skill ?? null)) {
      return;
    }

    const { onNodeHover, onQuestRewardHover, sync } = this.options;
    this.hovered = target;

    if (previous && previous.kind !== target?.kind) {
      (previous.kind === 'node' ? onNodeHover : onQuestRewardHover)?.(null);
    }

    if (target) {
      (target.kind === 'node' ? onNodeHover : onQuestRewardHover)?.(target.skill, target.screen);
    }

    sync();
  }

  private targetAt(viewport: Viewport, event: MouseInput): Target | null {
    const { scene, activeAscendancy } = this.options;
    const rect = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];
    const skill = hitTest(scene, viewport, x, y, activeAscendancy);
    const node = scene.nodes.find((candidate) => candidate.skill === skill);

    if (node) {
      return { kind: 'node', skill: node.skill, screen: nodeScreenPoint(scene, viewport, node, activeAscendancy) };
    }

    const rewardSkill = questRewardAt(scene, viewport, x, y);
    const reward = scene.questRewards.find((candidate) => candidate.skill === rewardSkill);

    return reward ? { kind: 'questReward', skill: reward.skill, screen: projectPoint(viewport, reward) } : null;
  }

  private clamp(viewport: Viewport): void {
    const host = this.options.host();

    if (host) {
      clampViewport(viewport, this.options.scene, host.clientWidth, host.clientHeight, this.options.limits);
    }
  }
}

/** The two pointers of a pinch; null unless exactly two are down. */
function pinchPair(pointers: Map<number, ScreenPoint>): [ScreenPoint, ScreenPoint] | null {
  const [a, b, extra] = pointers.values();

  return a && b && !extra ? [a, b] : null;
}

/** Flags the press as a drag once its pointer strays past the click slop; true only on the move that crosses it. */
function markPressMoved(press: Press | null, event: { pointerId: number; clientX: number; clientY: number }): boolean {
  if (!press || press.moved || press.pointerId !== event.pointerId || !isDragMotion(event.clientX - press.x, event.clientY - press.y)) {
    return false;
  }

  press.moved = true;

  return true;
}
