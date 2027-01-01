import type { AllocationOutcome } from '@poe2-toolkit/tree-core';
import type { AllocationPreview } from '@poe2-toolkit/tree-react';
import type { Scene } from '@poe2-toolkit/tree-scene';

/** What a click would do, as TreeView paints it: the lines into the nodes it adds, or the nodes and lines it removes. */
export function previewOf(scene: Scene, outcome: AllocationOutcome | null): AllocationPreview | null {
  if (outcome === null) {
    return null;
  }

  const kind = outcome.add.length > 0 ? 'add' : 'remove';
  const nodes = new Set(outcome[kind]);
  const lit = new Set(scene.nodes.filter((node) => node.allocated || nodes.has(node.skill)).map(({ skill }) => skill));
  const touched = scene.connections.filter(({ from, to }) => lit.has(from) && lit.has(to) && (nodes.has(from) || nodes.has(to)));

  return { kind, nodes, edges: new Set(touched.map(({ from, to }) => `${Math.min(from, to)}-${Math.max(from, to)}`)) };
}
