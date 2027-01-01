/** Every visual decision of the renderer as pure data (sprite keys, tints, rail layering, stroke looks). `sceneGraph.ts` and `overlay.ts` only execute them against PixiJS, so all of it is unit-testable. */

import { WEAPON_SETS } from '@poe2-toolkit/tree-scene';
import type { NodeKind, Scene } from '@poe2-toolkit/tree-scene';
import { atlasRootKeyFor, frameKeyFor, iconKeyFor, jewelRadiusKeyFor, questRewardFrameKeyFor, questRewardIconKeyFor, questRewardNumberKeyFor } from './spriteKeys.js';
import type { AllocationPreview, HighlightStyle, ResolvedHighlightStyle, ResolvedTreeColors, TreeColors } from './types.js';

/** Defaults for {@link HighlightStyle}: the teal search pulse. */
export const DEFAULT_HIGHLIGHT: ResolvedHighlightStyle = {
  glowColor: 0x3fae9f,
  coreColor: 0x7df9e0,
  glowWidth: 8,
  coreWidth: 3,
  radius: 6,
  pulseMs: 320,
  pulseGrow: 5,
  glowAlpha: [0.2, 0.65],
  coreAlpha: [0.55, 1],
};

/** Below this zoom the debug id labels are hidden (a tiny, costly, unreadable mess). */
export const LABEL_MIN_SCALE = 0.35;

export const RAIL_WIDTH = 3.6;
export const RAIL_GAP = 4.8;
const RAIL_COLOR = 0x7d6836;
const RAIL_GAP_ACTIVE = 0xfcde86;
const RAIL_GAP_INACTIVE = 0x000000;

/** Defaults for {@link TreeColors}: weapon sets mirror the in-game colours, tinting set nodes' frames and active rails. Set III is PoB's light blue. The removal preview is magenta, distinct from set I red and the gold chrome. */
export const DEFAULT_TREE_COLORS: ResolvedTreeColors = {
  weaponSet: {
    1: 0xe05252,
    2: 0x4fbf7a,
    3: 0x40a0ff,
  },
  removePreview: 0xff4fa8,
};

export function resolveTreeColors(colors: TreeColors | undefined): ResolvedTreeColors {
  return {
    weaponSet: {
      1: colors?.weaponSet1 ?? DEFAULT_TREE_COLORS.weaponSet[1],
      2: colors?.weaponSet2 ?? DEFAULT_TREE_COLORS.weaponSet[2],
      3: colors?.weaponSet3 ?? DEFAULT_TREE_COLORS.weaponSet[3],
    },
    removePreview: colors?.removePreview ?? DEFAULT_TREE_COLORS.removePreview,
  };
}

/** Multiply tint for unallocated node icons: 50% grey = half brightness, hue kept. */
const ICON_DIM = 0x808080;
/** The small nodes of the Atlas are dimmed less than its others: measured on the game's screen, 0.7. */
const ATLAS_SMALL_DIM = 0xb3b3b3;

const KIND_COLOR: Record<NodeKind, number> = {
  normal: 0x3a5b54,
  notable: 0x6fe0d0,
  keystone: 0xd9b86a,
  mastery: 0x8a6fd0,
  jewel: 0xd06f9a,
  attribute: 0x4a6a62,
  classStart: 0x9aa7a3,
  ascendancyStart: 0xd9b86a,
  ascendancyNormal: 0x5a7a72,
  ascendancyNotable: 0x7fd0c0,
};

const RARITY_COLOR: Record<string, number> = {
  NORMAL: 0xd6d6d6,
  MAGIC: 0x8888ff,
  RARE: 0xe8e84a,
  UNIQUE: 0xcf7a3a,
};

