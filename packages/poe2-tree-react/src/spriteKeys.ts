/** Maps a core node to the sprite keys of GGG's passive-tree atlases. Core stays atlas-agnostic; a different atlas set means swapping this module. */

import type { NodeKind } from '@poe2-toolkit/tree-scene';

/** Null for nodes without a skill icon (masteries, ascendancy starts). GGG keys icons as `<variant>:<path>`. */
export function iconKeyFor(kind: NodeKind, icon: string): string | null {
  if (!icon || kind === 'mastery' || kind === 'ascendancyStart') {
    return null;
  }

  const variant = kind === 'keystone' ? 'keystone' : kind === 'notable' || kind === 'ascendancyNotable' ? 'notable' : 'normal';

  // One colour icon per node: the unallocated dim is a render-time tint, so there is no Inactive variant.
  return `${variant}Active:${icon}`;
}

/** `masteryEffectActive:` + path + `.png`; the GGG value already has the extension, PoB-era values had none. */
export function effectKeyFor(patternKey: string): string {
  const withExtension = patternKey.endsWith('.png') ? patternKey : `${patternKey}.png`;

  return `masteryEffectActive:${withExtension}`;
}

/** A sprite of a jewel's circle, by the name the scene gives it. */
export function jewelRadiusKeyFor(sprite: string): string {
  return `jewelRadius:${sprite}`;
}

/** A quest reward's icon: in colour when taken, else the grey one. */
export function questRewardIconKeyFor(icon: string, taken: boolean): string {
  return `questReward${taken ? 'Active' : 'Inactive'}:${icon}`;
}

/** A quest reward's frame: one with choices has its own. */
export function questRewardFrameKeyFor(hasChoices: boolean, taken: boolean): string {
  return `QuestReward${hasChoices ? 'Choice' : ''}Frame${taken ? 'Allocated' : 'Unallocated'}`;
}

/** The number of a picked choice. */
export function questRewardNumberKeyFor(number: number): string {
  return `questRewardNumber:${number}`;
}

/** The root of one of the Atlas' trees, by the tree's id. */
export function atlasRootKeyFor(tree: string): string {
  return `atlasRoot:${tree}`;
}

/** The number of a picked option of an Atlas node, from 1. */
export function atlasOptionKeyFor(number: number): string {
  return `atlasOption:${number}`;
}

/** The frame of the Atlas' points counter. */
export const ATLAS_COUNTER_KEY = 'atlasCounter';

export function arcConnectorKeyFor(orbit: number, active: boolean): string {
  return `Orbit${orbit}${active ? 'Active' : 'Normal'}`;
}

export function lineConnectorKeyFor(active: boolean): string {
  return `LineConnector${active ? 'Active' : 'Normal'}`;
}

/** Null when the kind has no frame (masteries). */
export function frameKeyFor(kind: NodeKind, allocated: boolean): string | null {
  const state = allocated ? 'Allocated' : 'Unallocated';

  switch (kind) {
    case 'keystone':
      return `KeystoneFrame${state}`;
    case 'notable':
      return `NotableFrame${state}`;
    case 'jewel':
      // The square ornate socket; `JewelSocketAlt*` is the quatrefoil cluster/legion socket, not this.
      return `JewelFrame${state}`;
    case 'ascendancyNotable':
      return `AscendancyFrameNotable${state}`;
    case 'ascendancyNormal':
      return `AscendancyFrameNormal${state}`;
    case 'ascendancyStart':
      return 'AscendancyStartNode';
    case 'mastery':
      return null;
    case 'normal':
    case 'attribute':
    case 'classStart':
    default:
      // The small-node frame uses its own naming (no Allocated/Unallocated).
      return allocated ? 'PSSkillFrameActive' : 'PSSkillFrame';
  }
}
