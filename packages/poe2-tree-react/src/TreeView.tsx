import type { Scene, Viewport, WorldRect } from '@poe2-toolkit/tree-scene';
import { Application } from 'pixi.js';
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, Ref } from 'react';
import { resolveZoomLimits, ZOOM_STEP } from './interaction.js';
import { drawOverlay } from './overlay.js';
import { ringedNodes, ringedQuestRewards } from './pulseRings.js';
import type { RenderResources } from './resources.js';
import { buildScene, createLayers } from './sceneGraph.js';
import type { SceneLayers } from './sceneGraph.js';
import { jewelHighlightStyle, LABEL_MIN_SCALE, resolveHighlightStyle, resolveTreeColors } from './sceneStyle.js';
import { createTextureContext, imageUrls, loadFont, loadImages } from './textures.js';
import type { AllocationPreview, CentreSprites, EdgeOverlay, HighlightStyle, ResolvedHighlightStyle, ResolvedTreeColors, TreeColors, ZoomLimits } from './types.js';
import { ViewController } from './viewController.js';

export type { AllocationPreview, CentreSprite, CentreSprites, EdgeOverlay, HighlightStyle, TreeColors, ZoomLimits } from './types.js';

export interface TreeViewProps {
  scene: Scene;
  resources?: RenderResources;
  activeClassId?: number;
  activeAscendancy?: string;
  /** Centre artwork (URL + source sub-rect each): `portrait` -> `ring.artRadius`, `ringStatic` -> `ring.frameRadius`, `ringActive` -> `ring.activeRadius`, rotated by the active class's `ringRotation`. */
  centreSprites?: CentreSprites;
  /**
   * URL of the background of the Atlas tree the scene shows (tree-scene's `buildAtlasScene`), tree-extractor's
   * `backgrounds`. Drawn once it has loaded; a scene of the character's tree does not read it.
   */
  atlasBackground?: string;
  /**
   * CSS font family of the Atlas' points counter. Default `serif`. The game's is Fontin SmallCaps, whose files are licensed,
   * so the page declares it: `"'Fontin SmallCaps', serif"`. The counter is drawn again once the font has loaded.
   */
  atlasFont?: string;
  onNodeClick?: (skill: number, screen: { x: number; y: number }) => void;
  onNodeDoubleClick?: (skill: number) => void;
  onInteractStart?: () => void;
  /**
   * Hover feedback: skill id (null when leaving, or once a press turns into a pan) and the hovered node's centre in
   * canvas px, to anchor UI to it.
   */
  onNodeHover?: (skill: number | null, screen?: { x: number; y: number }) => void;
  /**
   * A click on a quest reward of the ring, by its skill id: tree-core's `toggleQuestReward` takes it. It is no node, so
   * `onNodeClick` does not hear of it.
   */
  onQuestRewardClick?: (skill: number, screen: { x: number; y: number }) => void;
  /** As `onNodeHover`, for the quest rewards. */
  onQuestRewardHover?: (skill: number | null, screen?: { x: number; y: number }) => void;
  preview?: AllocationPreview | null;
  /** Edge groups painted over the base render, each in its own colour, in array order (a later group wins on a shared edge). Drawn under the rings. */
  edgeOverlays?: EdgeOverlay[] | null;
  controls?: Ref<TreeViewControls>;
  /** Off by default so the page can scroll over an embedded canvas. */
  wheelZoom?: boolean;
  /** World rect to frame. Re-frames whenever the object reference changes; `null` keeps the current view. */
  focus?: WorldRect | null;
  /** Skill ids to ring, of nodes and quest rewards. */
  highlight?: Set<number> | null;
  highlightStyle?: HighlightStyle;
  /**
   * Skill id of a socket whose jewel is picked: rings the nodes in its radius as hovering the socket does, for a touch
   * screen, where nothing hovers. A hovered jewel socket goes before it.
   */
  activeJewel?: number | null;
  colors?: TreeColors;
  debugIds?: boolean;
  zoom?: ZoomLimits;
  className?: string;
  style?: CSSProperties;
}

export interface TreeViewControls {
  zoomIn: () => void;
  zoomOut: () => void;
}

/** The Pixi application and the layers it draws, once `init` has settled. */
interface Stage {
  app: Application;
  layers: SceneLayers;
  /** The ticker runs, since some rings pulse. */
  running: boolean;
}

