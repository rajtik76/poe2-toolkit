/**
 * The default {@link GgpkSource}: the only layer that talks to the network. Tables come from a directory of decoded
 * `<Name>.json` files, which `exportTables` writes; raw files and sprites are pulled from GGG's PoE2 patch CDN on demand
 * and cached on disk, via the toolkit's own {@link CdnCachingLoader} (a `BundleLoader`) behind {@link IndexedFileLoader}.
 */

import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { BundleLoader } from 'pathofexile-dat/bundles.js';
import { parseSpriteIndex } from 'pathofexile-dat/sprites.js';
import type { SpriteImage } from 'pathofexile-dat/sprites.js';

import { writeFileAtomic } from './atomicWrite.js';
import { IndexedFileLoader } from './bundleIndex.js';
import { decodeDds } from './image/dds.js';
import type { RgbaImage } from './image/types.js';
import type { GgpkSource, TableRow } from './source.js';

export interface SpriteRef {
  path: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface GgpkImageSource {
  dds(path: string): Promise<RgbaImage | null>;
  resolveSprite(name: string): Promise<SpriteRef | null>;
  uiSprite(name: string): Promise<RgbaImage | null>;
}

export type CdnSource = GgpkSource & GgpkImageSource;

export interface CdnSourceOptions {
  patch: string;
  cacheDir: string;
  tablesDir: string;
  cdnHost?: string;
  /**
   * How long a download may go without data, in milliseconds, before it is given up and tried again: waiting for the
   * CDN to answer, or between two chunks of the body. Not a limit on the whole download, so a slow line still fetches
   * the bundle index (over 100 MB). Default 30 000.
   */
  fetchTimeoutMs?: number;
}

const DEFAULT_CDN_HOST = 'https://patch-poe2.poecdn.com';

/** The CDN can stall mid-download; give up on a silent connection rather than hang extraction forever. */
const FETCH_TIMEOUT_MS = 30_000;

/** Waits before each retry of a transient failure: six attempts in all, to outlast the CDN's outages after a patch. */
const RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000, 10_000, 30_000, 60_000];

const BUNDLES_DIR = 'Bundles2';

/** Whether a retry can help. Right after a patch the CDN answers 403 for a while for files it serves later. */
function isTransientStatus(status: number): boolean {
  return status >= 500 || status === 429 || status === 403;
}

/**
 * A {@link BundleLoader} over the patch CDN, caching every bundle on disk. `pathofexile-dat`'s own loader calls
 * `process.exit(1)` on a 404, which would kill the caller's process: this throws instead, so the run fails with a
 * readable error (see {@link GgpkSource.file}). A transient failure (a dropped connection, a body cut short, no data for
 * `fetchTimeoutMs`, a 5xx, 429 or 403) is retried after each of `retryDelaysMs`; any other status, a 404 above all,
 * fails at once. Concurrent callers for the same uncached bundle share one in-flight fetch. Exported for unit testing
 * only.
 */
export class CdnCachingLoader implements BundleLoader {
  private readonly inflight = new Map<string, Promise<Uint8Array>>();

  constructor(
    private readonly cdnHost: string,
    private readonly patch: string,
    private readonly bundleCacheDir: string,
    private readonly retryDelaysMs: readonly number[] = RETRY_DELAYS_MS,
    private readonly fetchTimeoutMs: number = FETCH_TIMEOUT_MS,
  ) {}

