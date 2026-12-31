/** Cross-extractor join: the mods that can roll on an item. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildItems } from '../src/buildItems';
import { withIds } from './ids';
import { templateFile } from './templates';

interface JoinMod {
  domain: string;
  domainId: number | null;
  spawnWeights: { tag: string; weight: number }[];
}

/**
 * The join exactly as both package READMEs document it: a mod rolls on an item when it shares the item's mod domain
 * (by number: an unnamed domain has no name to match) and the first of its spawn weights whose tag the item carries is
 * positive.
 */
function compatibleMods(item: { modDomainId: number | null; tags: string[] }, mods: Record<string, JoinMod>): string[] {
  return Object.entries(mods)
    .filter(([, mod]) => {
      if (item.modDomainId === null || mod.domainId !== item.modDomainId) {
        return false;
      }

      const gate = mod.spawnWeights.find((sw) => sw.tag === 'default' || item.tags.includes(sw.tag));

      return gate != null && gate.weight > 0;
    })
    .map(([id]) => id);
}

const TABLES: Record<string, TableRow[]> = withIds({
  BaseItemTypes: [
    { Unmodifiable: false, Name: 'Vaal Cuirass', ItemClass: 0, ItemVisualIdentity: 0, ModDomain: 1, Tags: [0], InheritsFrom: 'Metadata/Items/Armours/AbstractArmour' },
    { Name: 'Grand Life Flask', ItemClass: 1, ItemVisualIdentity: 1, ModDomain: 2, InheritsFrom: 'Metadata/Items/Flasks/AbstractLifeFlask' },
    { Name: 'Iron Ring', ItemClass: 2, ItemVisualIdentity: 2, ModDomain: 1, InheritsFrom: 'Metadata/Items/Rings/AbstractRing' },
    // An unnamed domain: modDomain null, modDomainId 6.
    { Name: 'Waystone (Tier 1)', ItemClass: 3, ItemVisualIdentity: 3, ModDomain: 6 },
    // A base no mod has the domain of.
    { Name: 'Chaos Orb', ItemClass: 4, ItemVisualIdentity: 4 },
  ],
  ItemClasses: [
    { Id: 'Body Armour', CanBeCorrupted: true, CanBeFractured: true },
    { Id: 'LifeFlask', CanBeCorrupted: true, CanBeFractured: true },
    { Id: 'Ring', CanBeCorrupted: true, CanBeFractured: true },
    { Id: 'Map', CanBeCorrupted: true, CanBeFractured: true },
    { Id: 'StackableCurrency', CanBeCorrupted: false, CanBeFractured: false },
  ],
  Tags: [{ Id: 'str_armour' }],
  ItemVisualIdentity: [
    { Id: 'Cuirass', DDSFile: 'Art/cuirass.dds' },
    { Id: 'Flask', DDSFile: 'Art/flask.dds' },
    { Id: 'Ring', DDSFile: 'Art/ring.dds' },
    { Id: 'Waystone', DDSFile: 'Art/waystone.dds' },
    { Id: 'Chaos', DDSFile: 'Art/chaos.dds' },
  ],
  AttributeRequirements: [],
  UniqueStashLayout: [],
  Words: [],
  UniqueStashTypes: [],
  FlavourText: [],
});

const source: GgpkSource = {
  table: (name: string) => Promise.resolve(TABLES[name] ?? []),
  file: templateFile,
};

