/** Reading a file that may not be there yet. */

import { readFile } from 'node:fs/promises';

/** The file at `path` as text, or null when there is none. @throws On any other failure to read it. */
export async function readIfThere(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}
