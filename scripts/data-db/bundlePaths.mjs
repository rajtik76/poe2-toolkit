// The paths of every file the bundle index holds (about five million), read in one linear pass over its path
// representations: walking it directory by directory rescans every directory each time and takes minutes.

import { decompressSliceInBundle, decompressedBundleSize, readIndexBundle } from 'pathofexile-dat/bundles.js';

/** One directory record of the index: u64 path hash, then the offset and size of its paths, and the size with its subdirectories, each i32. */
const DIR_RECORD_SIZE = 20;

const UTF8 = new TextDecoder();

/** A bundle's bytes, decompressed whole. */
function decompressBundle(bin) {
  const out = new Uint8Array(decompressedBundleSize(bin));

  decompressSliceInBundle(bin, 0, out);

  return out;
}

/**
 * The paths of one directory record's representation: i32 words, each an index into the bases (1 on), with 0 toggling
 * between reading bases and reading paths; a path or a base is the base it names, if any, then a NUL-terminated string.
 */
export function unpackPaths(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const paths = [];
  let bases = [];
  let readingBases = false;

  for (let offset = 0; offset + 4 <= data.byteLength; ) {
    const index = view.getInt32(offset, true) - 1;

    offset += 4;

    if (index === -1) {
      readingBases = !readingBases;

      if (readingBases) {
        bases = [];
      }

      continue;
    }

    const end = data.indexOf(0, offset);
    const tail = UTF8.decode(data.subarray(offset, end));
    const path = index < bases.length ? `${bases[index]}${tail}` : tail;

    offset = end + 1;
    (readingBases ? bases : paths).push(path);
  }

  return paths;
}

/** Every path of the bundle index (`_.index.bin` as the cache keeps it). */
export function indexPaths(indexBin) {
  const { dirsInfo, pathRepsBundle } = readIndexBundle(decompressBundle(indexBin));
  const reps = decompressBundle(pathRepsBundle);
  const view = new DataView(dirsInfo.buffer, dirsInfo.byteOffset, dirsInfo.byteLength);
  const paths = [];

  for (let at = 0; at + DIR_RECORD_SIZE <= dirsInfo.byteLength; at += DIR_RECORD_SIZE) {
    const offset = view.getInt32(at + 8, true);
    const size = view.getInt32(at + 12, true);

    for (const path of unpackPaths(reps.subarray(offset, offset + size))) {
      paths.push(path);
    }
  }

  return paths;
}
