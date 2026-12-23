/** Offline unit test for createCdnSource: the bundle index is replaced by a fake, so no game data and no network are involved. */

import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IndexedFileLoader } from '../../src/bundleIndex';
import { createCdnSource, openBundles } from '../../src/cdnSource';

vi.mock('../../src/bundleIndex', () => ({ IndexedFileLoader: { create: vi.fn() } }));

const PATCH = '4.5.3.1.8';

/** An uncompressed R8G8B8A8 DDS whose pixel (x, y) is [x, y, 7, 255]. */
function sheetDds(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(148 + width * height * 4);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, 0x20534444, true);
  dv.setUint32(12, height, true);
  dv.setUint32(16, width, true);
  buf.set([0x44, 0x58, 0x31, 0x30], 84);
  dv.setUint32(128, 28, true);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      buf.set([x, y, 7, 255], 148 + (y * width + x) * 4);
    }
  }

  return buf;
}

/** The sprite index as the game ships it: UTF-16LE lines of `"name" "sheet" top left right bottom`. */
function spriteIndex(lines: string[]): Uint8Array {
  return new Uint8Array(Buffer.from(lines.join('\n'), 'utf16le'));
}

interface FakeLoader {
  files: Map<string, Uint8Array>;
  tryGetFileContents: ReturnType<typeof vi.fn>;
  getFileContents: ReturnType<typeof vi.fn>;
}

function installLoader(files: Record<string, Uint8Array>): FakeLoader {
  const map = new Map(Object.entries(files));
  const fake: FakeLoader = {
    files: map,
    tryGetFileContents: vi.fn(async (path: string) => map.get(path) ?? null),
    getFileContents: vi.fn(async (path: string) => {
      const bytes = map.get(path);

      if (!bytes) {
        throw new Error(`no ${path}`);
      }

      return bytes;
    }),
  };

  vi.mocked(IndexedFileLoader.create).mockResolvedValue(fake as unknown as IndexedFileLoader);

  return fake;
}

