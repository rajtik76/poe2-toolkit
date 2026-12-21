import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GEM_SKILL_COLUMNS } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { GGPK_COLUMNS, GGPK_TABLES } from '../src/tables.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

/** The source, every file joined. */
function sourceText(): string {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => readFileSync(join(SRC, name), 'utf8'))
    .join('\n');
}

/** What ggpk's `gemSkills` reads, where the source calls it: its tables and columns are the extractor's to decode too. */
const SHARED = /\bgemSkills\(/.test(sourceText()) ? GEM_SKILL_COLUMNS : [];

/** Every table name the source asks its GGPK source for, as `source.table('Name')` or the build's `table<Row>('Name')`. */
function tablesRead(): string[] {
  const names = new Set<string>();

  for (const match of sourceText().matchAll(/\btable(?:<[^>]*>)?\('([A-Za-z0-9]+)'\)/g)) {
    names.add(match[1]!);
  }

  SHARED.forEach(({ name }) => names.add(name));

  return [...names].sort();
}

describe('GGPK_TABLES', () => {
  it('lists exactly the tables the extractor reads', () => {
    expect([...GGPK_TABLES].sort()).toEqual(tablesRead());
  });
});

/** Whether a column of a table is named in the source as a whole word, or read by ggpk's `gemSkills` for it. */
function named(table: string, column: string): boolean {
  return new RegExp(`\\b${column}\\b`).test(sourceText()) || SHARED.some(({ name, columns }) => name === table && columns.includes(column));
}

describe('GGPK_COLUMNS', () => {
  it('has the tables of GGPK_TABLES, each once', () => {
    expect(GGPK_COLUMNS.map((table) => table.name).sort()).toEqual([...GGPK_TABLES].sort());
  });

  it('names only columns the source names', () => {
    const unnamed = GGPK_COLUMNS.flatMap(({ name, columns }) => columns.filter((column) => !named(name, column)).map((column) => `${name}.${column}`));

    expect(unnamed).toEqual([]);
  });

  it("has every column ggpk's gemSkills reads for it", () => {
    const missing = SHARED.flatMap(({ name, columns }) =>
      columns.filter((column) => !GGPK_COLUMNS.find((table) => table.name === name)?.columns.includes(column)).map((column) => `${name}.${column}`),
    );

    expect(missing).toEqual([]);
  });
});
