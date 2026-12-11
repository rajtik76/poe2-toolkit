import { NoFileInfoError, getFileInfo } from 'pathofexile-dat/bundles.js';
import type { BundleLoader } from 'pathofexile-dat/bundles.js';
import { describe, expect, it } from 'vitest';

import { IndexedFileLoader, pathHash } from '../../src/bundleIndex';

/** A one-file bundle index as `readIndexBundle` slices it: `pathofexile-dat`'s own lookup finds the record only if our hash is theirs. */
function indexWith(hash: bigint): { bundlesInfo: Uint8Array; filesInfo: Uint8Array } {
  const name = new TextEncoder().encode('Folders/data/x');
  const bundlesInfo = new Uint8Array(4 + name.length + 4);
  const bundles = new DataView(bundlesInfo.buffer);
  bundles.setInt32(0, name.length, true);
  bundlesInfo.set(name, 4);

  const filesInfo = new Uint8Array(20);
  const files = new DataView(filesInfo.buffer);
  files.setBigUint64(0, hash, true);
  files.setInt32(8, 0, true);
  files.setInt32(12, 7, true);
  files.setInt32(16, 9, true);

  return { bundlesInfo, filesInfo };
}

describe('pathHash', () => {
  // Every tail length (0-7 bytes past a whole 8-byte block), a multi-block path and non-ASCII UTF-8.
  const PATHS = [
    'a', 'ab', 'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh',
    'data/statdescriptions/stat_descriptions.csd',
    'metadata/passiveskillgraph.psg',
    'art/2ditems/currency/čeština.dds',
  ];

  it.each(PATHS)('matches pathofexile-dat for "%s"', (path) => {
    const { bundlesInfo, filesInfo } = indexWith(pathHash(path));

    expect(getFileInfo(path, bundlesInfo, filesInfo)).toEqual({ bundle: 'Folders/data/x.bundle.bin', offset: 7, size: 9 });
  });

  it('ignores case, as the index does', () => {
    expect(pathHash('Data/Balance/PassiveSkills.datc64')).toBe(pathHash('data/balance/passiveskills.datc64'));
  });
});

/** A one-chunk bundle holding `bytes` as an Oodle stored block (header 0xCC 0x06: restart, uncompressed, Kraken). */
function storedBundle(bytes: Uint8Array): Uint8Array {
  const chunk = new Uint8Array([0xcc, 0x06, ...bytes]);
  const bundle = new Uint8Array(64 + chunk.length);
  const view = new DataView(bundle.buffer);
  view.setInt32(0, bytes.length, true); // decompressed size
  view.setInt32(36, 1, true); // chunk count
  view.setInt32(40, 0x40000, true); // granularity, above the size so the one chunk is the last
  view.setInt32(60, chunk.length, true);
  bundle.set(chunk, 64);

  return bundle;
}

/** An index naming two bundles, with `files` as path -> [bundle, offset, size]. */
function indexBundle(files: Record<string, [number, number, number]>): Uint8Array {
  const names = ['Folders/a', 'Folders/b'].map((name) => new TextEncoder().encode(name));
  const parts: number[] = [];
  const i32 = (value: number): void => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setInt32(0, value, true);
    parts.push(...b);
  };

  i32(names.length);

  for (const name of names) {
    i32(name.length);
    parts.push(...name);
    i32(0);
  }

  i32(Object.keys(files).length);

  for (const [path, [bundle, offset, size]] of Object.entries(files)) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigUint64(0, pathHash(path), true);
    parts.push(...b);
    i32(bundle);
    i32(offset);
    i32(size);
  }

  i32(0); // no directories

  return new Uint8Array(parts);
}

describe('IndexedFileLoader', () => {
  const text = new TextEncoder().encode('first|second');
  const bundles: Record<string, Uint8Array> = {
    '_.index.bin': storedBundle(indexBundle({ 'data/one.txt': [0, 0, 5], 'Data/Two.txt': [1, 6, 6] })),
    'Folders/a.bundle.bin': storedBundle(text),
    'Folders/b.bundle.bin': storedBundle(text),
  };
  const loader: BundleLoader = { fetchFile: (name: string) => Promise.resolve(bundles[name]!) };

  it('serves a file from the bundle the index names, at its offset', async () => {
    const files = await IndexedFileLoader.create(loader);
    const decode = (bytes: Uint8Array | null): string | null => (bytes ? new TextDecoder().decode(bytes) : null);

    expect(decode(await files.tryGetFileContents('DATA/ONE.TXT'))).toBe('first');
    expect(decode(await files.getFileContents('data/two.txt'))).toBe('second');
  });

  it('misses an unknown path: null, or a NoFileInfoError', async () => {
    const files = await IndexedFileLoader.create(loader);

    expect(await files.tryGetFileContents('data/three.txt')).toBeNull();
    await expect(files.getFileContents('data/three.txt')).rejects.toThrow(NoFileInfoError);
    await expect(files.getFileContents('data/three.txt')).rejects.toMatchObject({ path: 'data/three.txt' });
  });
});
