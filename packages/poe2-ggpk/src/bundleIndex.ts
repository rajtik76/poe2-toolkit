/**
 * File lookup over the bundle index in constant time. `pathofexile-dat`'s `FileLoader` finds a file by scanning the whole
 * files table byte by byte for its path hash, so every lookup, a miss above all, costs a pass over hundreds of thousands
 * of records: an extractor probing many optional paths (gem stat-set descriptions) spent nearly a minute there. This
 * hashes the same records once into a table keyed by the path hash. The table is typed arrays, not a `Map`: an index
 * holds about five million files, and an object and a `BigInt` each took over half a gigabyte to hold.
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

/** The share of a {@link FileTable}'s slots in use at most: past about three in four, linear probing slows down. */
const MAX_LOAD = 0.75;

/**
 * Every files-table record by path hash, in two typed arrays: the records as the index has them (20 bytes each), and an
 * open-addressing table of slots, each the record's position plus one (0 for none), found from the hash's low 32 bits.
 * A path hash the index holds twice resolves to its last record, as a map filled in order would. Exported for unit
 * testing only.
 */
export class FileTable {
  private readonly records: DataView;
  private readonly slots: Int32Array;
  private readonly mask: number;

  constructor(filesInfo: Uint8Array) {
    // A copy of its own: the records are a slice of the whole decompressed index, which can go once this is built.
    const records = filesInfo.slice(0, filesInfo.byteLength - (filesInfo.byteLength % FILE_RECORD_SIZE));
    const count = records.byteLength / FILE_RECORD_SIZE;
    let size = 1;

    while (size * MAX_LOAD < count) {
      size *= 2;
    }

    this.records = new DataView(records.buffer);
    this.slots = new Int32Array(size);
    this.mask = size - 1;

    for (let record = 0; record < count; record++) {
      const slot = this.slotOf(this.records.getBigUint64(record * FILE_RECORD_SIZE, true));

      this.slots[slot] = record + 1;
    }
  }

  /** The slot the hash's record is in, or the empty one it would go in. */
  private slotOf(hash: bigint): number {
    let slot = Number(hash & 0xffffffffn) & this.mask;

    for (let entry = this.slots[slot]!; entry !== 0; entry = this.slots[slot]!) {
      if (this.records.getBigUint64((entry - 1) * FILE_RECORD_SIZE, true) === hash) {
        return slot;
      }

      slot = (slot + 1) & this.mask;
    }

    return slot;
  }

  /** Where the file of this path hash lies, or undefined when the index has no such file. */
  get(hash: bigint): FileLocation | undefined {
    const entry = this.slots[this.slotOf(hash)]!;

    if (entry === 0) {
      return undefined;
    }

    const at = (entry - 1) * FILE_RECORD_SIZE;

    return { bundle: this.records.getInt32(at + 8, true), offset: this.records.getInt32(at + 12, true), size: this.records.getInt32(at + 16, true) };
  }
}

/** A drop-in for the part of `pathofexile-dat`'s `FileLoader` the toolkit uses, with hashed lookups. */
export class IndexedFileLoader {
  private constructor(
    readonly bundleLoader: BundleLoader,
    private readonly bundles: string[],
    private readonly files: FileTable,
  ) {}

  static async create(bundleLoader: BundleLoader): Promise<IndexedFileLoader> {
    const indexBin = await bundleLoader.fetchFile('_.index.bin');
    const indexBundle = new Uint8Array(decompressedBundleSize(indexBin));
    decompressSliceInBundle(indexBin, 0, indexBundle);
    const { bundlesInfo, filesInfo } = readIndexBundle(indexBundle);

    return new IndexedFileLoader(bundleLoader, readBundleNames(bundlesInfo), new FileTable(filesInfo));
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