const MODS: Record<string, JoinMod> = {
  // Flask domain, gates on life_flask - a life flask only.
  FlaskLife: { domain: 'Flask', domainId: 2, spawnWeights: [{ tag: 'life_flask', weight: 1 }, { tag: 'default', weight: 0 }] },
  // Item domain, universal default weight - any Item-domain gear.
  ItemFireResist: { domain: 'Item', domainId: 1, spawnWeights: [{ tag: 'default', weight: 1000 }] },
  // Item domain, armour-only: gates on str_armour, blocked elsewhere by default 0.
  ItemArmour: { domain: 'Item', domainId: 1, spawnWeights: [{ tag: 'str_armour', weight: 800 }, { tag: 'default', weight: 0 }] },
  // Item domain, weapon-only: no gear here carries `weapon`, so default 0 blocks it.
  ItemWeaponPhys: { domain: 'Item', domainId: 1, spawnWeights: [{ tag: 'weapon', weight: 900 }, { tag: 'default', weight: 0 }] },
  // First-match-wins: str_armour 0 blocks on the cuirass even though default is positive.
  ItemBlockedOnArmour: { domain: 'Item', domainId: 1, spawnWeights: [{ tag: 'str_armour', weight: 0 }, { tag: 'default', weight: 500 }] },
  // Foreign domain with a fat default weight - the classic leak. Must match nothing.
  MonsterLeak: { domain: 'Monster', domainId: 3, spawnWeights: [{ tag: 'default', weight: 5000 }] },
  // A waystone's mod: its domain has no name.
  MapCrit: { domain: '6', domainId: 6, spawnWeights: [{ tag: 'default', weight: 1 }] },
  // A mod without a domain.
  NoDomain: { domain: 'Unknown', domainId: null, spawnWeights: [{ tag: 'default', weight: 1 }] },
};

describe('joining items to mods', () => {
  it('rolls only Flask-domain, life-gated mods on a life flask', async () => {
    const items = await buildItems(source);
    const flask = items['Grand Life Flask'];

    expect(flask?.modDomain).toBe('Flask');
    expect(compatibleMods(flask!, MODS)).toEqual(['FlaskLife']);
  });

  it('rolls Item-domain gear mods on a body armour and never the flask or a foreign-domain mod', async () => {
    const items = await buildItems(source);
    const cuirass = items['Vaal Cuirass'];

    expect(cuirass?.modDomain).toBe('Item');
    // FireResist (default) and Armour (str_armour) roll; weapon and the
    // first-match-blocked mod do not; the flask and Monster mods are wrong-domain.
    expect(compatibleMods(cuirass!, MODS).sort()).toEqual(['ItemArmour', 'ItemFireResist']);
  });

  it('gates a ring to Item-domain default mods, excluding armour- and weapon-specific ones', async () => {
    const items = await buildItems(source);
    const rolls = compatibleMods(items['Iron Ring']!, MODS);

    expect(rolls).toContain('ItemFireResist'); // universal default weight
    expect(rolls).not.toContain('ItemArmour'); // str_armour gate, default 0
    expect(rolls).not.toContain('ItemWeaponPhys'); // weapon gate, default 0
    expect(rolls).not.toContain('FlaskLife'); // wrong domain
  });

  it('never leaks a foreign-domain mod despite its positive default weight', async () => {
    const items = await buildItems(source);

    for (const name of ['Vaal Cuirass', 'Grand Life Flask', 'Iron Ring']) {
      expect(compatibleMods(items[name]!, MODS)).not.toContain('MonsterLeak');
    }
  });

  it("rolls a waystone's mods on it by the domain's number, which has no name; nothing on a base without a domain", async () => {
    const items = await buildItems(source);

    expect(items['Waystone (Tier 1)']).toMatchObject({ modDomain: null, modDomainId: 6 });
    expect(compatibleMods(items['Waystone (Tier 1)']!, MODS)).toEqual(['MapCrit']);
    expect(compatibleMods(items['Chaos Orb']!, MODS)).toEqual([]);
  });

  it('honours first-match-wins: a leading zero weight blocks even with a positive default', async () => {
    const items = await buildItems(source);

    // The cuirass carries str_armour, so ItemBlockedOnArmour's first gate (weight 0) wins.
    expect(compatibleMods(items['Vaal Cuirass']!, MODS)).not.toContain('ItemBlockedOnArmour');
    // The ring lacks str_armour, so the same mod falls through to default 500 and rolls.
    expect(compatibleMods(items['Iron Ring']!, MODS)).toContain('ItemBlockedOnArmour');
  });
});
