import { ascendancyDiscOwner } from '@poe2-toolkit/tree-scene';
import type { Scene } from '@poe2-toolkit/tree-scene';

/**
 * The scene as the classes sheet draws it: the hub alone, and the active ascendancy's disc when one is picked, since
 * where that disc lands is part of what the sheet shows. The main tree is filtered out: nothing on the sheet acts on
 * it. Only the copy handed to TreeView changes; the panel keeps the toolkit's own scene.
 */
export function hubScene(scene: Scene, ascendancy: string | undefined): Scene {
  const owner = ascendancy === undefined ? undefined : ascendancyDiscOwner(scene, ascendancy);
  const onDisc = (item: { ascendancy?: string }) => owner !== undefined && item.ascendancy === owner;

  return { ...scene, nodes: scene.nodes.filter(onDisc), connections: scene.connections.filter(onDisc), masteryEffects: [] };
}
