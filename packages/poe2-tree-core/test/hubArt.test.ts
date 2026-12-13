import { describe, expect, it } from 'vitest';
import { HUB_RING_ART, ascendancyPortraitArt, classPortraitArt, hubArt } from '../src/index.js';
import type { AscendancyDef, ClassDef, TreeData } from '../src/index.js';

function ascendancy(id: string, name = id): AscendancyDef {
  return { id, name, internalId: `${id}1`, image: '', worldAnchor: { x: 0, y: 0 }, size: { width: 1500, height: 1500 } };
}

function witch(): ClassDef {
  return {
    name: 'Witch',
    id: 1,
    baseStr: 7,
    baseDex: 7,
    baseInt: 15,
    startNode: 54447,
    centre: { image: 'ClassesWitch', x: 0, y: 0, art: { width: 1500, height: 1500 }, active: { width: 2000, height: 2000 }, frame: { width: 2000, height: 2000 } },
    ascendancies: [ascendancy('Blood Mage'), ascendancy('Abyssal Lich')],
  };
}

// Only the classes matter to the centre art.
const data = { classes: [witch()] } as unknown as TreeData;

describe('centre art names', () => {
  it('names a class portrait by its lower-cased name, as tree-extractor writes it', () => {
    expect(classPortraitArt('Witch')).toBe('portrait-witch');
  });

  it('slugs an ascendancy portrait from its display name', () => {
    expect(ascendancyPortraitArt('Blood Mage')).toBe('ascendancy-blood-mage');
    expect(ascendancyPortraitArt(' Master at Arms! ')).toBe('ascendancy-master-at-arms');
  });
});

describe('hubArt', () => {
  it('shows the class portrait without an ascendancy, with both rings', () => {
    expect(hubArt(data, 1)).toEqual({ portrait: 'portrait-witch', ringStatic: HUB_RING_ART.static, ringActive: HUB_RING_ART.active });
  });

  it('shows the ascendancy portrait for one the class has', () => {
    expect(hubArt(data, 1, 'Abyssal Lich')?.portrait).toBe('ascendancy-abyssal-lich');
  });

  it('falls back to the class portrait for an ascendancy the class does not have', () => {
    expect(hubArt(data, 1, 'Deadeye')?.portrait).toBe('portrait-witch');
  });

  it('gives nothing for a class the data does not have', () => {
    expect(hubArt(data, 99)).toBeNull();
  });
});
