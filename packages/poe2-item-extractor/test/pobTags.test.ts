/** Optional validation: each base's `tags` are checked 1:1 against Path of Building's `Data/Bases` tag sets. */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildItems } from '../src/buildItems';

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? '/nonexistent/poe2-ggpk-extract';
const POB = process.env.POE2_POB_DIR ?? '/nonexistent/PathOfBuilding-PoE2';
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const BASES_DIR = join(POB, 'src/Data/Bases');

/**
 * Tags Path of Building adds by hand to every belt and ring, which the game grants at runtime and no data holds
 * (`Export/Scripts/bases.lua`): left out of the comparison.
 */
const POB_ONLY = new Set(['genesis_tree_caster', 'genesis_tree_minion']);

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'BaseItemTypes.json')) && existsSync(BASES_DIR);
}

function readPobTags(): Map<string, Set<string>> {
  const byName = new Map<string, Set<string>>();
  // Keyed by the base's metadata id; its name is a field. The first base of a name wins, as in buildItems.
  const entry = /itemBases\["([^"]+)"\]\s*=\s*\{([\s\S]*?)\n\}/g;
  const nameField = /\bname\s*=\s*"([^"]+)"/;
  const tagsBlock = /tags\s*=\s*\{([^}]*)\}/;
  const tagName = /(\w+)\s*=\s*true/g;

  for (const file of readdirSync(BASES_DIR).filter((name) => name.endsWith('.lua'))) {
    const text = readFileSync(join(BASES_DIR, file), 'utf8');

    for (const [, , body] of text.matchAll(entry)) {
      const name = nameField.exec(body ?? '')?.[1];
      const block = tagsBlock.exec(body ?? '');

      if (name !== undefined && block && !byName.has(name)) {
        byName.set(name, new Set([...(block[1] ?? '').matchAll(tagName)].map((m) => m[1]!)));
      }
    }
  }

  return byName;
}

function compared(tags: Iterable<string>): string {
  return [...tags].filter((tag) => !POB_ONLY.has(tag)).sort().join(',');
}

describe.skipIf(!available())('item tags match Path of Building', () => {
  it('agrees with PoB on the tags of every base', async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    const items = await buildItems(source);
    const pob = readPobTags();

    const mismatches: string[] = [];
    let checked = 0;

    for (const [name, tags] of pob) {
      const item = items[name];

      if (!item || item.rarity !== 'normal') {
        continue; // uniques carry no tags; names PoB has but the extract does not are skipped
      }

      checked += 1;
      const derived = compared(item.tags);
      const expected = compared(tags);

      if (derived !== expected) {
        mismatches.push(`${name}: got [${derived}] expected [${expected}]`);
      }
    }

    expect(mismatches).toEqual([]);
    // Names that match: a change of PoB's format must not leave nothing to compare.
    expect(checked).toBeGreaterThan(1000);
  });
});
