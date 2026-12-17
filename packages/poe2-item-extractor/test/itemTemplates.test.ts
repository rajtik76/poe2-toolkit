/** The item templates (`Metadata/Items/**\/*.it`): read as the game writes them, merged down their chain. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { loadItemTemplate, parseItemTemplate, templatePath } from '../src/itemTemplates';
import type { ItemTemplateFile } from '../src/itemTemplates';
import { TEMPLATES, templateFile, utf16 } from './templates';

const source: GgpkSource = { table: () => Promise.resolve([]), file: templateFile };

/** A source of these templates alone, written as UTF-16LE. */
function sourceOf(templates: Record<string, string>): GgpkSource {
  return {
    table: () => Promise.resolve([]),
    file: (path) => {
      const id = Object.keys(templates).find((key) => `${key}.it` === path);

      return Promise.resolve(id === undefined ? null : utf16(templates[id]!));
    },
  };
}

describe('parseItemTemplate', () => {
  it('reads the template it extends and each component, a repeated field in order, client blocks left out', () => {
    expect(parseItemTemplate(TEMPLATES['Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword']!)).toEqual({
      extends: 'Metadata/Items/Weapons/TwoHandWeapons/AbstractTwoHandWeapon',
      components: { Base: { tag: ['sword', 'two_hand_weapon'] } },
    });
  });

  it('keeps an empty component, which leaves the parent its fields', () => {
    expect(parseItemTemplate(TEMPLATES['Metadata/Items/Armours/Shields/AbstractShield']!).components['Sockets']).toEqual({});
  });

  it('reads a bare value, a component opened on its own line, and a file that extends nothing', () => {
    expect(parseItemTemplate('\uFEFFversion 3\nBase {\n\tx_size = 2\n\ttag = "flask"\n}\n')).toEqual({
      extends: null,
      components: { Base: { x_size: ['2'], tag: ['flask'] } },
    });
  });

  it('reads what a cut-off file holds', () => {
    expect(parseItemTemplate('extends')).toEqual({ extends: 'nothing', components: {} });
    expect(parseItemTemplate('Base\n{\n\ttag =')).toEqual({ extends: null, components: { Base: { tag: [''] } } });
    expect(parseItemTemplate('')).toEqual({ extends: null, components: {} });
  });
});

describe('templatePath', () => {
  it('is the id with .it', () => {
    expect(templatePath('Metadata/Items/Rings/AbstractRing')).toBe('Metadata/Items/Rings/AbstractRing.it');
  });
});

describe('loadItemTemplate', () => {
  it('merges a two-hand sword down its chain: tags root first, the child\'s sockets over the parent\'s', async () => {
    expect(await loadItemTemplate(source, 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword')).toEqual({
      tags: ['default', 'weapon', 'twohand', 'sword', 'two_hand_weapon'],
      maxSockets: 2,
      inventoryType: 'Weapon',
      rarities: ['normal', 'magic', 'rare', 'unique'],
      maxQuality: 20,
    });
  });

  it("keeps a parent's sockets under an empty Sockets component, and drops a removed tag", async () => {
    expect(await loadItemTemplate(source, 'Metadata/Items/Armours/Shields/AbstractShield')).toMatchObject({
      tags: ['default', 'armour', 'shield'],
      maxSockets: 1,
      inventoryType: 'Offhand',
    });
    expect((await loadItemTemplate(source, 'Metadata/Items/Weapons/TwoHandWeapons/FishingRods/AbstractFishingRod')).tags).toEqual([
      'default',
      'twohand',
      'fishing_rod',
    ]);
  });

  it('applies the rarities each template enables and disables, the unknown ones left out', async () => {
    expect((await loadItemTemplate(source, 'Metadata/Items/Flasks/AbstractLifeFlask')).rarities).toEqual(['normal', 'magic', 'unique']);
    expect((await loadItemTemplate(source, 'Metadata/Items/Jewels/AbstractJewel')).rarities).toEqual(['magic', 'rare', 'unique']);
  });

  it('counts only the sockets a base rolls, not those at level 9999, and no quality without a Quality component', async () => {
    expect(await loadItemTemplate(source, 'metadata/items/rings/abstractring')).toEqual({
      tags: ['default', 'ring'],
      maxSockets: 0,
      inventoryType: 'Ring',
      rarities: ['normal', 'magic', 'rare', 'unique'],
      maxQuality: 0,
    });
  });

  it('gives nothing for no template, stops at a template met twice, and says so of a file the bundles lack', async () => {
    const none = { tags: [], maxSockets: 0, inventoryType: null, rarities: [], maxQuality: 0 };

    expect(await loadItemTemplate(source, '')).toEqual(none);
    await expect(loadItemTemplate(source, 'Metadata/Items/Missing')).rejects.toThrow(
      'item template not found: Metadata/Items/Missing.it, in the chain of Metadata/Items/Missing',
    );

    const odd = sourceOf({
      'Metadata/Items/Loop': 'extends "Metadata/Items/Loop"\nBase\n{\n\ttag = "loop"\n}\nQuality\n{\n\tmax_quality = high\n}\nSockets\n{\n\tsocket_info = "x 3 2:k 1:5:100"\n}\n',
      'Metadata/Items/Orphan': 'extends "Metadata/Items/Gone"\nBase\n{\n\ttag = "orphan"\n}\n',
    });

    expect(await loadItemTemplate(odd, 'Metadata/Items/Loop')).toEqual({ ...none, tags: ['loop'], maxSockets: 1 });
    // A parent the bundles lack is as wrong as the base's own.
    await expect(loadItemTemplate(odd, 'Metadata/Items/Orphan')).rejects.toThrow('item template not found: Metadata/Items/Gone.it, in the chain of Metadata/Items/Orphan');
  });

  it('reads each template file once across the bases that share it', async () => {
    const read: string[] = [];
    const counting: GgpkSource = { table: () => Promise.resolve([]), file: (path) => (read.push(path), templateFile(path)) };
    const files = new Map<string, Promise<ItemTemplateFile | null>>();

    await loadItemTemplate(counting, 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword', files);
    await loadItemTemplate(counting, 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/AbstractOneHandSword', files);

    expect(read.filter((path) => path.endsWith('AbstractWeapon.it'))).toHaveLength(1);
  });
});
