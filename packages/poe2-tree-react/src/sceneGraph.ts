import { ascendancyDiscOwner, ascendancyOffset } from '@poe2-toolkit/tree-scene';
import type { ClassAnchor, HubRim, PlacedAtlas, Point, Scene } from '@poe2-toolkit/tree-scene';
import { BitmapText, Container, Graphics, Mesh, MeshGeometry, Text } from 'pixi.js';
import { PulseRings } from './pulseRings.js';
import { railGeometry } from './railGeometry.js';
import type { RenderResources } from './resources.js';
import { atlasRailPasses, jewelRadiusSprites, nodeVisual, questRewardVisual, railPasses } from './sceneStyle.js';
import type { RailPass } from './sceneStyle.js';
import { arcConnectorKeyFor, ATLAS_COUNTER_KEY, atlasOptionKeyFor, effectKeyFor, lineConnectorKeyFor } from './spriteKeys.js';
import { atlasSprite, centreSprite, railTexture, urlSprite } from './textures.js';
import type { TextureContext } from './textures.js';
import type { CentreSprites, ResolvedTreeColors } from './types.js';

/** The world container and its layers, back to front. Pan and zoom transform `world` alone. */
export interface SceneLayers {
  world: Container;
  centre: Container;
  effects: Container;
  connections: Graphics;
  /** The lines drawn by the game's art: an Atlas tree's. */
  rails: Container<Mesh>;
  nodes: Container;
  /** The jewels' circles: still sprites, over the nodes as in the game. */
  jewelRadii: Container;
  ascendancy: Container;
  pulseRings: PulseRings;
  /** Rings around the nodes in the hovered jewel's radius. */
  jewelRings: PulseRings;
  overlay: Graphics;
  /** Debug node ids, hidden until zoomed in far enough. */
  labels: Container;
}

export function createLayers(): SceneLayers {
  const layers: SceneLayers = {
    world: new Container(),
    centre: new Container(),
    effects: new Container(),
    connections: new Graphics(),
    rails: new Container<Mesh>(),
    nodes: new Container(),
    jewelRadii: new Container(),
    ascendancy: new Container(),
    pulseRings: new PulseRings(),
    jewelRings: new PulseRings(),
    overlay: new Graphics(),
    labels: new Container(),
  };
  // Redrawing a Graphics makes pixi rebuild the instructions of its whole render group. Their own group
  // keeps the per-frame highlight pulse and the hover ring from rebuilding every node sprite and label with them.
  const overlayGroup = new Container({ isRenderGroup: true });
  overlayGroup.addChild(layers.pulseRings.view, layers.jewelRings.view, layers.overlay);
  layers.labels.visible = false;
  layers.world.addChild(layers.centre, layers.effects, layers.connections, layers.rails, layers.nodes, layers.jewelRadii, layers.ascendancy, overlayGroup, layers.labels);

  return layers;
}

/** What the scene graph is built from. */
export interface SceneInput {
  scene: Scene;
  resources: RenderResources | undefined;
  centreSprites: CentreSprites | undefined;
  /** URL of the background, for a scene of one of the Atlas' trees. */
  atlasBackground: string | undefined;
  /** CSS font family of the Atlas' points counter. */
  atlasFont: string;
  activeClassId: number | undefined;
  activeAscendancy: string | undefined;
  debugIds: boolean;
  colors: ResolvedTreeColors;
}

