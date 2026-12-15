import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { GGPK_TABLES } from '../src/tables.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

/** Every table name the source asks its GGPK source for, as `source.table('Name')` or the build's `table<Row>('Name')`. */
function tablesRead(): string[] {
  const names = new Set<string>();

  for (const file of readdirSync(SRC).filter((name) => name.endsWith('.ts'))) {
    for (const match of readFileSync(join(SRC, file), 'utf8').matchAll(/\btable(?:<[^>]*>)?\('([A-Za-z0-9]+)'\)/g)) {
      names.add(match[1]!);
    }
  }

  return [...names].sort();
}

describe('GGPK_TABLES', () => {
  it('lists exactly the tables the extractor reads', () => {
    expect([...GGPK_TABLES].sort()).toEqual(tablesRead());
  });
});
