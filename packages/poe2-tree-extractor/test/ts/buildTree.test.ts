/** The TypeScript `buildTree` must reproduce the golden `data.json` exactly, serialized the same way the legacy extractor wrote it (`JSON.stringify` with no spacing). */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildTree  } from '../../src/buildTree';
import type {TreeExport} from '../../src/buildTree';
import { CACHE_DIR, GOLDEN_DIR, PATCH, TABLES_DIR, goldenDataAvailable, inputsAvailable } from '../pipeline';

const GOLDEN_DATA = join(GOLDEN_DIR, 'data.json');

const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

/** The tree less the fields newer than the golden data, which are compared on their own. */
function older(tree: TreeExport): TreeExport {
  const nodes = Object.fromEntries(
    Object.entries(tree.nodes).map(([id, node]) => {
      const rest = { ...node };

      delete rest.hideConnection;

      return [id, rest];
    }),
  );

  return { ...tree, nodes } as TreeExport;
}

describe.skipIf(!inputsAvailable() || !goldenDataAvailable())('buildTree reproduces the golden data.json', () => {
  let tree: TreeExport;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    tree = await buildTree(source);
  });

  it('matches the golden structure', () => {
    // Serialize then reparse so the pinned NaN bounds normalize to null, exactly
    // as the written file does - an in-memory NaN would spuriously differ.
    expect(JSON.parse(JSON.stringify(older(tree)))).toEqual(JSON.parse(readFileSync(GOLDEN_DATA, 'utf8')));
  });

  it("marks the nodes GGG's export draws no line to, where the older field marked them too", () => {
    const hidden = Object.entries(tree.nodes).filter(([, node]) => node.hideConnection).map(([id]) => id);

    // The 12 Smith of Kitava notables and the Duelist's 7 weapon masteries, as GGG's export has them.
    expect(hidden).toHaveLength(19);
    expect(hidden).toEqual(Object.entries(tree.nodes).filter(([, node]) => node.applyToArmour).map(([id]) => id));
    expect(tree.nodes['13437']?.name).toBe('Weapon Mastery: Conviction');
    expect(hidden).toContain('13437');
  });

  it('adds one to a value the description marks add_one, as poe2db shows it', () => {
    // The Mhacha's Gift: owl_feather_max_bonus_to_stack 2, "up to 3 Owl Feathers" on poe2db; Path of Building, which has
    // no add_one, shows 2.
    expect(tree.nodes['4367']?.stats[0]).toMatch(/^Dodging can expend up to 3 Owl Feathers/);
  });

  it('serializes to the golden bytes exactly (1:1)', () => {
    expect(sha(JSON.stringify(older(tree)))).toBe(sha(readFileSync(GOLDEN_DATA, 'utf8')));
  });
});
