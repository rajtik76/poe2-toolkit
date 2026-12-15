/** Writing a file so that no reader ever finds it half written. */

import { randomUUID } from 'node:crypto';
import { rename, rm, writeFile } from 'node:fs/promises';

/**
 * `writeFile` is not atomic: a concurrent reader (another worker or process sharing the directory) could get truncated
 * bytes. This writes a unique temp file beside the target, then renames it over the target. The name is unique across
 * worker threads too: they share the process id, and each has its own copy of this module.
 */
export async function writeFileAtomic(path: string, data: Uint8Array | string): Promise<void> {
  const tmp = `${path}.${process.pid}.${randomUUID()}.tmp`;

  try {
    await writeFile(tmp, data);
    await rename(tmp, path);
  } catch (error) {
    await rm(tmp, { force: true });

    throw error;
  }
}
