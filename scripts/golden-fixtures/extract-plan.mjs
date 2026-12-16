// Which tables a golden-fixtures run decodes into .ggpk-extract/, and what its config.json says afterwards. Kept apart
// from setup.mjs, which only moves files, so the choice has tests.
import { mergeTableRequests } from '@poe2-toolkit/ggpk';

/** A request's columns are all in the extract's entry for that table, and its file is there. */
function held(entries, table, hasFile) {
  const columns = entries.get(table.name);

  return Boolean(columns) && table.columns.every((column) => columns.includes(column)) && hasFile(table.name);
}

/**
 * The tables to decode for `requested` (merged requests, each with its columns), given the extract's config.json
 * (`previous`, or null) and the `createdAt` of the schema the patch keeps in its bundle cache (`keptSchemaCreatedAt`, or
 * null when it keeps none). For the same patch the tables there stay (`keep`) and only those missing a requested column
 * or their file are decoded, with the columns they already had, so a run for a few extractors takes nothing from the
 * others. When the kept schema is not the one the extract was decoded with (or no longer there to tell), every table is
 * decoded, in one export, so one schema stands behind them all and the new one is kept only once all of them decode;
 * `refreshSchema` does the same with the latest schema. Another patch empties the extract: none of its tables may pass
 * for the new patch.
 */
export function planExport(previous, requested, { patch, refreshSchema = false, keptSchemaCreatedAt, hasFile }) {
  if (previous?.patch !== patch) {
    return { keep: false, decode: requested };
  }

  const before = previous.tables ?? [];
  const entries = new Map(before.map((table) => [table.name, table.columns]));
  const missing = requested.filter((table) => !held(entries, table, hasFile));

  if (refreshSchema || (missing.length > 0 && keptSchemaCreatedAt !== previous.schemaCreatedAt)) {
    return { keep: true, decode: mergeTableRequests([...before, ...requested]) };
  }

  const names = new Set(missing.map((table) => table.name));

  return { keep: true, decode: mergeTableRequests([...before.filter((table) => names.has(table.name)), ...missing]) };
}

/** The config.json after a run: the patch, the schema and every table the extract now holds, with its columns. */
export function configAfter(previous, { keep, decoded, patch, schemaCreatedAt }) {
  const tables = keep ? mergeTableRequests([...(previous?.tables ?? []), ...decoded]) : decoded;

  return { patch, schemaCreatedAt, tables };
}
