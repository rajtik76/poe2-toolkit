#!/usr/bin/env node
// Fetches the Fontin typeface from its author's site before a build or the dev server, as exile2exile does.
// Its free licence (exljbris Free Font License Agreement) allows using it on a web page through @font-face, with the
// notice beside it in styles.css and a link to its author on the legal page, but not distributing the files: they are
// not committed. The official archive is downloaded, checked against the pinned hash, and its four cuts unpacked into
// public/fonts/fontin/ (ignored by git), where styles.css points. A changed archive fails the run rather than shipping
// unknown files. Nothing to do when the four files are there.
//
//   node scripts/fetch-fonts.mjs   (npm run build and npm run dev run it first)

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const ARCHIVE_URL = 'https://www.exljbris.com/dl/fontin2_pc.zip';
const ARCHIVE_SHA256 = 'd5dae334a8a01fe0ee817bb94a1a567d0128827818f72418735e1f1fc0738d62';
const CUTS = ['Regular', 'Italic', 'Bold', 'SmallCaps'].map((cut) => `Fontin-${cut}.ttf`);

const target = fileURLToPath(new URL('../public/fonts/fontin/', import.meta.url));

/** The archive's files by their name without folders: stored or deflated, as a zip holds them. */
function unzip(archive) {
  const files = new Map();
  // The end of central directory record: its signature, searched from the end, past a possible comment.
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));

  if (end === -1) {
    throw new Error('Fontin archive is not a zip');
  }

  const count = archive.readUInt16LE(end + 10);
  let entry = archive.readUInt32LE(end + 16);

  for (let i = 0; i < count; i += 1) {
    const method = archive.readUInt16LE(entry + 10);
    const size = archive.readUInt32LE(entry + 20);
    const nameLength = archive.readUInt16LE(entry + 28);
    const extraLength = archive.readUInt16LE(entry + 30);
    const commentLength = archive.readUInt16LE(entry + 32);
    const local = archive.readUInt32LE(entry + 42);
    const name = archive.subarray(entry + 46, entry + 46 + nameLength).toString('latin1');
    // The data follows the local header, whose name and extra field may differ in length from the central one's.
    const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
    const data = archive.subarray(start, start + size);

    files.set(name.split('/').at(-1), method === 0 ? data : inflateRawSync(data));
    entry += 46 + nameLength + extraLength + commentLength;
  }

  return files;
}

if (!CUTS.every((file) => existsSync(join(target, file)))) {
  const response = await fetch(ARCHIVE_URL);

  if (!response.ok) {
    throw new Error(`Fontin download failed: HTTP ${response.status} from ${ARCHIVE_URL}`);
  }

  const archive = Buffer.from(await response.arrayBuffer());
  const hash = createHash('sha256').update(archive).digest('hex');

  if (hash !== ARCHIVE_SHA256) {
    throw new Error(`Fontin archive changed (sha256 ${hash}, expected ${ARCHIVE_SHA256}); check ${ARCHIVE_URL} and update the pinned hash.`);
  }

  const files = unzip(archive);

  mkdirSync(target, { recursive: true });

  for (const cut of CUTS) {
    const file = files.get(cut);

    if (!file) {
      throw new Error(`Fontin archive has no ${cut}`);
    }

    writeFileSync(join(target, cut), file);
  }

  console.log(`Fontin fetched into ${target}`);
}
