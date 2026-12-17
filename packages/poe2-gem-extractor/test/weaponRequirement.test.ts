import { describe, expect, it } from 'vitest';

import { createWeaponRequirements } from '../src/weaponRequirement';
import type { WeaponTables } from '../src/weaponRequirement';

const tables: WeaponTables = {
  ActiveSkillWeaponRequirement: [
    // Only the game's own text names the weapons: the requirement lists no classes.
    { Id: 'Any Melee Weapon', String: 0 },
    // A class whose category row is missing from the table: it is a class, but adds nothing to the text.
    { Id: 'Odd Weapon', WieldableClasses: [0, 1] },
  ],
  WieldableClasses: [{ ItemClass: 0 }, { ItemClass: 1 }],
  ItemClasses: [{ Id: 'Sword', ItemClassCategory: 0 }, { Id: 'Lost Category', ItemClassCategory: 9 }],
  ItemClassCategories: [{ Text: 'Sword' }],
  ClientStrings: [{ Text: 'Any [Melee|Melee Weapon]' }],
};

describe('createWeaponRequirements', () => {
  const weaponRequirement = createWeaponRequirements(tables);

  it('reads the game text of a requirement that lists no classes', () => {
    expect(weaponRequirement({ WeaponRequirements: 0 })).toEqual({
      id: 'Any Melee Weapon',
      itemClasses: [],
      text: 'Any Melee Weapon',
      textMarkup: 'Any [Melee|Melee Weapon]',
    });
  });

  it('keeps a class whose category row is missing, and leaves it out of the text', () => {
    expect(weaponRequirement({ WeaponRequirements: 1 })).toEqual({ id: 'Odd Weapon', itemClasses: ['Sword', 'Lost Category'], text: 'Sword' });
  });

  it('gives null for a skill with no requirement row', () => {
    expect(weaponRequirement(undefined)).toBeNull();
    expect(weaponRequirement({ WeaponRequirements: null })).toBeNull();
    expect(weaponRequirement({ WeaponRequirements: 9 })).toBeNull();
  });
});
