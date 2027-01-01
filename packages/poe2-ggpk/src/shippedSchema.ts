/** The table schema this package ships: a copy of one dat-schema build, `schema/schema.json` (`npm run schema:update`). */

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

/**
 * The file's text. Resolved when called, as `packageVersion` is, and not by `new URL`, which a consumer's bundler would
 * take for an asset of its own. `src/` and `dist/` both sit beside `schema/`.
 */
export function shippedSchema(): Promise<string> {
  return readFile(createRequire(import.meta.url).resolve('../schema/schema.json'), 'utf8');
}