  async fetchFile(name: string): Promise<Uint8Array> {
    const cached = join(this.bundleCacheDir, name.replace(/\//g, '@'));

    try {
      return await readFile(cached);
    } catch {
      // not cached yet
    }

    const pending = this.inflight.get(name);

    if (pending) {
      return pending;
    }

    const fetching = this.fetchAndCache(name, cached).finally(() => this.inflight.delete(name));

    this.inflight.set(name, fetching);

    return fetching;
  }

  private async fetchAndCache(name: string, cached: string): Promise<Uint8Array> {
    const buf = await this.download(name);

    // Atomic: another worker or process sharing the cache dir, which the in-flight map can't cover, would otherwise
    // read truncated bytes and fail to decompress.
    await writeFileAtomic(cached, buf);

    return new Uint8Array(buf);
  }

  private async download(name: string): Promise<Buffer> {
    // Built once, up front: a malformed host fails here, at once, rather than through every retry.
    const url = new URL(`${this.cdnHost}/${this.patch}/${BUNDLES_DIR}/${name}`).href;

    for (let attempt = 0; ; attempt++) {
      const outcome = await this.tryDownload(url, name);

      if ('bytes' in outcome) {
        return outcome.bytes;
      }

      const delay = this.retryDelaysMs[attempt];

      if (!outcome.transient || delay === undefined) {
        throw outcome.error;
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  private async tryDownload(url: string, name: string): Promise<{ bytes: Buffer } | { error: unknown; transient: boolean }> {
    // An idle timeout, re-armed on every chunk: a deadline on the whole download would fail a large bundle on a slow line.
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const arm = (): void => {
      clearTimeout(timer);
      timer = setTimeout(
        () => controller.abort(new Error(`CDN timeout ${name}: no data for ${this.fetchTimeoutMs} ms`)),
        this.fetchTimeoutMs,
      );
    };

    arm();

    try {
      const res = await fetch(url, { signal: controller.signal });

      if (!res.ok) {
        // Release the connection: an unread body keeps it busy until garbage collection.
        await res.body?.cancel().catch(() => undefined);

        // A 404 means the patch isn't (fully) served: retrying won't change that, so it fails loud right away.
        return { error: new Error(`CDN ${res.status} ${name}`), transient: isTransientStatus(res.status) };
      }

      const chunks: Uint8Array[] = [];

      // A 200 from fetch always carries a body stream; only a HEAD request or a 204/304 has none.
      for await (const chunk of res.body!) {
        chunks.push(chunk);
        arm();
      }

      return { bytes: Buffer.concat(chunks) };
    } catch (error) {
      // fetch itself threw: the connection dropped, the body came short, or the timeout hit. The timeout's own error
      // names the file; the bare AbortError fetch may throw in its place does not.
      return { error: controller.signal.aborted ? controller.signal.reason : error, transient: true };
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Where one patch's bundles are kept, and the table schema its tables are decoded with. */
export function patchCacheDir(cacheDir: string, patch: string): string {
  return join(cacheDir, patch);
}

/** The patch's files, read through the bundle cache in `<cacheDir>/<patch>/`. Loads the bundle index, from the cache or the CDN. */
export async function openBundles(
  options: Pick<CdnSourceOptions, 'patch' | 'cacheDir' | 'cdnHost' | 'fetchTimeoutMs'>,
): Promise<IndexedFileLoader> {
  const { patch, cacheDir, cdnHost = DEFAULT_CDN_HOST, fetchTimeoutMs = FETCH_TIMEOUT_MS } = options;

  const bundleCacheDir = patchCacheDir(cacheDir, patch);
  await mkdir(bundleCacheDir, { recursive: true });

  return IndexedFileLoader.create(new CdnCachingLoader(cdnHost, patch, bundleCacheDir, RETRY_DELAYS_MS, fetchTimeoutMs));
}

/** Creates a patch-CDN-backed {@link GgpkSource}. Creating the source loads the bundle index from the cache or the CDN; table reads use only `tablesDir`. */
export async function createCdnSource(options: CdnSourceOptions): Promise<CdnSource> {
  const { tablesDir } = options;
  const loader = await openBundles(options);

  const ddsCache = new Map<string, RgbaImage | null>();
  // Memoize the in-flight build, not the map: a map assigned before its await is handed to concurrent callers while still empty.
  let spriteIndex: Promise<Map<string, SpriteImage>> | null = null;

  async function file(path: string): Promise<Uint8Array | null> {
    return loader.tryGetFileContents(path.toLowerCase());
  }

  async function table(name: string): Promise<TableRow[]> {
    const parsed: unknown = JSON.parse(await readFile(join(tablesDir, `${name}.json`), 'utf8'));

    if (!Array.isArray(parsed)) {
      throw new Error(`table "${name}" is not an array (got ${typeof parsed}) - the tables directory may be stale or corrupted`);
    }

    return parsed as TableRow[];
  }

  async function dds(path: string): Promise<RgbaImage | null> {
    if (ddsCache.has(path)) {
      return ddsCache.get(path) ?? null;
    }

    let image: RgbaImage | null = null;
    // null: the patch has no such file, a genuine miss. A failed fetch rejects on purpose (see GgpkSource.file).
    const bytes = await file(path);

    if (bytes) {
      try {
        image = decodeDds(bytes);
      } catch (error) {
        // Bytes we got but couldn't decode (unsupported format or a decoder regression): skipped like a miss, but surfaced separately from expected absences.
        console.warn(`[poe2-toolkit/ggpk] failed to decode DDS at "${path}": ${(error as Error).message}`);
      }
    }

    ddsCache.set(path, image);

    return image;
  }

  function ensureSpriteIndex(): Promise<Map<string, SpriteImage>> {
    spriteIndex ??= (async () => {
      const index = new Map<string, SpriteImage>();

      for (const entry of parseSpriteIndex(await loader.getFileContents('art/uiimages1.txt'))) {
        index.set(entry.name, entry);
      }

      return index;
    })();

    return spriteIndex;
  }

  async function resolveSprite(name: string): Promise<SpriteRef | null> {
    const index = await ensureSpriteIndex();
    // 4K variants live under an `/InGame/4K/` path the base name omits.
    const entry = index.get(name) ?? index.get(name.replace('/InGame/', '/InGame/4K/'));

    if (!entry) {
      return null;
    }

    return { path: entry.spritePath, top: entry.top, left: entry.left, width: entry.width, height: entry.height };
  }

  async function uiSprite(name: string): Promise<RgbaImage | null> {
    const ref = await resolveSprite(name);

    if (!ref) {
      return null;
    }

    const full = await dds(ref.path);

    if (!full) {
      return null;
    }

    // Most entries are whole images (top/left 0); crop only a shared sheet.
    if (ref.top === 0 && ref.left === 0 && ref.width === full.width && ref.height === full.height) {
      return full;
    }

    // The legacy crop maps `top` -> x and `left` -> y; preserved exactly.
    const x = ref.top, y = ref.left, w = ref.width, h = ref.height;
    const rgba = new Uint8Array(w * h * 4);

    for (let row = 0; row < h; row++) {
      const src = ((y + row) * full.width + x) * 4;
      rgba.set(full.rgba.subarray(src, src + w * 4), row * w * 4);
    }

    return { width: w, height: h, rgba };
  }

  return { table, file, dds, resolveSprite, uiSprite };
}