export function resolveHighlightStyle(style: HighlightStyle | undefined): ResolvedHighlightStyle {
  return {
    glowColor: style?.glowColor ?? DEFAULT_HIGHLIGHT.glowColor,
    coreColor: style?.coreColor ?? DEFAULT_HIGHLIGHT.coreColor,
    glowWidth: style?.glowWidth ?? DEFAULT_HIGHLIGHT.glowWidth,
    coreWidth: style?.coreWidth ?? DEFAULT_HIGHLIGHT.coreWidth,
    radius: style?.radius ?? DEFAULT_HIGHLIGHT.radius,
    pulseMs: style?.pulseMs ?? DEFAULT_HIGHLIGHT.pulseMs,
    pulseGrow: style?.pulseGrow ?? DEFAULT_HIGHLIGHT.pulseGrow,
    glowAlpha: style?.glowAlpha ?? DEFAULT_HIGHLIGHT.glowAlpha,
    coreAlpha: style?.coreAlpha ?? DEFAULT_HIGHLIGHT.coreAlpha,
  };
}

export interface RailPass {
  connections: Scene['connections'];
  width: number;
  color: number;
  /** Opaque without it. */
  alpha?: number;
}

/**
 * Layered passes that render connections as twin rails: inactive first (bronze main tree, black for ascendancy), then
 * active per weapon set (basic gold, then the sets over it).
 *
 * @param ascendancyOnly - `false` renders the main map, `true` a relocated ascendancy disc's own edges.
 * @param overArt - Whether a disc's edges lie on the hub's portrait art. Black rails read only there; on the bare
 *   canvas they take the main map's bronze.
 */
export function railPasses(
  connections: Scene['connections'],
  ascendancyOnly: boolean | null,
  colors: ResolvedTreeColors = DEFAULT_TREE_COLORS,
  overArt = true,
): RailPass[] {
  const visible = (conn: Scene['connections'][number]): boolean =>
    !(ascendancyOnly === false && conn.ascendancy);

  const passes: RailPass[] = [];
  const inactive = connections.filter((conn) => visible(conn) && !conn.active);

  if (inactive.length > 0) {
    passes.push({ connections: inactive, width: RAIL_GAP + RAIL_WIDTH * 2, color: ascendancyOnly && overArt ? RAIL_GAP_INACTIVE : RAIL_COLOR });

    if (!ascendancyOnly) {
      passes.push({ connections: inactive, width: RAIL_GAP, color: RAIL_GAP_INACTIVE });
    }
  }

  const active = connections.filter((conn) => visible(conn) && conn.active);

  for (const set of [undefined, ...WEAPON_SETS]) {
    const want = active.filter((conn) => conn.weaponSet === set);

    if (want.length === 0) {
      continue;
    }

    const color = set === undefined ? RAIL_GAP_ACTIVE : colors.weaponSet[set];
    passes.push({ connections: want, width: RAIL_GAP + RAIL_WIDTH * 2, color });
    passes.push({ connections: want, width: RAIL_GAP, color });
  }

  return passes;
}

/** The looks of a rail on the Atlas, each stroke over the one before: widths and colours of the game's line art, which is a unit to a pixel. */
const ATLAS_RAIL = [{ width: 11, color: 0x867d5d }, { width: 7, color: 0x14130e }];
const ATLAS_RAIL_ACTIVE = [{ width: 32, color: 0xdc7903, alpha: 0.35 }, { width: 11, color: 0xffc681 }, { width: 5, color: 0xffefe0 }];

/** The rails of one of the Atlas' trees: a dull twin line, and a glowing one between allocated nodes. */
export function atlasRailPasses(connections: Scene['connections']): RailPass[] {
  return [false, true].flatMap((active) => {
    const own = connections.filter((conn) => conn.active === active);

    return own.length === 0 ? [] : (active ? ATLAS_RAIL_ACTIVE : ATLAS_RAIL).map((stroke) => ({ connections: own, ...stroke }));
  });
}

export interface NodeVisual {
  icon: { key: string; tint: number | null } | null;
  frame: { key: string; tint: number | null } | null;
  fallback: { radius: number; color: number; alpha: number };
  jewel: { iconUrl: string | null; spriteSize: number; gemRadius: number; gemColor: number } | null;
}

function spriteLook(key: string | null, tint: number | null): NodeVisual['icon'] {
  return key ? { key, tint } : null;
}

