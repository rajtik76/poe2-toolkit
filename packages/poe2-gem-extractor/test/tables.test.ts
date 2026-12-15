import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { GGPK_COLUMNS, GGPK_TABLES } from '../src/tables.js';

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

/** Whether `word` is in the source as a whole word: a column the extractor reads is named there. */
function named(word: string): boolean {
  const src = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => readFileSync(join(SRC, name), 'utf8'))
    .join('\n');

  return new RegExp(`\\b${word}\\b`).test(src);
}

describe('GGPK_COLUMNS', () => {
  it('has the tables of GGPK_TABLES, each once', () => {
    expect(GGPK_COLUMNS.map((table) => table.name).sort()).toEqual([...GGPK_TABLES].sort());
  });

  it('names only columns the source names', () => {
    const unnamed = GGPK_COLUMNS.flatMap(({ name, columns }) => columns.filter((column) => !named(column)).map((column) => `${name}.${column}`));

    expect(unnamed).toEqual([]);
  });
});
