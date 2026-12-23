/** Offline unit test for the CDN bundle loader. */

import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CdnCachingLoader } from '../../src/cdnSource';

const HOST = 'https://patch-poe2.poecdn.com';
const PATCH = '4.5.3.1.8';
const NAME = 'art/2dart/94/baseclassillustrations.bundle.bin';

function stubFetch(answer: { status: number; body?: Uint8Array }) {
  const fetchMock = vi.fn(async () =>
    answer.status >= 400
      ? ({ ok: false, status: answer.status } as Response)
      : new Response(answer.body ?? new Uint8Array()),
  );

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

describe('CdnCachingLoader', () => {
  let cacheDir: string;

  beforeEach(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-loader-'));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches from the patch CDN on a miss and caches under the @-flattened name', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchMock = stubFetch({ status: 200, body: bytes });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    const got = await loader.fetchFile(NAME);

    expect(got).toEqual(bytes);
    // Raw slashes on the wire, `@`-flattened on disk.
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${HOST}/${PATCH}/Bundles2/${NAME}`, expect.anything());
    const cached = await readFile(join(cacheDir, NAME.replace(/\//g, '@')));
    expect(new Uint8Array(cached)).toEqual(bytes);
  });

  it('serves a cached bundle without touching the network', async () => {
    const bytes = new Uint8Array([9, 8, 7]);
    await writeFile(join(cacheDir, NAME.replace(/\//g, '@')), Buffer.from(bytes));
    const fetchMock = stubFetch({ status: 200, body: new Uint8Array([0]) });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    const got = await loader.fetchFile(NAME);

    // Cache reads come back as a Buffer; compare as plain bytes.
    expect(new Uint8Array(got)).toEqual(bytes);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws on a CDN 404 instead of exiting the process', async () => {
    stubFetch({ status: 404 });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN 404 ${NAME}`);
  });

  it('coalesces concurrent misses for the same bundle into a single fetch', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchMock = stubFetch({ status: 200, body: bytes });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    const [a, b, c] = await Promise.all([
      loader.fetchFile(NAME),
      loader.fetchFile(NAME),
      loader.fetchFile(NAME),
    ]);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(a).toEqual(bytes);
    expect(b).toEqual(bytes);
    expect(c).toEqual(bytes);
  });

  it('fetches again after a failed request instead of caching the rejection', async () => {
    stubFetch({ status: 404 });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN 404 ${NAME}`);

    const bytes = new Uint8Array([5, 6]);
    stubFetch({ status: 200, body: bytes });

    await expect(loader.fetchFile(NAME)).resolves.toEqual(bytes);
  });

  it('publishes the cache file atomically - no temp files left after a fetch', async () => {
    stubFetch({ status: 200, body: new Uint8Array([1, 2, 3]) });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    await loader.fetchFile(NAME);

    expect(await readdir(cacheDir)).toEqual([NAME.replace(/\//g, '@')]);
  });

  it('lets two copies of the module (two worker threads) fetch the same bundle into one cache at once', async () => {
    // Worker threads share the process id, and each loads its own copy of the module: their temp names must still differ.
    stubFetch({ status: 200, body: new Uint8Array([1, 2, 3]) });
    vi.resetModules();
    const first = (await import('../../src/cdnSource')).CdnCachingLoader;
    vi.resetModules();
    const second = (await import('../../src/cdnSource')).CdnCachingLoader;

    expect(first).not.toBe(second);

    const results = await Promise.all([
      new first(HOST, PATCH, cacheDir).fetchFile(NAME),
      new second(HOST, PATCH, cacheDir).fetchFile(NAME),
    ]);

    expect(results).toEqual([new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])]);
    expect(await readdir(cacheDir)).toEqual([NAME.replace(/\//g, '@')]);
  });

  it('never serves a leftover temp file from an interrupted write', async () => {
    // A crash mid-write leaves `<name>.<pid>.<uuid>.tmp` behind; the loader
    // must ignore it (it reads only the exact final name) and fetch fresh.
    await writeFile(join(cacheDir, `${NAME.replace(/\//g, '@')}.99999.0.tmp`), Buffer.from([9, 9]));
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchMock = stubFetch({ status: 200, body: bytes });
    const loader = new CdnCachingLoader(HOST, PATCH, cacheDir);

    const got = await loader.fetchFile(NAME);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(got).toEqual(bytes);
  });

  it('uses the configured CDN host', async () => {
    const fetchMock = stubFetch({ status: 200, body: new Uint8Array([1]) });
    const loader = new CdnCachingLoader('https://example.test', PATCH, cacheDir);

    await loader.fetchFile(NAME);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`https://example.test/${PATCH}/Bundles2/${NAME}`, expect.anything());
  });

  describe('retries', () => {
    const ok = (bytes: Uint8Array) => new Response(bytes);
    const status = (code: number) => ({ ok: false, status: code }) as Response;

    it('retries a dropped connection and a 5xx, then serves the bundle', async () => {
      const bytes = new Uint8Array([7, 7]);
      const fetchMock = vi
        .fn()
        .mockRejectedValueOnce(new TypeError('fetch failed'))
        .mockResolvedValueOnce(status(503))
        .mockResolvedValueOnce(ok(bytes));
      vi.stubGlobal('fetch', fetchMock);
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0, 0]);

      await expect(loader.fetchFile(NAME)).resolves.toEqual(bytes);
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it.each([403, 429, 500])('retries a %i', async (code) => {
      const bytes = new Uint8Array([7, 7]);
      const fetchMock = vi.fn().mockResolvedValueOnce(status(code)).mockResolvedValueOnce(ok(bytes));
      vi.stubGlobal('fetch', fetchMock);
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0]);

      await expect(loader.fetchFile(NAME)).resolves.toEqual(bytes);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('makes six attempts over 104 seconds by default', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

      try {
        const fetchMock = stubFetch({ status: 503 });
        // A cache read is real I/O that fake timers do not wait for, so the first request is awaited on its own.
        const failed = expect(new CdnCachingLoader(HOST, PATCH, cacheDir).fetchFile(NAME)).rejects.toThrow(`CDN 503 ${NAME}`);

        while (fetchMock.mock.calls.length === 0) {
          await new Promise((resolve) => setImmediate(resolve));
        }

        await vi.advanceTimersByTimeAsync(103_999);
        expect(fetchMock).toHaveBeenCalledTimes(5);
        await vi.advanceTimersByTimeAsync(1);
        await failed;
        expect(fetchMock).toHaveBeenCalledTimes(6);
      } finally {
        vi.useRealTimers();
      }
    });

    it('gives up after the last retry with the last error', async () => {
      const fetchMock = vi.fn().mockRejectedValue(new Error('Response body length mismatch'));
      vi.stubGlobal('fetch', fetchMock);
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0, 0]);

      await expect(loader.fetchFile(NAME)).rejects.toThrow('Response body length mismatch');
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('fails a malformed CDN host at once, without fetching', async () => {
      const fetchMock = stubFetch({ status: 200 });
      const loader = new CdnCachingLoader('patch-poe2.poecdn.com', PATCH, cacheDir, [0, 0]);

      await expect(loader.fetchFile(NAME)).rejects.toThrow(/Invalid URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('fails a 404 at once, without retrying', async () => {
      const fetchMock = stubFetch({ status: 404 });
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0, 0]);

      await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN 404 ${NAME}`);
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('still reports the status when releasing the response body fails', async () => {
      const cancel = vi.fn().mockRejectedValue(new Error('already closed'));
      vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, body: { cancel } }) as unknown as Response));
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0, 0]);

      await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN 404 ${NAME}`);
      expect(cancel).toHaveBeenCalledOnce();
    });
  });

  describe('timeout', () => {
    /** A fetch that, like undici, fails the request and its body stream with the signal's reason once aborted. */
    function stubStream(chunks: readonly Uint8Array[], gapMs: number, stallAfter = Infinity) {
      const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
        const signal = init.signal!;
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            signal.addEventListener('abort', () => controller.error(signal.reason));

            for (const [i, chunk] of chunks.entries()) {
              if (i >= stallAfter) {
                return;
              }

              await new Promise((resolve) => setTimeout(resolve, gapMs));

              if (signal.aborted) {
                return;
              }

              controller.enqueue(chunk);
            }

            controller.close();
          },
        });

        return new Response(body);
      });

      vi.stubGlobal('fetch', fetchMock);

      return fetchMock;
    }

    it('serves a slow download that takes longer than the timeout in all, as data keeps coming', async () => {
      const chunks = Array.from({ length: 6 }, (_, i) => new Uint8Array([i]));
      stubStream(chunks, 20);
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [], 60);

      // Six chunks 20 ms apart take 120 ms, twice the timeout; no gap reaches it.
      await expect(loader.fetchFile(NAME)).resolves.toEqual(new Uint8Array([0, 1, 2, 3, 4, 5]));
    });

    it('gives up a body that stops sending, naming the file, and retries it', async () => {
      const fetchMock = stubStream([new Uint8Array([1]), new Uint8Array([2])], 1, 1);
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [0], 30);

      await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN timeout ${NAME}: no data for 30 ms`);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('gives up a CDN that never answers', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_url: string, init: RequestInit) =>
            new Promise<Response>((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason))),
        ),
      );
      const loader = new CdnCachingLoader(HOST, PATCH, cacheDir, [], 10);

      await expect(loader.fetchFile(NAME)).rejects.toThrow(`CDN timeout ${NAME}: no data for 10 ms`);
    });
  });
});
