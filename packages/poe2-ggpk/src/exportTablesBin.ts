#!/usr/bin/env node
/**
 * Decodes the game tables the named extractors read, for their CLIs' `--tables`:
 *
 *   poe2-export-tables --patch latest --tables-from @poe2-toolkit/tree-extractor --tables ./tables/English --cache ./.cache
 */

import { exportTablesCli } from './cli/exportTables.js';
import { runCli } from './cli/index.js';

runCli(async () => {
  process.stdout.write(await exportTablesCli(process.argv.slice(2)));
});
