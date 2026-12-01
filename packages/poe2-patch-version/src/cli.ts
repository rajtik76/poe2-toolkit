#!/usr/bin/env node
/**
 * Prints the PoE2 patch version the patch server serves now. Exits 1 when the server can't be reached or read.
 *
 *   poe2-patch-version   # -> 4.5.4.10
 */

import { currentPatch } from './index.js';

currentPatch().then(
  (version) => {
    process.stdout.write(`${version}\n`);
  },
  (error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
