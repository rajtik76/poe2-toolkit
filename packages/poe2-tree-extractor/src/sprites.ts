/** Fetching the sprites every passive tree is drawn with, and the keys the renderer knows them by. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';
import { mapConcurrent } from '@poe2-toolkit/ggpk';

import type { AtlasSprite } from './atlas.js';
import type { ExportNode } from './buildTree.js';

export type GraphicsSource = GgpkSource & GgpkImageSource;

/** Distinct sprite fetches to run concurrently (I/O-bound: network fetch + decode). */
const CONCURRENCY = 16;

export type FrameState = 'Normal' | 'CanAllocate' | 'Active';
export type NodeFrameArtRow = Partial<Record<FrameState, string>> & { Id?: string };

/** A row of `PassiveSkillTreeUIArt`: keys into `PassiveSkillTreeNodeFrameArt`, one per kind of node. */
export interface UIArtRow {
  Id?: string;
  /** Key into `PassiveSkillTreeConnectionArt`. */
  Connection?: number | null;
  PassiveFrame?: number | null;
  NotableFrame?: number | null;
  KeystoneFrame?: number | null;
  JewelFrame?: number | null;
  AscendancyStart?: number | null;
}

/** The frame of each kind of node in each state, by the renderer's key. */
export const NODE_FRAMES: readonly { column: 'KeystoneFrame' | 'NotableFrame' | 'JewelFrame' | 'PassiveFrame'; keys: readonly (readonly [FrameState, string])[] }[] = [
  ...(['KeystoneFrame', 'NotableFrame', 'JewelFrame'] as const).map((column) => ({
    column,
    keys: [['Normal', `${column}Unallocated`], ['CanAllocate', `${column}CanAllocate`], ['Active', `${column}Allocated`]] as const,
  })),
  { column: 'PassiveFrame', keys: [['Normal', 'PSSkillFrame'], ['CanAllocate', 'PSSkillFrameHighlighted'], ['Active', 'PSSkillFrameActive']] },
];

/** The numbers the game draws over the icon of a node whose option is picked, `GoldenNumber1` and on; no table names them. */
export const PICK_NUMBER = 'Art/2DArt/UIImages/Common/GoldenNumber';

/** A skill icon and the kind of node it is drawn as: its key is `<variant>Active:<icon>`. */
export interface WantedIcon {
  variant: string;
  icon: string;
}

export function variantOf(node: ExportNode): string | null {
  if (node.isMastery || node.isAscendancyStart) {
    return null; // masteries render as their effect pattern, starts as a frame only
  }

  if (node.isKeystone) {
    return 'keystone';
  }

  if (node.isNotable) {
    return 'notable';
  }

  return 'normal';
}

/** The icons wanted, and how many the source cannot serve. */
export async function iconSprites(source: GraphicsSource, wanted: readonly WantedIcon[]): Promise<{ sprites: AtlasSprite[]; missing: number }> {
  return served(wanted, async ({ variant, icon }) => ({ key: `${variant}Active:${icon}`, img: await source.dds(icon) }));
}

/** A UI sprite to pack: its key, its name, and the one that stands in where the game has none of that name. */
export interface WantedSprite {
  key: string;
  path: string;
  fallback?: string;
}

/** The UI sprites wanted, and how many the source cannot serve. */
export async function uiSprites(source: GraphicsSource, wanted: readonly WantedSprite[]): Promise<{ sprites: AtlasSprite[]; missing: number }> {
  return served(wanted, async ({ key, path, fallback }) => ({
    key,
    img: (await source.uiSprite(path)) ?? (fallback === undefined ? null : await source.uiSprite(fallback)),
  }));
}

type Image = Omit<AtlasSprite, 'key'>;

async function served<T>(wanted: readonly T[], fetch: (one: T) => Promise<{ key: string; img: Image | null }>): Promise<{ sprites: AtlasSprite[]; missing: number }> {
  const slots = await mapConcurrent(wanted, CONCURRENCY, fetch);
  const sprites = slots.flatMap(({ key, img }) => (img ? [{ key, width: img.width, height: img.height, rgba: img.rgba }] : []));

  return { sprites, missing: slots.length - sprites.length };
}