/** Everything a repaint reads besides the viewport and hover. */
interface DrawState {
  scene: Scene;
  highlight: Set<number> | null;
  preview: AllocationPreview | null;
  edgeOverlays: EdgeOverlay[] | null;
  activeAscendancy: string | undefined;
  colors: ResolvedTreeColors;
  highlightStyle: ResolvedHighlightStyle;
  /** The nodes in each jewel's radius less the highlighted ones, by its socket: ringed while the socket is hovered or the active one. */
  jewelNodes: ReadonlyMap<number, Set<number>>;
  jewelStyle: ResolvedHighlightStyle;
  activeJewel: number | null;
  /** The highlight animates and rings at least one node, so the ticker has to run. */
  pulsing: boolean;
}

/**
 * WebGL view over a core `Scene` (PixiJS). Pan and zoom only set the world container's transform, so nothing is
 * re-rasterised. This component owns the Pixi lifecycle and wires the parts together: `sceneGraph.ts` builds the
 * layers, `overlay.ts` and `pulseRings.ts` paint over them, `viewController.ts` turns input into a viewport.
 */
export function TreeView({
  scene,
  resources,
  activeClassId,
  activeAscendancy,
  centreSprites,
  atlasBackground,
  atlasFont = 'serif',
  onNodeClick,
  onNodeDoubleClick,
  onInteractStart,
  onNodeHover,
  onQuestRewardClick,
  onQuestRewardHover,
  preview,
  edgeOverlays,
  controls,
  wheelZoom,
  focus,
  highlight,
  highlightStyle,
  activeJewel,
  colors,
  debugIds,
  zoom,
  className,
  style,
}: TreeViewProps): React.JSX.Element {
  // Pixi gets a private <canvas> inside our stable wrapper <div>: a canvas hosts one WebGL context for
  // life, so sharing one across StrictMode's dev double-mount would inherit the torn-down context.
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [view] = useState(() => new ViewController());
  const [tex] = useState(createTextureContext);

  // Memoised on the fields, not the object, so a fresh inline literal with the same values doesn't retrigger the effects.
  const [glowAlphaTrough, glowAlphaPeak] = highlightStyle?.glowAlpha ?? [];
  const [coreAlphaTrough, coreAlphaPeak] = highlightStyle?.coreAlpha ?? [];
  const resolvedHighlightStyle = useMemo(
    () => resolveHighlightStyle(highlightStyle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      highlightStyle?.glowColor,
      highlightStyle?.coreColor,
      highlightStyle?.glowWidth,
      highlightStyle?.coreWidth,
      highlightStyle?.radius,
      highlightStyle?.pulseMs,
      highlightStyle?.pulseGrow,
      glowAlphaTrough,
      glowAlphaPeak,
      coreAlphaTrough,
      coreAlphaPeak,
    ],
  );

  // Memoised on the fields, not the object, so a fresh literal with the same values never rebuilds the scene graph.
  const resolvedColors = useMemo(
    () => resolveTreeColors(colors),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors?.weaponSet1, colors?.weaponSet2, colors?.weaponSet3, colors?.removePreview],
  );

  // A highlighted node keeps the highlight's ring alone: both have one size, so the white one would cover it.
  const jewelNodes = useMemo(
    () => new Map(scene.jewelRadii.map(({ skill, nodes }) => [skill, new Set(nodes.filter((node) => !highlight?.has(node)))])),
    [scene, highlight],
  );
  const jewelStyle = useMemo(() => jewelHighlightStyle(resolvedHighlightStyle), [resolvedHighlightStyle]);

  const draw = useMemo<DrawState>(
    () => ({
      scene,
      highlight: highlight ?? null,
      preview: preview ?? null,
      edgeOverlays: edgeOverlays ?? null,
      activeAscendancy,
      colors: resolvedColors,
      highlightStyle: resolvedHighlightStyle,
      jewelNodes,
      jewelStyle,
      activeJewel: activeJewel ?? null,
      // A set of masteries alone rings nothing, and a still ring is drawn once by `sync()`.
      pulsing:
        resolvedHighlightStyle.pulseMs > 0 &&
        ringedNodes(scene, highlight ?? null, activeAscendancy).length + ringedQuestRewards(scene, highlight ?? null).length > 0,
    }),
    [scene, highlight, preview, edgeOverlays, activeAscendancy, resolvedColors, resolvedHighlightStyle, jewelNodes, jewelStyle, activeJewel],
  );
  // The ticker and the stable callbacks read the current state here, so they never re-subscribe.
  const drawRef = useRef(draw);

  /** The nodes to ring for a jewel: those of the hovered socket, else of the active one. */
  const nodesInRadius = useCallback((): Set<number> | null => {
    const { jewelNodes, activeJewel } = drawRef.current;
    const nodesOf = (socket: number | null): Set<number> | undefined => (socket === null ? undefined : jewelNodes.get(socket));

    return nodesOf(view.hover) ?? nodesOf(activeJewel) ?? null;
  }, [view]);

  // Stable (reads refs). Cheap while the rings stay the same: the pulse then only changes their alpha.
  const paintRings = useCallback((layers: SceneLayers, viewport: Viewport) => {
    const { scene, highlight, activeAscendancy, highlightStyle, jewelStyle } = drawRef.current;
    const now = performance.now();
    layers.pulseRings.show({ scene, highlight, activeAscendancy, scale: viewport.scale, style: highlightStyle }, now);
    layers.jewelRings.show({ scene, highlight: nodesInRadius(), activeAscendancy, scale: viewport.scale, style: jewelStyle }, now);
  }, [nodesInRadius]);

  // The rings pulse: the search's, or those of a jewel. Only then does the ticker have to run.
  const isPulsing = useCallback(() => {
    const { pulsing, jewelStyle } = drawRef.current;

    return pulsing || (jewelStyle.pulseMs > 0 && (nodesInRadius()?.size ?? 0) > 0);
  }, [nodesInRadius]);

  // O(1), stable (reads refs), so panning/zooming never rebuilds the scene graph.
  const sync = useCallback(() => {
    const stage = stageRef.current;
    const viewport = view.viewport;

    if (!stage || !viewport) {
      return;
    }

    const { layers } = stage;
    layers.world.scale.set(viewport.scale);
    layers.world.position.set(viewport.tx, viewport.ty);
    drawOverlay(layers.overlay, { ...drawRef.current, viewport, hover: view.hover });
    paintRings(layers, viewport);
    // Debug labels are heavy: shown only once zoomed in far enough, otherwise the layer is skipped.
    layers.labels.visible = viewport.scale > LABEL_MIN_SCALE;

    const pulsing = isPulsing();

    if (pulsing !== stage.running) {
      stage.running = pulsing;
      stage.app[pulsing ? 'start' : 'stop']();
    }

    // The ticker is stopped while idle (render-on-demand), so every state change reaching here must paint its own frame.
    stage.app.render();
  }, [view, paintRings, isPulsing]);

  // Runs before every effect of the same commit, so the controller never sees a stale scene or callback.
  useLayoutEffect(() => {
    view.configure({
      scene,
      activeAscendancy,
      limits: resolveZoomLimits(zoom),
      host: () => containerRef.current,
      sync,
      onNodeClick,
      onNodeDoubleClick,
      onNodeHover,
      onQuestRewardClick,
      onQuestRewardHover,
      onInteractStart,
    });
  });

  const rebuild = useCallback(() => {
    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    buildScene(
      stage.layers,
      { scene, resources, centreSprites, atlasBackground, atlasFont, activeClassId, activeAscendancy, debugIds: debugIds ?? false, colors: resolvedColors },
      tex,
    );
    const container = containerRef.current!;
    view.frame(container.clientWidth, container.clientHeight);
    sync();
  }, [view, tex, scene, resources, centreSprites, atlasBackground, atlasFont, activeClassId, activeAscendancy, debugIds, resolvedColors, sync]);
  // For the Pixi init and the image loads, which outlive the render that started them.
  const rebuildRef = useRef(rebuild);

  // Stable (reads refs). The renderer and the view always take one size: CSS stretches the canvas to the host, so a
  // renderer of another size would draw the nodes away from where the hit test looks for them.
  const fit = useCallback(() => {
    const stage = stageRef.current;
    const { clientWidth: width, clientHeight: height } = containerRef.current!;

    if (!stage || width <= 0 || height <= 0) {
      return;
    }

    stage.app.renderer.resize(width, height);
    view.resize(width, height);
  }, [view]);

  useEffect(() => {
    const container = containerRef.current!;
    let disposed = false;
    const app = new Application();
    // Cleanup awaits the init promise before destroying, so a StrictMode/fast-remount cleanup never leaks the WebGL context.
    const ready = app
      .init({
        // Private canvas per Application (no `canvas` option).
        backgroundAlpha: 0,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        // CSS owns sizing: autoDensity would set explicit px and leave a gap + scrollbar.
        autoDensity: false,
        preference: 'webgl',
        width: container.clientWidth || 800,
        height: container.clientHeight || 600,
        // Render-on-demand: the ticker runs only while the highlight pulse animates, every other change paints via `sync()`.
        autoStart: false,
        // Pointer input is ours (DOM handlers + `hitTest`). Left on, pixi would hit-test the whole scene graph on every move.
        eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
      })
      .then(() => {
        // StrictMode runs this twice in dev: abandon a stale instance, its teardown is owned by the cleanup's `destroy`.
        if (disposed) {
          return;
        }

        Object.assign(app.canvas.style, { position: 'absolute', inset: '0', display: 'block', width: '100%', height: '100%' });
        container.appendChild(app.canvas);
        const layers = createLayers();
        app.stage.addChild(layers.world);
        stageRef.current = { app, layers, running: false };

        // Only the rings pulse: the rest of the overlay changes through `sync()` alone.
        app.ticker.add(() => {
          if (view.viewport && isPulsing()) {
            paintRings(layers, view.viewport);
          }
        });

        // The host may have got another size since `init` was given one, and a resize without a stage is ignored.
        fit();
        rebuildRef.current();
      });

    return () => {
      disposed = true;
      stageRef.current = null;
      // Destroy once init settles, releasing the WebGL context and canvas whether or not init had finished.
      // Not `destroy(true)`: that also releases pixi's module-level pools, whose batches another live
      // TreeView (or the StrictMode remount) may still be rendering with.
      void ready.then(() => app.destroy({ removeView: true }, { children: true }));
    };
  }, [view, paintRings, isPulsing, fit]);

  useEffect(() => {
    drawRef.current = draw;
    sync();
  }, [draw, sync]);

  useEffect(() => {
    rebuildRef.current = rebuild;
    rebuild();
  }, [rebuild]);

  useEffect(() => {
    loadImages(tex, imageUrls(scene, centreSprites, atlasBackground), () => rebuildRef.current());
  }, [tex, scene, centreSprites, atlasBackground]);

  const drawsText = scene.atlas !== undefined;

  useEffect(() => {
    if (drawsText) {
      loadFont(tex, atlasFont, () => rebuildRef.current());
    }
  }, [tex, drawsText, atlasFont]);

  // The observer reports once on `observe`, so a new scene is clamped to as well.
  useEffect(() => {
    const observer = new ResizeObserver(fit);
    observer.observe(containerRef.current!);

    return () => observer.disconnect();
  }, [fit, scene]);

  useImperativeHandle(controls, () => ({ zoomIn: () => view.zoomBy(ZOOM_STEP), zoomOut: () => view.zoomBy(1 / ZOOM_STEP) }), [view]);

  useEffect(() => {
    if (!wheelZoom) {
      return;
    }

    const container = containerRef.current!;
    const onWheel = (event: WheelEvent): void => view.wheel(event);
    container.addEventListener('wheel', onWheel, { passive: false });

    return () => container.removeEventListener('wheel', onWheel);
  }, [view, wheelZoom]);

  useEffect(() => {
    if (focus) {
      view.focus(focus);
    }
  }, [view, focus]);

  return (
    <div
      ref={containerRef}
      className={className}
      // Pixi's <canvas> is appended here. The wrapper is the stable React-owned host, so StrictMode remounts never disturb it.
      style={{ position: 'relative', overflow: 'hidden', touchAction: 'none', cursor: 'grab', width: '100%', height: '100%', background: '#000000', ...style }}
      onPointerDown={(event) => view.pointerDown(event)}
      onPointerMove={(event) => view.pointerMove(event)}
      onPointerUp={(event) => view.pointerUp(event)}
      onPointerCancel={(event) => view.pointerUp(event)}
      onPointerLeave={(event) => view.pointerLeave(event)}
      onLostPointerCapture={(event) => view.lostCapture(event)}
      onDoubleClick={(event) => view.doubleClick(event)}
    />
  );
}
