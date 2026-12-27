/** The item templates (`Metadata/Items/**\/*.it`): read as the game writes them, their chain and its fields. */

import { describe, expect, it } from 'vitest';

import { itemTemplateChain, parseItemTemplate, templateField, templateMaxQuality, templateMaxSockets, templatePath } from '../../src/itemTemplates.js';
import type { ItemTemplateFile } from '../../src/itemTemplates.js';
import type { GgpkSource } from '../../src/source.js';

/** UTF-16LE behind a byte order mark, as the game's `.it` files are. */
const utf16 = (text: string): Uint8Array => new Uint8Array(Buffer.from(`\uFEFF${text}`, 'utf16le'));

const TEMPLATES: Record<string, string> = {
  'Metadata/Items/Item': 'version 3\r\nabstract\r\nextends "nothing"\r\n\r\nBase\r\n{\r\n\ttag = "default"\r\n}\r\n',
  'Metadata/Items/Gems/AbstractSkillGem': 'extends "Metadata/Items/Item"\nBase\n{\n\ttag = "gem"\n\tx_size = 1\n}\nQuality\n{\n\tmax_quality = 20\n}\nclient\n{\n\tBase\n\t{\n\t\ttag = "drawn_only"\n\t}\n}\n',
  'Metadata/Items/Gems/ActiveSkillGem': 'extends "Metadata/Items/Gems/AbstractSkillGem"\nSockets\n{\n\tsocket_info = "2:0:100 3:5:30 4:30:5 5:50:1 6:9999:1"\n}\n',
  'Metadata/Items/Gems/SupportSkillGem': 'extends "Metadata/Items/Gems/AbstractSkillGem"\nSockets\n{\n}\nQuality\n{\n\tmax_quality = 0\n}\n',
  'Metadata/Items/Odd': 'extends "Metadata/Items/Odd"\nSockets\n{\n\tsocket_info = "x 3 2:k 1:5:100"\n}\n',
  'Metadata/Items/Orphan': 'extends "Metadata/Items/Gone"\n',
};

/** Serves the templates by path in any case, the root as UTF-8; `read` lists the paths asked for. */
function sourceOf(read: string[] = []): GgpkSource {
  return {
    table: () => Promise.resolve([]),
    file: (path) => {
      read.push(path);
      const id = Object.keys(TEMPLATES).find((key) => `${key}.it`.toLowerCase() === path.toLowerCase());

      return Promise.resolve(id === undefined ? null : id === 'Metadata/Items/Item' ? new TextEncoder().encode(TEMPLATES[id]) : utf16(TEMPLATES[id]!));
    },
  };
}

describe('parseItemTemplate', () => {
  it('reads the template it extends and each component, a repeated field in order, client blocks left out', () => {
    expect(parseItemTemplate('extends "A"\nBase\n{\n\ttag = "sword"\n\ttag = "two_hand_weapon"\n}\nclient\n{\n\tBase\n\t{\n\t\ttag = "drawn_only"\n\t}\n}\n')).toEqual({
      extends: 'A',
      components: { Base: { tag: ['sword', 'two_hand_weapon'] } },
    });
  });

  it('keeps an empty component, which leaves the parent its fields', () => {
    expect(parseItemTemplate(TEMPLATES['Metadata/Items/Gems/SupportSkillGem']!).components['Sockets']).toEqual({});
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

describe('itemTemplateChain', () => {
  it('gives the files root first, whatever the case of the id', async () => {
    const chain = await itemTemplateChain(sourceOf(), 'metadata/items/gems/activeskillgem');

    expect(chain.map((file) => file.components['Base']?.['tag'] ?? [])).toEqual([['default'], ['gem'], []]);
  });

  it('gives nothing for no template and stops at one met twice', async () => {
    expect(await itemTemplateChain(sourceOf(), '')).toEqual([]);
    expect(await itemTemplateChain(sourceOf(), 'Metadata/Items/Odd')).toHaveLength(1);
  });

  it("says so of a file the bundles lack, the base's own or a parent", async () => {
    await expect(itemTemplateChain(sourceOf(), 'Metadata/Items/Missing')).rejects.toThrow('item template not found: Metadata/Items/Missing.it, in the chain of Metadata/Items/Missing');
    await expect(itemTemplateChain(sourceOf(), 'Metadata/Items/Orphan')).rejects.toThrow('item template not found: Metadata/Items/Gone.it, in the chain of Metadata/Items/Orphan');
  });

  it('reads each file once across the chains that share it', async () => {
    const read: string[] = [];
    const files = new Map<string, Promise<ItemTemplateFile | null>>();

    await itemTemplateChain(sourceOf(read), 'Metadata/Items/Gems/ActiveSkillGem', files);
    await itemTemplateChain(sourceOf(read), 'Metadata/Items/Gems/SupportSkillGem', files);

    expect(read).toHaveLength(4);
  });
});

describe('templateField', () => {
  it("takes the child's value over the parent's, the parent's where the child has none", async () => {
    const support = await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/SupportSkillGem');
    const active = await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/ActiveSkillGem');

    expect([support, active].map((chain) => templateField(chain, 'Quality', 'max_quality'))).toEqual(['0', '20']);
    expect(templateField(active, 'Quality', 'min_quality')).toBeUndefined();
  });
});

describe('templateMaxQuality', () => {
  it("is the template's, 0 without a Quality component", async () => {
    expect(templateMaxQuality(await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/ActiveSkillGem'))).toBe(20);
    expect(templateMaxQuality(await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/SupportSkillGem'))).toBe(0);
    expect(templateMaxQuality(await itemTemplateChain(sourceOf(), 'Metadata/Items/Item'))).toBe(0);
  });
});

describe('templateMaxSockets', () => {
  it('counts the sockets that roll, not those at level 9999, and none without any', async () => {
    expect(templateMaxSockets(await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/ActiveSkillGem'))).toBe(5);
    expect(templateMaxSockets(await itemTemplateChain(sourceOf(), 'Metadata/Items/Gems/SupportSkillGem'))).toBe(0);
    expect(templateMaxSockets(await itemTemplateChain(sourceOf(), 'Metadata/Items/Odd'))).toBe(1);
  });
});
