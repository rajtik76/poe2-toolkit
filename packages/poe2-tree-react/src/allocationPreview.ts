import type { AllocationOutcome, Scene, WeaponSet } from '@poe2-toolkit/tree-scene';
import type { AllocationPreview } from './types.js';
import { edgeKey } from './viewport.js';

/**
 * What a click would do, as `TreeView`'s `preview` paints it: tree-core's outcome of the click (`allocationOutcome`,
 * `atlasOutcome`) with the lines of `scene` it lights or puts out. `weaponSet` is the one an allocation goes into.
 * `null` for a click that changes nothing.
 */
export function allocationPreview(scene: Scene, outcome: AllocationOutcome | null, weaponSet?: WeaponSet): AllocationPreview | null {
  if (!outcome) {
    return null;
  }

  const kind = outcome.add.length > 0 ? 'add' : 'remove';
  const nodes = new Set(outcome[kind]);
  const dropped = new Set(kind === 'add' ? outcome.remove : []);
  const promoted = new Set(outcome.promote);
  // The set each node is in after the click; none for a basic one.
  const setOf = new Map(scene.nodes.map((node) => [node.skill, promoted.has(node.skill) ? undefined : nodes.has(node.skill) ? weaponSet : node.weaponSet]));
  const crossesSets = (a: number, b: number): boolean => setOf.get(a) !== undefined && setOf.get(b) !== undefined && setOf.get(a) !== setOf.get(b);
  const lit = new Set(scene.nodes.filter(({ skill, allocated }) => nodes.has(skill) || (allocated && !dropped.has(skill))).map(({ skill }) => skill));
  const touched = scene.connections.filter(({ from, to }) => lit.has(from) && lit.has(to) && (nodes.has(from) || nodes.has(to)) && !crossesSets(from, to));

  return {
    kind,
    nodes,
    edges: new Set(touched.map(({ from, to }) => edgeKey(from, to))),
    ...(kind === 'add' && weaponSet !== undefined ? { weaponSet } : {}),
    ...(dropped.size > 0 ? { removes: dropped } : {}),
    ...(outcome.promote.length > 0 ? { promotes: promoted } : {}),
  };
}
