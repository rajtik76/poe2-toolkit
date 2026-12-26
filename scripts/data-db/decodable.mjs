// Which of a patch's tables its schema can read. dat-schema follows a new patch with a delay: a table whose row changed
// does not decode until it does, and `exportTables` stops at the first one. Research needs the thousand others now.

// The decoder itself, which the package does not export: a table is readable when it reads it.
import { tableColumns } from '../../packages/poe2-ggpk/dist/datSchema.js';
import { readDatRows } from '../../packages/poe2-ggpk/dist/datTable.js';

/**
 * Splits `tables` into those that decode with `schema` and those that do not, each with the decoder's reason. `readFile`
 * gives a file of the patch by its path, or null.
 */
export async function decodableTables(tables, schema, readFile) {
  const readable = [];
  const skipped = [];

  for (const name of tables) {
    try {
      const bytes = await readFile(`data/balance/${name.toLowerCase()}.datc64`);

      if (!bytes) {
        throw new Error('the patch does not serve its file');
      }

      readDatRows(bytes, tableColumns(schema, name));
      readable.push(name);
    } catch (error) {
      skipped.push({ name, reason: error.message });
    }
  }

  return { readable, skipped };
}
