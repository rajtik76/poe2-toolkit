/**
 * The lines every code sample opens with: the patch and where its files go, the tables the extractors read decoded once
 * per patch (exportTables decodes only what the folder lacks), and the source over them. `tables` is the expression of
 * the tables to decode, e.g. an extractor's `GGPK_COLUMNS`.
 */
export function sourceSetup(patch: string, tables: string): string {
  return `// The patch, and where its decoded tables and the downloaded game files go
const patch = '${patch}';
const tablesDir = './tables/English';
const cacheDir = './.cache';

// The tables it reads, decoded once per patch: a later run decodes only what is missing
await exportTables({ patch, tables: ${tables}, tablesDir, cacheDir });
const source = await createCdnSource({ patch, tablesDir, cacheDir });`;
}
