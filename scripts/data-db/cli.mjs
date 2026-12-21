// What the query scripts share: which database a command line names.

import { join } from 'node:path';

import { dataDbPaths, defaultExtract } from './build.mjs';

/**
 * The database the arguments name and the arguments left: `--db <file>`, else `--patch <version>`'s in the extract,
 * else the extract's own patch's.
 */
export function dbOf(args, { extract, patch } = defaultExtract()) {
  const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const named = new Set(['--db', '--patch'].flatMap((flag) => (args.includes(flag) ? [args.indexOf(flag), args.indexOf(flag) + 1] : [])));
  const rest = args.filter((_, index) => !named.has(index));
  const file = value('--db');
  const version = value('--patch') ?? patch;

  return { dbPath: file ?? (version === undefined ? join(extract, 'db', 'poe2.db') : dataDbPaths(extract, version).dbPath), rest };
}
