/** Golden-contract tests for the passive-tree `data.json` - they pin the exact shape of the last extraction. */

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { readJson } from './helpers';
import { GOLDEN_DIR, goldenDataAvailable } from './pipeline';

interface TreeFile {
  tree: string;
  classes: { name: string; ascendancies: unknown[] }[];
  groups: Record<string, unknown>;
  nodes: Record<string, TreeNode>;
  edges: TreeEdge[];
  roots: { id: number; curvature: number }[];
  skillOverrides: Record<string, unknown>;
  jewelSlots: number[];
  maxBasicPoints: number;
  maxWeaponSetPoints: number;
  min_x: number | null;
  min_y: number | null;
  max_x: number | null;
  max_y: number | null;
}

interface TreeEdge {
  from: number;
  to: number;
  orbit: number;
  orbitX: number;
  orbitY: number;
}

interface TreeNode {
  skill: number;
  x: number;
  y: number;
  out: number[];
  in: number[];
}

const GOLDEN_DATA = join(GOLDEN_DIR, 'data.json');

describe.skipIf(!goldenDataAvailable())('data.json golden contract', () => {
  let cache: TreeFile | undefined;
  const data = (): TreeFile => (cache ??= readJson<TreeFile>(GOLDEN_DATA));

  it('has exactly the documented top-level keys', () => {
    // `jewelRadii`, `questRewards` and `jewelPassives` are newer than the golden data.
    expect(Object.keys(data()).filter((key) => !['jewelRadii', 'questRewards', 'jewelPassives'].includes(key)).sort()).toEqual(
      [
        'classes',
        'edges',
        'groups',
        'jewelSlots',
        'maxBasicPoints',
        'maxWeaponSetPoints',
        'max_x',
        'max_y',
        'min_x',
        'min_y',
        'nodes',
        'roots',
        'skillOverrides',
        'tree',
      ].sort(),
    );
  });

  it('pins the population counts of the last extraction', () => {
    expect(data().tree).toBe('Default');
    expect(Object.keys(data().nodes)).toHaveLength(5707);
    expect(Object.keys(data().groups)).toHaveLength(2024);
    expect(data().classes).toHaveLength(10);
    expect(data().jewelSlots).toHaveLength(68);
    // 3 attribute choices + the 45 picks of the 14 variant nodes (1.0.0.5 made Pathfinder's two paths nodes of their own).
    expect(Object.keys(data().skillOverrides)).toHaveLength(48);
    expect(data().classes.reduce((sum, cls) => sum + cls.ascendancies.length, 0)).toBe(27);
    expect(data().edges).toHaveLength(3034);
    expect(data().roots.length).toBeGreaterThan(0);
  });

  it('lists the ten released classes in extraction order', () => {
    expect(data().classes.map((cls) => cls.name)).toEqual([
      'Witch',
      'Ranger',
      'Duelist',
      'Shadow',
      'Warrior',
      'Sorceress',
      'Huntress',
      'Mercenary',
      'Monk',
      'Druid',
    ]);
  });

  it('gives every edge its directed arc geometry', () => {
    for (const edge of data().edges) {
      expect(typeof edge.from).toBe('number');
      expect(typeof edge.to).toBe('number');
      expect(typeof edge.orbit).toBe('number');
      expect(typeof edge.orbitX).toBe('number');
      expect(typeof edge.orbitY).toBe('number');
    }
  });

  // KNOWN BUG, pinned deliberately: the data-only override nodes appended after
  // the bounds pass carry no x/y, so min/max collapse to NaN and serialize to
  // null. The TypeScript pipeline reproduces this exactly; fixing it is a
  // separate change that will update this fixture and assertion together.
  it('pins the null tree bounds (override-node NaN bug)', () => {
    expect(data().min_x).toBeNull();
    expect(data().min_y).toBeNull();
    expect(data().max_x).toBeNull();
    expect(data().max_y).toBeNull();
  });

  it('gives every graph node a skill id, a position and both edge lists', () => {
    for (const [key, node] of Object.entries(data().nodes)) {
      // Data-only override nodes (no geometry) are the documented exception.
      if (node.x === undefined) {
        continue;
      }

      expect(node.skill).toBe(Number(key));
      expect(typeof node.x).toBe('number');
      expect(typeof node.y).toBe('number');
      expect(Array.isArray(node.out)).toBe(true);
      expect(Array.isArray(node.in)).toBe(true);
    }
  });
});
