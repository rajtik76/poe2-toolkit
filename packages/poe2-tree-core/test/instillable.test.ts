import { describe, expect, it } from 'vitest';

import { instillableNodes } from '../src/index.js';

describe('instillableNodes', () => {
  it('gives the nodes with a recipe by name, those of one name by skill, a jewel socket among them', () => {
    const recipe = ['Ire', 'Fear', 'Envy'];
    const nodes = {
      1: { skill: 1, name: "Zarokh's Gift", isJewelSocket: true, recipe },
      2: { skill: 2, name: 'Eternal Youth', isKeystone: true },
      48006: { skill: 48006, name: 'Devastation', isNotable: true, recipe },
      1155: { skill: 1155, name: 'Devastation', isNotable: true, recipe },
      5: { skill: 5, name: 'Empty', recipe: [] },
    };

    expect(instillableNodes({ nodes }).map(({ skill }) => skill)).toEqual([1155, 48006, 1]);
  });
});
