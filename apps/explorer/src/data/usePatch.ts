import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { useSource } from './useSource';

async function loadPatch(base: string, fetchers: Fetchers): Promise<string> {
  const meta = await fetchers.json(`${base}/meta.json`);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('meta.json has no patch');
  }

  return meta.patch;
}

/** The patch the extract came from, for a page that loads no data; null until it is known, or without an extract. */
export function usePatch(base: string, fetchers: Fetchers): string | null {
  return useSource(loadPatch, base, fetchers).source;
}
