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

/**
 * The oldest schema build this package decodes with, in seconds since 1970: dat-schema's release of 2026-12-17 10:32:21
 * UTC (poe-tool-dev/dat-schema#273), the first to name every column the toolkit reads. A patch kept with an older build
 * is decoded with the latest in its place, as with `refresh`.
 */
export const MIN_SCHEMA_CREATED_AT = 1_797_503_541;

export interface SchemaTable {
  name: string;
  validFor: number;
  columns: DatColumn[];
}

/** A list of names a column of type `enumrow` holds the places of. */
export interface SchemaEnumeration {
  name: string;
  validFor: number;
  /** The value of the first name: 1 for `ModDomains`, 0 for `GemTypes`. */
  indexing: number;
  /** The names in order, `null` for a value without one. */
  enumerators: (string | null)[];
}

export interface TableSchema {
  version: number;
  /** When dat-schema built this file, in seconds since 1970. */
  createdAt: number;
  tables: SchemaTable[];
  enumerations?: SchemaEnumeration[];
}

interface Correction {
  table: string;
  index: number;
  name: string;
  type: string;
}

/**
 * Columns known by position only. Each is named while the schema has it unnamed, at that index and of that type: once the
 * schema names it, or the index moves, the correction does nothing and the column is reported missing.
 */
const CORRECTIONS: readonly Correction[] = [
  // Milliseconds an attack takes beyond its weapon's, "Added Attack Time: +1.00s". Path of Building's spec names it so.
  { table: 'GrantedEffectsPerLevel', index: 23, name: 'AdditionalAttackTime', type: 'i32' },
  // What the passive tree says of a quest's passive, and its icon: "Unlocked in Act 1", "Find Beira in Clearfell". Named as in Path of Building's spec.
  { table: 'PassiveSkillQuestStaticRewards', index: 2, name: 'UnlockText', type: 'string' },
  { table: 'PassiveSkillQuestStaticRewards', index: 4, name: 'Description', type: 'string' },
  { table: 'PassiveSkillQuestStaticRewards', index: 6, name: 'Icon', type: 'string' },
];

/**
 * Old names of columns, read by them still: a column a release of the toolkit named one way and the schema another. A column list naming the old name keeps decoding, its value the column's.
 */
const ALIASES: readonly { table: string; name: string; alias: string }[] = [
  // tree-extractor 2.5 and before read it as ApplyToArmour: the same column, misnamed.
  { table: 'PassiveSkills', name: 'HideConnection', alias: 'ApplyToArmour' },
  // Named here by its position (CORRECTIONS) until poe-tool-dev/dat-schema#278 named it, 2026-12-31.
  { table: 'PassiveSkillQuestStaticRewards', name: 'QuestIcon', alias: 'Icon' },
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
 * decode with the schema they were first decoded with, offline too. Otherwise, with `refresh`, or where the kept build
 * is older than {@link MIN_SCHEMA_CREATED_AT} (it names some columns the toolkit reads by position only), the latest build is
 * fetched; it takes the place of the file only on {@link PatchSchema.keep}, which the caller does once the tables decode
 * with it, so a build that does not fit the patch never replaces one that does.
 *
 * @throws If the schema cannot be fetched, or it or the kept file is of another format version.
 */
export async function patchSchema(dir: string, refresh = false): Promise<PatchSchema> {
  const path = join(dir, SCHEMA_FILE);
  const kept = refresh ? null : await readIfThere(path);

  const keptSchema = kept === null ? null : checkVersion(JSON.parse(kept) as TableSchema, `export again with refreshSchema to replace ${path}`);

  // One older than the toolkit reads names some of its columns by position only: the latest takes its place.
  if (keptSchema !== null && keptSchema.createdAt >= MIN_SCHEMA_CREATED_AT) {
    return { schema: keptSchema, path, kept: true, keep: async () => undefined };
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
 * The columns of a Path of Exile 2 table, corrections applied, each with the old names it is read by too.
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

/**
 * The names of a Path of Exile 2 enumeration, by the value a column holds: `ModDomains` 28 is `UNVEILED`. A value without
 * a name is left out. The schema is a patch's own, `<cacheDir>/<patch>/schema.json`. PoE1 and PoE2 share many of the
 * lists, so a name may describe PoE1's rows alone.
 *
 * @throws If the schema has no such enumeration.
 */
export function schemaEnum(schema: Pick<TableSchema, 'enumerations'>, name: string): Record<number, string> {
  const found = (schema.enumerations ?? []).filter((each) => each.name === name);
  const enumeration = found.find((each) => each.validFor & POE2) ?? found[0];

  if (!enumeration) {
    throw new Error(`the schema has no enumeration "${name}"`);
  }

  return Object.fromEntries(enumeration.enumerators.flatMap((value, at) => (value === null ? [] : [[at + enumeration.indexing, value]])));
}