/** Null for mastery nodes: they are drawn as their effect pattern. `onAtlas` for a node of an Atlas scene. */
export function nodeVisual(node: Scene['nodes'][number], colors: ResolvedTreeColors = DEFAULT_TREE_COLORS, onAtlas = false): NodeVisual | null {
  if (node.kind === 'mastery') {
    return null;
  }

  // The root of an Atlas tree is one sprite, icon and ring together.
  const isRoot = node.atlasRoot !== undefined;
  const iconKey = isRoot ? null : iconKeyFor(node.kind, node.icon);
  const frameKey = isRoot ? atlasRootKeyFor(node.atlasRoot!) : frameKeyFor(node.kind, node.allocated);
  const dim = onAtlas && node.kind === 'normal' ? ATLAS_SMALL_DIM : ICON_DIM;
  // Unallocated nodes draw the icon dimmed as the game does (50% grey multiply keeps hue). A weapon-set node's frame is tinted.
  const visual: NodeVisual = {
    icon: spriteLook(iconKey, node.allocated ? null : dim),
    frame: spriteLook(frameKey, node.allocated && node.weaponSet ? colors.weaponSet[node.weaponSet] : null),
    fallback: {
      radius: Math.max(1.2, node.radius),
      color: KIND_COLOR[node.kind],
      alpha: node.allocated ? 1 : 0.4,
    },
    jewel: null,
  };

  if (node.kind === 'jewel' && node.jewel) {
    const frame = node.frameSize > 0 ? node.frameSize : node.iconSize;
    visual.jewel = {
      iconUrl: node.jewel.icon ?? null,
      spriteSize: frame * 0.62,
      gemRadius: Math.max(2, frame * 0.2),
      gemColor: RARITY_COLOR[node.jewel.rarity ?? ''] ?? 0xd6d6d6,
    };
  }

  return visual;
}

/** What a quest reward is drawn with, back to front, and the disc that stands in without its art. */
export interface QuestRewardVisual {
  sprites: { key: string; size: number }[];
  fallback: { radius: number; color: number; alpha: number };
}

/** The gold of a reward's icon, for drawing one without its art. */
const QUEST_REWARD_COLOR = 0xc79a4b;

/** The frame is a disc, so it goes under the icon. The grey of one not taken is in its icon: no tint. */
export function questRewardVisual({ icon, iconSize, frameSize, radius, taken, hasChoices, number, numberSize }: Scene['questRewards'][number]): QuestRewardVisual {
  return {
    sprites: [
      { key: questRewardFrameKeyFor(hasChoices, taken), size: frameSize },
      { key: questRewardIconKeyFor(icon, taken), size: iconSize },
      ...(number === undefined ? [] : [{ key: questRewardNumberKeyFor(number), size: numberSize }]),
    ],
    fallback: { radius, color: QUEST_REWARD_COLOR, alpha: taken ? 1 : 0.4 },
  };
}

export const EDGE_OVERLAY_GLOW_WIDTH = RAIL_GAP + RAIL_WIDTH * 2.5;
export const EDGE_OVERLAY_CORE_WIDTH = RAIL_GAP + RAIL_WIDTH * 1.5;

export interface PreviewStroke {
  remove: boolean;
  color: number;
  glowAlpha: number;
  coreAlpha: number;
  glowWidth: number;
  coreWidth: number;
}

/** Add takes the paint mode's tint, removal the palette's colour at the active rail's full width; add stays a slimmer zoom-tracking guide with an on-screen minimum. */
export function previewStroke(preview: AllocationPreview, scale: number, colors: ResolvedTreeColors = DEFAULT_TREE_COLORS): PreviewStroke {
  const remove = preview.kind === 'remove';

  return {
    remove,
    color: remove ? colors.removePreview : preview.weaponSet ? colors.weaponSet[preview.weaponSet] : 0xffe296,
    glowAlpha: remove ? 0.35 : 0.4,
    coreAlpha: remove ? 0.95 : 0.98,
    glowWidth: remove ? RAIL_GAP + RAIL_WIDTH * 3 : Math.max(9, 3 / scale),
    coreWidth: remove ? RAIL_GAP + RAIL_WIDTH * 2 : Math.max(4, 1.5 / scale),
  };
}

