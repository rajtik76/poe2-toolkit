/** Which centre portraits `buildCentre` emits, on a hand-built source: released rows only, art only for rows that name a `.dds`. */

import type { TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildCentre } from '../../src/buildCentre';
import type { CentreSource } from '../../src/buildCentre';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

function source(tables: Record<string, TableRow[]>, ringPath = (logical: string) => `Art/${logical.split('/').pop()}.dds`): CentreSource {
  return {
    table: async (name: string) => tables[name] ?? [],
    file: async () => null,
    dds: async () => ({ width: 1, height: 1, rgba: new Uint8Array(4) }),
    resolveSprite: async (name: string) => ({ path: ringPath(name), top: 0, left: 0, width: 1, height: 1 }),
    uiSprite: async () => null,
  };
}

describe('buildCentre selection', () => {
  const tables = {
    Characters: [
      { Name: 'Warrior', PassiveTreeImage: 'Art/Warrior.dds' },
      // A PoE1 placeholder class: no released ascendancy points at it.
      { Name: 'Marauder', PassiveTreeImage: 'Art/Marauder.dds' },
      // A real class whose row names no `.dds`.
      { Name: 'Witch', PassiveTreeImage: 'Art/Witch.png' },
      { Name: 'Monk' },
    ],
    Ascendancy: [
      { Name: 'Titan', Character: 0, PassiveTreeImage: 'Art/Titan.dds' },
      { Name: '[DNT-UNUSED] Berserker', Character: 1, PassiveTreeImage: 'Art/Berserker.dds' },
      { Name: 'Disabled One', Character: 1, Disabled: true, PassiveTreeImage: 'Art/Disabled.dds' },
      { Character: 1, PassiveTreeImage: 'Art/Nameless.dds' },
      { Name: 'Orphan', Character: null, PassiveTreeImage: 'Art/Orphan.dds' },
      { Name: 'Lich', Character: 2, PassiveTreeImage: 'Art/Lich.png' },
      { Name: 'Invoker', Character: 3 },
    ],
  };

  it('emits portraits of released classes and ascendancies only', async () => {
    const art = await buildCentre(source(tables));

    expect(Object.keys(art).sort()).toEqual(['ascendancy-orphan', 'ascendancy-titan', 'portrait-warrior', 'ring-active', 'ring-static']);

    for (const png of Object.values(art)) {
      expect(png.subarray(0, 4)).toEqual(PNG_SIGNATURE);
    }
  });

  it('skips a hub ring whose sprite is not a .dds', async () => {
    const art = await buildCentre(source(tables, (logical) => (logical.endsWith('Active2') ? 'Art/Ring.png' : 'Art/Ring.dds')));

    expect(Object.keys(art)).not.toContain('ring-active');
    expect(Object.keys(art)).toContain('ring-static');
  });
});
