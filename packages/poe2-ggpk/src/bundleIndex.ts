/**
 * File lookup over the bundle index in constant time. `pathofexile-dat`'s `FileLoader` finds a file by scanning the whole
 * files table byte by byte for its path hash, so every lookup, a miss above all, costs a pass over hundreds of thousands
 * of records: an extractor probing many optional paths (gem stat-set descriptions) spent nearly a minute there. This
 * reads the same index once into a map keyed by the path hash.
 */

import { NoFileInfoError, decompressSliceInBundle, decompressedBundleSize, readIndexBundle } from 'pathofexile-dat/bundles.js';
import type { BundleLoader } from 'pathofexile-dat/bundles.js';

/** One files-table record: u64 path hash, then the bundle index, offset in bundle and size, each i32. */
const FILE_RECORD_SIZE = 20;

interface FileLocation {
  bundle: number;
  offset: number;
  size: number;
}

const encoder = new TextEncoder();
const MASK64 = (1n << 64n) - 1n;
const M = 0xc6a4a7935bd1e995n;
const R = 47n;
const SEED = 0x1337b33fn;

/** MurmurHash64A with GGG's seed over the UTF-8 bytes of a lower-cased path, the key of the bundle index's files table. */
export function pathHash(path: string): bigint {
  const bytes = encoder.encode(path.toLowerCase());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const aligned = bytes.length - (bytes.length & 7);
  let h = (SEED ^ ((BigInt(bytes.length) * M) & MASK64)) & MASK64;

  for (let i = 0; i < aligned; i += 8) {
    let k = (view.getBigUint64(i, true) * M) & MASK64;
    k ^= k >> R;
    k = (k * M) & MASK64;
    h ^= k;
    h = (h * M) & MASK64;
  }

  if (aligned < bytes.length) {
    for (let i = bytes.length - 1; i >= aligned; i--) {
      h ^= BigInt(bytes[i]!) << BigInt((i - aligned) * 8);
    }

    h = (h * M) & MASK64;
  }

  h ^= h >> R;
  h = (h * M) & MASK64;
  h ^= h >> R;

  return h;
}

/** The bundle names, in index order. `readIndexBundle` hands over the records without their count. */
function readBundleNames(bundlesInfo: Uint8Array): string[] {
  const view = new DataView(bundlesInfo.buffer, bundlesInfo.byteOffset, bundlesInfo.byteLength);
  const decoder = new TextDecoder('utf-8');
  const names: string[] = [];

  for (let offset = 0; offset < bundlesInfo.byteLength; ) {
    const length = view.getInt32(offset, true);
    names.push(decoder.decode(bundlesInfo.subarray(offset + 4, offset + 4 + length)));
    offset += 4 + length + 4; // name length, name, decompressed size
  }

  return names;
}

/** Every files-table record by path hash. */
function readFileLocations(filesInfo: Uint8Array): Map<bigint, FileLocation> {
  const view = new DataView(filesInfo.buffer, filesInfo.byteOffset, filesInfo.byteLength);
  const locations = new Map<bigint, FileLocation>();

  for (let offset = 0; offset + FILE_RECORD_SIZE <= filesInfo.byteLength; offset += FILE_RECORD_SIZE) {
    locations.set(view.getBigUint64(offset, true), {
      bundle: view.getInt32(offset + 8, true),
      offset: view.getInt32(offset + 12, true),
      size: view.getInt32(offset + 16, true),
    });
  }

  return locations;
}

/** A drop-in for the part of `pathofexile-dat`'s `FileLoader` the toolkit uses, with hashed lookups. */
export class IndexedFileLoader {
  private constructor(
    readonly bundleLoader: BundleLoader,
    private readonly bundles: string[],
    private readonly files: Map<bigint, FileLocation>,
  ) {}

  static async create(bundleLoader: BundleLoader): Promise<IndexedFileLoader> {
    const indexBin = await bundleLoader.fetchFile('_.index.bin');
    const indexBundle = new Uint8Array(decompressedBundleSize(indexBin));
    decompressSliceInBundle(indexBin, 0, indexBundle);
    const { bundlesInfo, filesInfo } = readIndexBundle(indexBundle);

    return new IndexedFileLoader(bundleLoader, readBundleNames(bundlesInfo), readFileLocations(filesInfo));
  }

  /** The file's bytes; throws `NoFileInfoError`, as `FileLoader` does, when the index has no such path. */
  async getFileContents(path: string): Promise<Uint8Array> {
    const contents = await this.tryGetFileContents(path);

    if (!contents) {
      throw new NoFileInfoError(path);
    }

    return contents;
  }

  /** The file's bytes, or null when the index has no such path. */
  async tryGetFileContents(path: string): Promise<Uint8Array | null> {
    const location = this.files.get(pathHash(path));
    const bundle = location ? this.bundles[location.bundle] : undefined;

    if (!location || bundle === undefined) {
      return null;
    }

    const bundleBin = await this.bundleLoader.fetchFile(`${bundle}.bundle.bin`);
    const contents = new Uint8Array(location.size);
    decompressSliceInBundle(bundleBin, location.offset, contents);

    return contents;
  }
}