/** Empties the layers and fills them again from `input`. The overlay and the rings are drawn apart, on every view change. */
export function buildScene(layers: SceneLayers, input: SceneInput, tex: TextureContext): void {
  const { scene, resources, debugIds, colors } = input;

  for (const layer of [layers.centre, layers.effects, layers.nodes, layers.jewelRadii, layers.ascendancy, layers.labels]) {
    layer.removeChildren().forEach((child) => child.destroy());
  }

  for (const rail of layers.rails.removeChildren()) {
    // A mesh leaves its geometry, and with it the buffers on the graphics card, to its maker.
    const { geometry } = rail;
    rail.destroy();
    geometry.destroy(true);
  }

  layers.connections.clear();

  // An Atlas tree has its background where the character's has the hub.
  const { portraitDrawn } = scene.atlas
    ? buildAtlasScreen(layers.centre, scene.atlas, input.atlasBackground, input.atlasFont, resources, tex)
    : buildCentre(layers.centre, scene, input.centreSprites, input.activeClassId, tex);

  if (resources) {
    for (const effect of scene.masteryEffects) {
      const sprite = atlasSprite(resources, effectKeyFor(effect.patternKey), effect.x, effect.y, effect.size, tex);

      if (sprite) {
        sprite.alpha = effect.active ? 1 : 0.15;
        layers.effects.addChild(sprite);
      }
    }
  }

  // Ascendancy nodes/edges live far out in world space; they are drawn relocated into the hub only when their disc is active.
  strokePasses(
    layers.connections,
    scene.atlas ? atlasRailPasses(buildRails(layers.rails, scene.connections, resources, tex)) : railPasses(scene.connections, false, colors),
  );

  for (const node of scene.nodes) {
    if (node.ascendancy) {
      continue;
    }

    buildNode(layers.nodes, node, resources, tex, colors, scene.atlas !== undefined);

    if (debugIds) {
      layers.labels.addChild(idLabel(node.skill, node.x, node.y));
    }
  }

  for (const reward of scene.questRewards) {
    buildQuestReward(layers.nodes, reward, resources, tex);

    if (debugIds) {
      layers.labels.addChild(idLabel(reward.skill, reward.x, reward.y));
    }
  }

  for (const circle of scene.jewelRadii) {
    buildJewelRadius(layers.jewelRadii, circle, resources, tex);
  }

  // Active ascendancy disc, relocated into the hub. `nodes` skips every ascendancy node, so only this copy is drawn.
  const offset = ascendancyOffset(scene, input.activeAscendancy);

  if (!offset) {
    return;
  }

  const discOwner = ascendancyDiscOwner(scene, input.activeAscendancy);
  layers.ascendancy.position.set(offset.x, offset.y);
  const ascGraphics = new Graphics();
  strokePasses(ascGraphics, railPasses(scene.connections.filter((conn) => conn.ascendancy === discOwner), true, colors, portraitDrawn));
  layers.ascendancy.addChild(ascGraphics);

  for (const node of scene.nodes) {
    if (node.ascendancy !== discOwner) {
      continue;
    }

    buildNode(layers.ascendancy, node, resources, tex, colors);

    if (debugIds) {
      layers.labels.addChild(idLabel(node.skill, node.x + offset.x, node.y + offset.y));
    }
  }
}

function strokePasses(g: Graphics, passes: readonly RailPass[]): void {
  for (const { connections, width, color, alpha } of passes) {
    addConnPaths(g, connections);
    g.stroke({ width, color, cap: 'round', ...(alpha === undefined ? {} : { alpha }) });
  }
}

/** Draws the lines by the game's art, the lit ones on top, and returns those it has no art of. */
function buildRails(layer: Container<Mesh>, connections: Scene['connections'], resources: RenderResources | undefined, tex: TextureContext): Scene['connections'] {
  if (!resources) {
    return connections;
  }

  const byKey = new Map<string, Scene['connections']>();

  for (const conn of [...connections].sort((a, b) => Number(a.active) - Number(b.active))) {
    const key = conn.arc ? arcConnectorKeyFor(conn.arc.orbit, conn.active) : lineConnectorKeyFor(conn.active);
    byKey.set(key, [...(byKey.get(key) ?? []), conn]);
  }

  return [...byKey].flatMap(([key, own]) => {
    const rail = railTexture(resources, key, tex);

    if (!rail) {
      return own;
    }

    layer.addChild(new Mesh({ geometry: new MeshGeometry(railGeometry(own, rail.width)), texture: rail.texture }));

    return [];
  });
}

/** The counter's numbers, measured on the game's screen: the size of its Fontin SmallCaps in world units, and the colour. */
const COUNTER_TEXT = { fontSize: 61, fill: 0xdcdacf };