describe('createCdnSource', () => {
  let root: string;
  let tablesDir: string;
  let cacheDir: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'poe2-ggpk-cdnsource-'));
    tablesDir = join(root, 'tables');
    cacheDir = join(root, 'cache');
    await mkdir(tablesDir);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.mocked(IndexedFileLoader.create).mockReset();
  });

  const open = () => createCdnSource({ patch: PATCH, cacheDir, tablesDir });

  describe('openBundles', () => {
    it('creates the patch cache dir and loads the index through a loader on the default CDN host', async () => {
      installLoader({});
      const fetchMock = vi.fn(async () => new Response(new Uint8Array([5])));
      vi.stubGlobal('fetch', fetchMock);

      await openBundles({ patch: PATCH, cacheDir });

      expect(existsSync(join(cacheDir, PATCH))).toBe(true);

      const loader = vi.mocked(IndexedFileLoader.create).mock.calls[0]![0];
      await loader.fetchFile('Folder/a.bundle.bin');

      expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`https://patch-poe2.poecdn.com/${PATCH}/Bundles2/Folder/a.bundle.bin`, expect.anything());
    });

    it('takes a custom CDN host', async () => {
      installLoader({});
      const fetchMock = vi.fn(async () => new Response(new Uint8Array([5])));
      vi.stubGlobal('fetch', fetchMock);

      await openBundles({ patch: PATCH, cacheDir, cdnHost: 'https://mirror.example' });
      await vi.mocked(IndexedFileLoader.create).mock.calls[0]![0].fetchFile('b.bundle.bin');

      expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`https://mirror.example/${PATCH}/Bundles2/b.bundle.bin`, expect.anything());
    });

    it('gives up a download that sends no data for fetchTimeoutMs', async () => {
      installLoader({});
      // Like undici, the request rejects with the signal's reason when it is aborted.
      const silent = (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)));
      const fetchMock = vi.fn(silent);
      vi.stubGlobal('fetch', fetchMock);

      await openBundles({ patch: PATCH, cacheDir, fetchTimeoutMs: 5 });
      const loader = vi.mocked(IndexedFileLoader.create).mock.calls[0]![0];

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

      try {
        const failed = expect(loader.fetchFile('c.bundle.bin')).rejects.toThrow('CDN timeout c.bundle.bin: no data for 5 ms');

        // The cache read before the first request is real I/O, which fake timers do not wait for.
        while (fetchMock.mock.calls.length === 0) {
          await new Promise((resolve) => setImmediate(resolve));
        }

        await vi.runAllTimersAsync();
        await failed;
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('table', () => {
    it('reads <name>.json from the tables directory', async () => {
      installLoader({});
      await writeFile(join(tablesDir, 'Foo.json'), JSON.stringify([{ _index: 0, Id: 'a' }]));

      expect(await (await open()).table('Foo')).toEqual([{ _index: 0, Id: 'a' }]);
    });

    it('rejects a table that is not an array', async () => {
      installLoader({});
      await writeFile(join(tablesDir, 'Bad.json'), JSON.stringify({ rows: [] }));

      await expect((await open()).table('Bad')).rejects.toThrow('table "Bad" is not an array (got object)');
    });

    it('rejects a table that is missing', async () => {
      installLoader({});

      await expect((await open()).table('Nope')).rejects.toThrow(/ENOENT/);
    });
  });

  describe('file', () => {
    it('looks the path up lower-cased, and passes a miss on as null', async () => {
      const bytes = new Uint8Array([1, 2, 3]);
      const fake = installLoader({ 'metadata/a.psg': bytes });
      const src = await open();

      expect(await src.file('Metadata/A.psg')).toBe(bytes);
      expect(await src.file('metadata/none.psg')).toBeNull();
      expect(fake.tryGetFileContents).toHaveBeenCalledWith('metadata/a.psg');
    });
  });

  describe('dds', () => {
    it('decodes a texture and serves a repeat from the cache', async () => {
      const fake = installLoader({ 'art/a.dds': sheetDds(2, 1) });
      const src = await open();

      const image = await src.dds('Art/A.dds');

      expect(image).toEqual({ width: 2, height: 1, rgba: new Uint8Array([0, 0, 7, 255, 1, 0, 7, 255]) });
      expect(await src.dds('Art/A.dds')).toBe(image);
      expect(fake.tryGetFileContents).toHaveBeenCalledTimes(1);
    });

    it('returns null for a texture the patch lacks, and remembers the miss', async () => {
      const fake = installLoader({});
      const src = await open();

      expect(await src.dds('art/none.dds')).toBeNull();
      expect(await src.dds('art/none.dds')).toBeNull();
      expect(fake.tryGetFileContents).toHaveBeenCalledTimes(1);
    });

    it('warns and returns null for bytes that are not a DDS', async () => {
      installLoader({ 'art/bad.dds': new Uint8Array(200) });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const src = await open();

      expect(await src.dds('art/bad.dds')).toBeNull();
      expect(warn).toHaveBeenCalledExactlyOnceWith('[poe2-toolkit/ggpk] failed to decode DDS at "art/bad.dds": not a DDS');
    });
  });

  describe('sprites', () => {
    const index = spriteIndex([
      '"Art/UI/Whole" "art/sheet1.dds" 0 0 3 3',
      '"Art/UI/Part" "art/sheet1.dds" 1 2 2 3',
      '"Art/UI/InGame/4K/Icon" "art/sheet1.dds" 0 0 3 3',
      '"Art/UI/Orphan" "art/missing.dds" 0 0 1 1',
    ]);

    function sprites() {
      return installLoader({ 'art/uiimages1.txt': index, 'art/sheet1.dds': sheetDds(4, 4) });
    }

    it('resolves a sprite to its sheet and rectangle', async () => {
      sprites();
      const src = await open();

      expect(await src.resolveSprite('Art/UI/Part')).toEqual({ path: 'art/sheet1.dds', top: 1, left: 2, width: 2, height: 2 });
    });

    it('finds a 4K variant under the /InGame/4K/ path, and null for an unknown name', async () => {
      sprites();
      const src = await open();

      expect(await src.resolveSprite('Art/UI/InGame/Icon')).toEqual({ path: 'art/sheet1.dds', top: 0, left: 0, width: 4, height: 4 });
      expect(await src.resolveSprite('Art/UI/Unknown')).toBeNull();
    });

    it('builds the index once for concurrent lookups', async () => {
      const fake = sprites();
      const src = await open();

      await Promise.all([src.resolveSprite('Art/UI/Part'), src.resolveSprite('Art/UI/Whole'), src.uiSprite('Art/UI/Whole')]);

      expect(fake.getFileContents).toHaveBeenCalledExactlyOnceWith('art/uiimages1.txt');
    });

    it('returns the sheet itself for a sprite that covers it', async () => {
      sprites();
      const src = await open();

      const sprite = await src.uiSprite('Art/UI/Whole');

      expect(sprite).toBe(await src.dds('art/sheet1.dds'));
    });

    it('crops a sprite out of a shared sheet, top as x and left as y', async () => {
      sprites();
      const src = await open();

      const sprite = await src.uiSprite('Art/UI/Part');

      // x 1..2, y 2..3 of the sheet, whose pixel (x, y) is [x, y, 7, 255].
      expect(sprite).toEqual({
        width: 2,
        height: 2,
        rgba: new Uint8Array([1, 2, 7, 255, 2, 2, 7, 255, 1, 3, 7, 255, 2, 3, 7, 255]),
      });
    });

    it('returns null for an unknown sprite and for one whose sheet is missing', async () => {
      sprites();
      const src = await open();

      expect(await src.uiSprite('Art/UI/Unknown')).toBeNull();
      expect(await src.uiSprite('Art/UI/Orphan')).toBeNull();
    });
  });
});
