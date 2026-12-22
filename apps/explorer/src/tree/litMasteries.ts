import type { PlacedNode, Scene } from '@poe2-toolkit/tree-scene';

/**
 * The masteries among the marked nodes, as a stable key: the same masteries give the same string, so the scene is
 * rebuilt only when that set changes, not on every keystroke of a search.
 */
export function masteryKey(marked: ReadonlySet<number> | null, placed: ReadonlyMap<number, PlacedNode>): string {
  return [...(marked ?? [])]
    .filter((skill) => placed.get(skill)?.kind === 'mastery')
    .sort((a, b) => a - b)
    .join(',');
}

/**
 * The scene as drawn, with the patterns of the masteries in `key` lit.
 *
 * This is the explorer's one agreed exception to its no-transformation rule (issue #13). The game never highlights a
 * mastery, so TreeView rightly draws no ring for one, and a picked or found mastery would show nothing. Only the copy
 * handed to TreeView changes; the detail panel keeps the toolkit's own scene, and none of this belongs in the toolkit.
 */
export function withLitMasteries(scene: Scene, key: string): Scene {
  if (key === '') {
    return scene;
  }

  const lit = new Set(key.split(',').map(Number));

  return {
    ...scene,
    masteryEffects: scene.masteryEffects.map((effect) => (lit.has(effect.skill) ? { ...effect, active: true } : effect)),
  };
}