/** One stroke of an allocation preview: `edges` lists its rails by key, or `between` paints every rail joining two of its nodes. */
export interface PreviewLayer {
  stroke: PreviewStroke;
  edges: ReadonlySet<string> | null;
  between: ReadonlySet<number> | null;
  /** Nodes ringed, so one with no painted rail still shows. */
  rings: ReadonlySet<number>;
}

const NO_NODES: ReadonlySet<number> = new Set();

/** The preview's strokes, drawn in order: its own path or removal, then what the click also drops, then what it turns basic. */
export function previewLayers(preview: AllocationPreview, scale: number, colors: ResolvedTreeColors = DEFAULT_TREE_COLORS): PreviewLayer[] {
  const main = previewStroke(preview, scale, colors);
  const layers: PreviewLayer[] = [{ stroke: main, edges: preview.edges, between: null, rings: main.remove ? preview.nodes : NO_NODES }];

  if (preview.removes?.size) {
    const stroke = previewStroke({ ...preview, kind: 'remove' }, scale, colors);
    layers.push({ stroke, edges: null, between: preview.removes, rings: preview.removes });
  }

  if (preview.promotes?.size) {
    // Promoted nodes turn basic: the plain add colour, never the set's tint.
    const stroke = previewStroke({ kind: 'add', nodes: new Set(), edges: new Set() }, scale, colors);
    layers.push({ stroke, edges: null, between: preview.promotes, rings: preview.promotes });
  }

  return layers;
}

/** The rings around the nodes in a jewel's radius while its socket is hovered: the highlight's, in white. */
export function jewelHighlightStyle(style: ResolvedHighlightStyle): ResolvedHighlightStyle {
  return { ...style, glowColor: 0xffffff, coreColor: 0xffffff };
}

/** One sprite of a jewel's circle, by its atlas key. */
export interface JewelRadiusSprite {
  key: string;
  /** World diameter. */
  size: number;
  rotation: number;
}

/** The two sprites of an edge are turned apart (radians), as in PoB: the same haze twice, lying unevenly. */
const JEWEL_RADIUS_TURN = 0.7;

/** Where the line of the inner edge's sprite sits, as a share of the sprite's half width. The outer edge's is at 1. */
const INNER_LINE = 0.943;

/** The sprites a jewel's circle is drawn with, the outer edge first; a ring has an inner one too. */
export function jewelRadiusSprites({ radius, innerRadius, art }: Scene['jewelRadii'][number]): JewelRadiusSprite[] {
  const edge = ([first, second]: [string, string], size: number): JewelRadiusSprite[] => [
    { key: jewelRadiusKeyFor(first), size, rotation: -JEWEL_RADIUS_TURN },
    { key: jewelRadiusKeyFor(second), size, rotation: JEWEL_RADIUS_TURN },
  ];

  return [...edge(art.circles, radius * 2), ...(innerRadius === undefined ? [] : edge(art.inverse, (innerRadius / INNER_LINE) * 2))];
}

export interface HighlightPulse {
  glowAlpha: number;
  coreAlpha: number;
}

/** Pulse state at time `now` (ms). `pulseMs` 0 freezes it at the peak. */
export function highlightPulse(style: ResolvedHighlightStyle, now: number): HighlightPulse {
  const pulse = style.pulseMs > 0 ? (Math.sin(now / style.pulseMs) + 1) / 2 : 1;
  const lerp = (range: [number, number]): number => range[0] + pulse * (range[1] - range[0]);

  return {
    glowAlpha: lerp(style.glowAlpha),
    coreAlpha: lerp(style.coreAlpha),
  };
}

export function outlineBase(node: Pick<Scene['nodes'][number], 'frameSize' | 'iconSize'>): number {
  return (node.frameSize > 0 ? node.frameSize : node.iconSize) / 2;
}