/** The background of an Atlas tree once its image has loaded, and its points counter once its font has: the numbers alone without the art. */
function buildAtlasScreen(
  layer: Container,
  { background, counter }: PlacedAtlas,
  url: string | undefined,
  fontFamily: string,
  resources: RenderResources | undefined,
  tex: TextureContext,
): { portraitDrawn: boolean } {
  const art = [
    url ? urlSprite(url, background.x, background.y, background.size, tex) : null,
    resources ? atlasSprite(resources, ATLAS_COUNTER_KEY, counter.x, counter.y, counter.width, tex, counter.height) : null,
  ].filter((sprite) => sprite !== null);

  if (art.length > 0) {
    layer.addChild(...art);
  }

  // Pixi keeps a text's measures by its font's name: drawn before the font has loaded, it would keep the fallback's.
  if (tex.fonts.has(fontFamily)) {
    const label = new Text({ text: `${counter.used}/${counter.max}`, style: { ...COUNTER_TEXT, fontFamily } });
    label.anchor.set(0.5);
    label.position.set(counter.x, counter.y);
    layer.addChild(label);
  }

  return { portraitDrawn: false };
}

/** Appends every connection's path to the current Graphics path, shifted by (ox, oy) to match a relocated ascendancy disc (the overlay layer has no transform). */
export function addConnPaths(g: Graphics, connections: Scene['connections'], ox = 0, oy = 0): void {
  for (const conn of connections) {
    if (conn.kind === 'arc' && conn.arc) {
      const { cx, cy, radius, startAngle, endAngle, clockwise } = conn.arc;
      g.moveTo(cx + ox + radius * Math.cos(startAngle), cy + oy + radius * Math.sin(startAngle));
      g.arc(cx + ox, cy + oy, radius, startAngle, endAngle, clockwise);
    } else {
      g.moveTo(conn.a.x + ox, conn.a.y + oy);
      g.lineTo(conn.b.x + ox, conn.b.y + oy);
    }
  }
}

function buildNode(layer: Container, node: Scene['nodes'][number], resources: RenderResources | undefined, tex: TextureContext, colors: ResolvedTreeColors, onAtlas = false): void {
  const visual = nodeVisual(node, colors, onAtlas);

  if (!visual) {
    return; // mastery - drawn as its effect pattern
  }

  let drew = false;

  if (resources) {
    for (const [look, size] of [
      [visual.icon, node.iconSize],
      [visual.frame, node.frameSize],
    ] as const) {
      const sprite = look && atlasSprite(resources, look.key, node.x, node.y, size, tex);

      if (!sprite) {
        continue;
      }

      if (look.tint !== null) {
        sprite.tint = look.tint;
      }

      layer.addChild(sprite);
      drew = true;
    }
  }

  if (!drew) {
    layer.addChild(new Graphics().circle(node.x, node.y, visual.fallback.radius).fill({ color: visual.fallback.color, alpha: visual.fallback.alpha }));
  }

  const number = node.option && resources ? atlasSprite(resources, atlasOptionKeyFor(node.option.number), node.x, node.y, node.option.size, tex) : null;

  if (number) {
    layer.addChild(number);
  }

  if (visual.jewel) {
    const sprite = visual.jewel.iconUrl ? urlSprite(visual.jewel.iconUrl, node.x, node.y, visual.jewel.spriteSize, tex) : null;
    layer.addChild(sprite ?? new Graphics().circle(node.x, node.y, visual.jewel.gemRadius).fill({ color: visual.jewel.gemColor }));
  }
}

function buildQuestReward(layer: Container, reward: Scene['questRewards'][number], resources: RenderResources | undefined, tex: TextureContext): void {
  const { sprites, fallback } = questRewardVisual(reward);
  const drawn = sprites.flatMap(({ key, size }) => {
    const sprite = resources ? atlasSprite(resources, key, reward.x, reward.y, size, tex) : null;

    return sprite ? [sprite] : [];
  });

  // Without the art, or with atlases from before the quest rewards.
  layer.addChild(...(drawn.length > 0 ? drawn : [new Graphics().circle(reward.x, reward.y, fallback.radius).fill({ color: fallback.color, alpha: fallback.alpha })]));
}

/** The blue of the game's circle, for drawing it without its art. */
const JEWEL_RADIUS_LINE = 0x9eb2dc;

function buildJewelRadius(layer: Container, circle: Scene['jewelRadii'][number], resources: RenderResources | undefined, tex: TextureContext): void {
  const sprites = jewelRadiusSprites(circle).flatMap(({ key, size, rotation }) => {
    const sprite = resources ? atlasSprite(resources, key, circle.x, circle.y, size, tex) : null;

    if (!sprite) {
      return [];
    }

    sprite.rotation = rotation;

    return [sprite];
  });

  if (sprites.length > 0) {
    layer.addChild(...sprites);

    return;
  }

  const outline = new Graphics();

  for (const radius of [circle.radius, circle.innerRadius]) {
    if (radius !== undefined) {
      outline.circle(circle.x, circle.y, radius).stroke({ width: 5, color: JEWEL_RADIUS_LINE });
    }
  }

  layer.addChild(outline);
}

