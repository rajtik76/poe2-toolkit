/**
 * The column layout of the game's tables, from the community schema (poe-tool-dev/dat-schema), with the columns the
 * toolkit reads but the schema leaves unnamed given their names.
 */

import type { DatColumn } from './datTable.js';

/** The schema's latest build, the file `pathofexile-dat` reads too. */
const SCHEMA_URL = 'https://github.com/poe-tool-dev/dat-schema/releases/download/latest/schema.min.json';

/** The schema format this reader understands; the schema raises it on a breaking change. */
const SCHEMA_VERSION = 7;

/** The `validFor` bit of a table that Path of Exile 2 has. */
const POE2 = 2;

const FETCH_TIMEOUT_MS = 30_000;

export interface SchemaTable {
  name: string;
  validFor: number;
  columns: DatColumn[];
}

export interface TableSchema {
  version: number;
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
  { table: 'QuestStaticRewards', index: 1, name: 'WeaponPassives', type: 'i32' },
  { table: 'PassiveSkills', index: 50, name: 'ApplyToArmour', type: 'bool' },
  { table: 'PassiveSkills', index: 72, name: 'GrantedItem', type: 'foreignrow' },
];

/** @throws If the schema cannot be fetched or is of another format version. */
export async function loadSchema(): Promise<TableSchema> {
  const response = await fetch(SCHEMA_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

  if (!response.ok) {
    throw new Error(`table schema: HTTP ${response.status} from ${SCHEMA_URL}`);
  }

  const schema = (await response.json()) as TableSchema;

  if (schema.version !== SCHEMA_VERSION) {
    throw new Error(`table schema is format ${schema.version}, this package reads format ${SCHEMA_VERSION}: update @poe2-toolkit/ggpk`);
  }

  return schema;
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

    return correction && !column.name && column.type === correction.type && !column.array ? { ...column, name: correction.name } : column;
  });
}
