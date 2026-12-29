import { describe, expect, it } from 'vitest';
import { classCatalog, isPlayableClass } from '../src/index.js';
import type { AscendancyDef, ClassDef, TreeData } from '../src/index.js';

function ascendancy(name: string, internalId: string, replaces?: string): AscendancyDef {
  return {
    id: name,
    name,
    internalId,
    image: '',
    worldAnchor: { x: 0, y: 0 },
    size: { width: 1500, height: 1500 },
    ...(replaces !== undefined ? { replaces } : {}),
  };
}

function playerClass(id: number, name: string, ascendancies: AscendancyDef[]): ClassDef {
  const size = { width: 1500, height: 1500 };

  return {
    name,
    id,
    baseStr: 0,
    baseDex: 0,
    baseInt: 0,
    startNode: 1,
    centre: { image: `Classes${name}`, x: 0, y: 0, art: size, active: size, frame: size },
    ascendancies,
  };
}

// Only the classes matter to the catalog.
const data = {
  classes: [
    playerClass(0, 'Marauder', []),
    { ...playerClass(1, 'Witch', [ascendancy('Lich', 'Witch3'), ascendancy('Abyssal Lich', 'Witch3b', 'Lich')]), integerId: 7 },
    playerClass(2, 'Ranger', [ascendancy('Deadeye', 'Ranger1')]),
  ],
} as unknown as TreeData;

describe('classCatalog', () => {
  it('lists the playable classes in order, each with its ascendancies and portraits', () => {
    expect(classCatalog(data)).toEqual([
      {
        id: 1,
        integerId: 7,
        name: 'Witch',
        portrait: 'portrait-witch',
        ascendancies: [
          { id: 'Lich', name: 'Lich', internalId: 'Witch3', portrait: 'ascendancy-lich' },
          { id: 'Abyssal Lich', name: 'Abyssal Lich', internalId: 'Witch3b', replaces: 'Lich', portrait: 'ascendancy-abyssal-lich' },
        ],
      },
      {
        id: 2,
        name: 'Ranger',
        portrait: 'portrait-ranger',
        ascendancies: [{ id: 'Deadeye', name: 'Deadeye', internalId: 'Ranger1', portrait: 'ascendancy-deadeye' }],
      },
    ]);
  });

  it('serialises as it is, so classes.json carries the same shape', () => {
    const catalog = classCatalog(data);

    expect(JSON.parse(JSON.stringify(catalog))).toEqual(catalog);
  });
});

describe('isPlayableClass', () => {
  it('rejects a PoE1 placeholder class with no ascendancies', () => {
    expect(isPlayableClass(data.classes[0]!)).toBe(false);
    expect(isPlayableClass(data.classes[1]!)).toBe(true);
  });
});
