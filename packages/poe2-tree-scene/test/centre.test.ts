import type { AscendancyDef, ClassDef, TreeData, TreeNode } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import { computeCentreLayout } from '../src/index.js';

const size = { width: 1500, height: 1500 };

function ascendancy(id: string): AscendancyDef {
  return { id, name: id, internalId: `${id}1`, image: '', worldAnchor: { x: 0, y: 0 }, size };
}

function playerClass(id: number, name: string, startNode: number, ascendancies: AscendancyDef[]): ClassDef {
  return {
    name,
    id,
    baseStr: 0,
    baseDex: 0,
    baseInt: 0,
    startNode,
    centre: { image: `Classes${name}`, x: 5, y: 7, art: size, active: { width: 2000, height: 2000 }, frame: { width: 2100, height: 2100 } },
    ascendancies,
  };
}

function node(skill: number, x: number, y: number): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x, y, connections: [], name: '', icon: '', stats: [] };
}

function treeWith(classes: ClassDef[]): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: {},
    nodes: { 1: node(1, 5, -93), 2: node(2, 105, 7) },
    classes,
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
}

describe('computeCentreLayout', () => {
  it('falls back to the origin and empty rings when the tree has no classes', () => {
    const layout = computeCentreLayout(treeWith([]));

    expect(layout.centre).toEqual({ x: 0, y: 0 });
    expect(layout.ring).toEqual({ artRadius: 0, activeRadius: 0, frameRadius: 0 });
    expect(layout.classes).toEqual([]);
    expect(layout.ascendancies).toEqual([]);
  });

  it('reads the ring sizes and the hub position from the first class', () => {
    const layout = computeCentreLayout(treeWith([playerClass(0, 'Warrior', 1, [ascendancy('Titan')])]));

    expect(layout.centre).toEqual({ x: 5, y: 7 });
    expect(layout.ring).toEqual({ artRadius: 1500, activeRadius: 2000, frameRadius: 2100 });
    expect(layout.innerRadius).toBe(130);
  });

  it('turns the ring so the class start node points the way the art faces', () => {
    const layout = computeCentreLayout(treeWith([
      playerClass(0, 'Warrior', 1, [ascendancy('Titan')]),
      playerClass(1, 'Ranger', 2, [ascendancy('Deadeye')]),
    ]));

    // Node 1 sits straight above the hub (-90°), node 2 straight to its right (0°).
    expect(layout.classes.map((c) => [c.classId, c.name, c.startNode])).toEqual([[0, 'Warrior', 1], [1, 'Ranger', 2]]);
    expect(layout.classes[0]!.startAngle).toBeCloseTo(-Math.PI / 2);
    expect(layout.classes[0]!.ringRotation).toBeCloseTo(0);
    expect(layout.classes[1]!.startAngle).toBeCloseTo(0);
    expect(layout.classes[1]!.ringRotation).toBeCloseTo(Math.PI / 2);
  });

  it('skips a class whose start node is missing from the tree', () => {
    const layout = computeCentreLayout(treeWith([
      playerClass(0, 'Warrior', 1, [ascendancy('Titan')]),
      playerClass(1, 'Ranger', 999, [ascendancy('Deadeye')]),
      playerClass(2, 'Witch', -1, [ascendancy('Lich')]),
    ]));

    expect(layout.classes.map((c) => c.name)).toEqual(['Warrior']);
  });

  it('skips a placeholder class that has no ascendancies', () => {
    const layout = computeCentreLayout(treeWith([
      playerClass(0, 'Warrior', 1, [ascendancy('Titan')]),
      playerClass(1, 'Marauder', 2, []),
    ]));

    expect(layout.classes.map((c) => c.name)).toEqual(['Warrior']);
    expect(layout.ascendancies.map((a) => a.id)).toEqual(['Titan']);
  });

  it('hands out its own copy of the rim', () => {
    const tree = treeWith([]);

    computeCentreLayout(tree).rim.inner = 0;

    expect(computeCentreLayout(tree).rim.inner).toBe(1440);
  });
});