function buildCentre(
  layer: Container,
  scene: Scene,
  centreSprites: CentreSprites | undefined,
  activeClassId: number | undefined,
  tex: TextureContext,
): { portraitDrawn: boolean } {
  const { centre, ring, classes } = scene.centre;
  const active = classes.find((cls) => cls.classId === activeClassId);

  const portrait = centreSprites?.portrait;
  const ringStatic = centreSprites?.ringStatic;
  const ringActive = centreSprites?.ringActive;

  const portraitSprite = portrait ? centreSprite(portrait, centre.x, centre.y, ring.artRadius, 0, tex) : null;
  const activeSprite = ringActive && active ? centreSprite(ringActive, centre.x, centre.y, ring.activeRadius, active.ringRotation, tex) : null;
  const staticSprite = ringStatic ? centreSprite(ringStatic, centre.x, centre.y, ring.frameRadius, 0, tex) : null;
  const art = [portraitSprite, activeSprite, staticSprite].filter((sprite) => sprite !== null);

  // Art counts once its images have loaded: until then, or when one is missing, the outline stands in.
  if (art.length > 0) {
    layer.addChild(...art);

    return { portraitDrawn: portraitSprite !== null };
  }

  // Without the art, outline the ornate frame as it shows: its band, and a socket at each class start, the active
  // class's in gold. The ring layers' radii are their sprites' half extent, so no edge the game shows sits there.
  const { rim } = scene.centre;
  const g = new Graphics();
  g.circle(centre.x, centre.y, rim.inner).stroke({ width: 2, color: HUB_LINE, alpha: 0.35 });
  g.circle(centre.x, centre.y, rim.outer).stroke({ width: 2, color: HUB_LINE, alpha: 0.35 });
  g.circle(centre.x, centre.y, scene.centre.innerRadius).stroke({ width: 1.5, color: HUB_LINE, alpha: 0.6 });
  layer.addChild(g);

  // Two classes can share a start node (and so a socket); the active one decides its colour.
  const sockets = new Map<number, ClassAnchor>();

  for (const cls of classes) {
    if (!sockets.has(cls.startNode) || cls === active) {
      sockets.set(cls.startNode, cls);
    }
  }

  for (const cls of sockets.values()) {
    layer.addChild(hubSocket(centre, rim, cls.startAngle, cls === active));
  }

  return { portraitDrawn: false };
}

const HUB_LINE = 0xd9b86a;

/**
 * A socket's outline from the band out to its reach, drawn around angle 0 and turned onto `startAngle`. The inner
 * arc starts away from the pen, so pixi draws the socket's second side on its way there.
 */
function hubSocket(centre: Point, rim: HubRim, startAngle: number, active: boolean): Graphics {
  const span = 2 * rim.socketHalfAngle;
  const socket = new Graphics()
    .moveTo(rim.outer, 0)
    .lineTo(rim.socketReach, 0)
    .arc(0, 0, rim.socketReach, 0, span)
    .arc(0, 0, rim.outer, span, 0, true)
    .stroke(active ? { width: 6, color: HUB_LINE } : { width: 2, color: HUB_LINE, alpha: 0.35 });
  socket.position.set(centre.x, centre.y);
  socket.rotation = startAngle - rim.socketHalfAngle;

  return socket;
}

/** Debug: a node's skill id on a black plate. BitmapText shares one glyph atlas, so thousands of labels batch into few draw calls (plain `Text` tanks zoom/pan). */
function idLabel(skill: number, x: number, y: number): Container {
  const label = new BitmapText({
    text: String(skill),
    style: { fontFamily: 'monospace', fontSize: 22, fill: 0xffe066 },
  });
  label.anchor.set(0.5);

  const plate = new Graphics()
    .rect(-label.width / 2 - 4, -label.height / 2 - 2, label.width + 8, label.height + 4)
    .fill({ color: 0x000000, alpha: 0.72 });

  const group = new Container();
  group.addChild(plate, label);
  group.position.set(x, y);

  return group;
}
