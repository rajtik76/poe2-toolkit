/**
 * The column layout of the game's tables, from the community schema (poe-tool-dev/dat-schema): the build this package
 * ships, which its release was tested with, or the latest on request.
 */

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomic } from './atomicWrite.js';
import type { DatColumn } from './datTable.js';
import { readIfThere } from './readIfThere.js';
import { shippedSchema } from './shippedSchema.js';

/** The schema's latest build, the file `pathofexile-dat` reads too. */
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

/**
 * Old names of columns, read by them still: a column a release of the toolkit named one way and the schema another. A
 * column list naming the old name keeps decoding, its value the column's.
 */
const ALIASES: readonly { table: string; name: string; alias: string }[] = [
  // tree-extractor 2.5 and before read it as ApplyToArmour: the same column, misnamed.
  { table: 'PassiveSkills', name: 'HideConnection', alias: 'ApplyToArmour' },
  // tree-extractor reads it by the name this package gave it before poe-tool-dev/dat-schema#278 named it.
  { table: 'PassiveSkillQuestStaticRewards', name: 'QuestIcon', alias: 'Icon' },
];

/** The schema's latest build, as text. @throws If it cannot be fetched. */
async function fetchSchema(): Promise<string> {
  const response = await fetch(SCHEMA_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

  if (!response.ok) {
    throw new Error(`table schema: HTTP ${response.status} from ${SCHEMA_URL}`);
  }

  return response.text();
}

/** The schema a patch's tables are decoded with. */
export interface PatchSchema {
  schema: TableSchema;
  /** True for the latest build, fetched just now. */
  latest: boolean;
  /** Keeps the schema as the patch's `<dir>/schema.json`. Does nothing for the one kept there already. */
  keep(): Promise<void>;
}

/**
 * The schema to decode one patch with: the build this package ships, so that everybody on one version of it decodes alike
 * and a change in dat-schema breaks no release, or the one kept as `<dir>/schema.json` where that is newer, fetched by an
 * earlier `refresh`. With `refresh`, the latest build. It takes the place of the kept file only on
 * {@link PatchSchema.keep}, which the caller does once the tables decode with it, so a build that does not fit the patch
 * never replaces one that does.
 *
 * @throws With `refresh`, if the schema cannot be fetched or is of another format version.
 */
export async function patchSchema(dir: string, refresh = false): Promise<PatchSchema> {
  const path = join(dir, SCHEMA_FILE);

  async function keep(text: string): Promise<void> {
    await mkdir(dir, { recursive: true });
    await writeFileAtomic(path, text);
  }

  if (refresh) {
    const text = await fetchSchema();
    const schema = JSON.parse(text) as TableSchema;

    if (schema.version !== SCHEMA_VERSION) {
      throw new Error(`table schema is format ${schema.version}, this package reads format ${SCHEMA_VERSION}: update @poe2-toolkit/ggpk`);
    }

    return { schema, latest: true, keep: () => keep(text) };
  }

  const text = await shippedSchema();
  const shipped = JSON.parse(text) as TableSchema;
  const keptText = await readIfThere(path);
  const kept = keptText === null ? null : (JSON.parse(keptText) as TableSchema);

  // One of another format was kept by another version of this package: the shipped one takes its place.
  if (kept !== null && kept.version === SCHEMA_VERSION && kept.createdAt >= shipped.createdAt) {
    return { schema: kept, latest: false, keep: async () => undefined };
  }

  return { schema: shipped, latest: false, keep: () => keep(text) };
}

/**
 * The columns of a Path of Exile 2 table, each with the old names it is read by too.
 *
 * @throws If the schema has no such table.
 */
export function tableColumns(schema: TableSchema, name: string): DatColumn[] {
  const found = schema.tables.filter((table) => table.name === name);
  const table = found.find((entry) => entry.validFor & POE2) ?? found[0];

  if (!table) {
    throw new Error(`the schema has no table "${name}"`);
  }

  return table.columns.map((column) => {
    const aliases = ALIASES.filter((entry) => entry.table === name && entry.name === column.name).map((entry) => entry.alias);

    return aliases.length > 0 ? { ...column, aliases } : column;
  });
}

/**
 * The names of a Path of Exile 2 enumeration, by the value a column holds: `ModDomains` 28 is `UNVEILED`. A value without
 * a name is left out. The schema is the one a patch was decoded with, `<cacheDir>/<patch>/schema.json`. PoE1 and PoE2
 * share many of the lists, so a name may describe PoE1's rows alone.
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
