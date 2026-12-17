/**
 * The column layout of the game's tables, from the community schema (poe-tool-dev/dat-schema), with the columns the
 * toolkit reads but the schema leaves unnamed given their names.
 */

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomic } from './atomicWrite.js';
import type { DatColumn } from './datTable.js';
import { readIfThere } from './readIfThere.js';

/** The schema's latest build, the file `pathofexile-dat` reads too. A patch keeps the build it was first decoded with. */
const SCHEMA_URL = 'https://github.com/poe-tool-dev/dat-schema/releases/download/latest/schema.min.json';

/** The schema format this reader understands; the schema raises it on a breaking change. */
const SCHEMA_VERSION = 7;

/** The `validFor` bit of a table that Path of Exile 2 has. */
const POE2 = 2;

const FETCH_TIMEOUT_MS = 30_000;

/** The schema a patch's tables are decoded with, kept beside that patch's bundles. */
const SCHEMA_FILE = 'schema.json';

export interface SchemaTable {
  name: string;
  validFor: number;
  columns: DatColumn[];
}

export interface TableSchema {
  version: number;
  /** When dat-schema built this file, in seconds since 1970. */
  createdAt: number;
  tables: SchemaTable[];
}

interface Correction {
  table: string;
  index: number;
  name: string;
  type: string;
}

/**
 * Columns known by position only. Each is named when the schema still has it unnamed, at that index and of that type:
 * once the schema names it, or the index moves, the correction does nothing and the column is reported missing.
 */
const CORRECTIONS: readonly Correction[] = [
  // The ItemClassFlags value an item class needs for the category to apply to it (0 WEAPON, 5 ARMOUR; 8 for none).
  { table: 'SoulCoreStatCategories', index: 3, name: 'ItemClassFlag', type: 'i32' },
  // An equipment slot of the paper doll: its size in cells, its place in pixels at the 1600 px reference height, the cell.
  { table: 'ItemBoxPaperDollInventoryLayout', index: 3, name: 'Width', type: 'i32' },
  { table: 'ItemBoxPaperDollInventoryLayout', index: 4, name: 'Height', type: 'i32' },
  { table: 'ItemBoxPaperDollInventoryLayout', index: 5, name: 'X', type: 'i32' },
  { table: 'ItemBoxPaperDollInventoryLayout', index: 6, name: 'Y', type: 'i32' },
  { table: 'ItemBoxPaperDollInventoryLayout', index: 7, name: 'CellSize', type: 'i32' },
  { table: 'QuestStaticRewards', index: 1, name: 'WeaponPassives', type: 'i32' },
  // The game draws no line to the node (GGG's tree export: `hideConnection`). dat-schema#273 names it so.
  { table: 'PassiveSkills', index: 50, name: 'HideConnection', type: 'bool' },
  { table: 'PassiveSkills', index: 72, name: 'GrantedItem', type: 'foreignrow' },
];

/**
 * Old names of columns, read by them still: a column a release of the toolkit named one way and the schema (or a
 * correction) another. A column list naming the old name keeps decoding, its value the column's.
 */
const ALIASES: readonly { table: string; name: string; alias: string }[] = [
  // tree-extractor 2.5 and before read it as ApplyToArmour: the same column, misnamed.
  { table: 'PassiveSkills', name: 'HideConnection', alias: 'ApplyToArmour' },
];

/** @throws If the schema is of another format version, saying how to get one of this format. */
function checkVersion(schema: TableSchema, fix: string): TableSchema {
  if (schema.version !== SCHEMA_VERSION) {
    throw new Error(`table schema is format ${schema.version}, this package reads format ${SCHEMA_VERSION}: ${fix}`);
  }

  return schema;
}

/** The schema's latest build, as text. @throws If it cannot be fetched. */
async function fetchSchema(): Promise<string> {
  const response = await fetch(SCHEMA_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

  if (!response.ok) {
    throw new Error(`table schema: HTTP ${response.status} from ${SCHEMA_URL}`);
  }

  return response.text();
}

/** The schema a patch's tables are decoded with, and where it is kept. */
export interface PatchSchema {
  schema: TableSchema;
  /** `<dir>/schema.json`. */
  path: string;
  /** True when it was read from `path`, false when fetched just now and not kept yet. */
  kept: boolean;
  /** Keeps a schema fetched just now as the patch's, in place of the one before. Does nothing for one read from `path`. */
  keep(): Promise<void>;
}

/**
 * The schema of one patch, kept as `<dir>/schema.json`: read from there when it is there, so a patch's tables always
 * decode with the schema they were first decoded with, offline too. Otherwise, or with `refresh`, the latest build is
 * fetched; it takes the place of the file only on {@link PatchSchema.keep}, which the caller does once the tables decode
 * with it, so a build that does not fit the patch never replaces one that does.
 *
 * @throws If the schema cannot be fetched, or it or the kept file is of another format version.
 */
export async function patchSchema(dir: string, refresh = false): Promise<PatchSchema> {
  const path = join(dir, SCHEMA_FILE);
  const kept = refresh ? null : await readIfThere(path);

  if (kept !== null) {
    const schema = checkVersion(JSON.parse(kept) as TableSchema, `export again with refreshSchema to replace ${path}`);

    return { schema, path, kept: true, keep: async () => undefined };
  }

  const text = await fetchSchema();
  const schema = checkVersion(JSON.parse(text) as TableSchema, 'update @poe2-toolkit/ggpk');

  async function keep(): Promise<void> {
    await mkdir(dir, { recursive: true });
    await writeFileAtomic(path, text);
  }

  return { schema, path, kept: false, keep };
}

/**
 * The columns of a Path of Exile 2 table, corrections applied.
 *
 * @throws If the schema has no such table.
 */
export function tableColumns(schema: TableSchema, name: string): DatColumn[] {
  const found = schema.tables.filter((table) => table.name === name);
  const table = found.find((entry) => entry.validFor & POE2) ?? found[0];

  if (!table) {
    throw new Error(`the schema has no table "${name}"`);
  }

  return table.columns.map((column, index) => {
    const correction = CORRECTIONS.find((entry) => entry.table === name && entry.index === index);
    const named = correction && !column.name && column.type === correction.type && !column.array ? { ...column, name: correction.name } : column;
    const aliases = ALIASES.filter((entry) => entry.table === name && entry.name === named.name).map((entry) => entry.alias);

    return aliases.length > 0 ? { ...named, aliases } : named;
  });
}
