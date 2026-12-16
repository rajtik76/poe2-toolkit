/** The version of this package, as its package.json gives it. */

import { createRequire } from 'node:module';

/**
 * Read when called, not when the package is imported: a consumer that bundles the package moves this module away from
 * package.json, and only the export of tables, a Node tool, needs it. `src/` and `dist/` both sit beside package.json.
 */
export function packageVersion(): string {
  return (createRequire(import.meta.url)('../package.json') as { version: string }).version;
}
