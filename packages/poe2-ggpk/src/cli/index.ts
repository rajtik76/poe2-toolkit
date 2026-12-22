/** Shared building blocks for extractor CLIs (`@poe2-toolkit/ggpk/cli`): flag parsing, icon writing, top-level error handler. Kept out of the main entry as a CLI-authoring concern. */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { LATEST_PATCH, resolvePatch } from '@poe2-toolkit/patch-version';

import type { IconsReport } from '../decodeDdsIcons.js';

export interface ExtractorCliOptions {
  patch: string;
  tablesDir: string;
  cacheDir: string;
  outDir: string;
}

/** `--name value` pairs, read two tokens at a time; a token in a flag's place that is no flag is skipped with its value. */
function parseFlags(argv: string[]): Map<string, string> {
  const flags = new Map<string, string>();

  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];

    if (key?.startsWith('--') && value !== undefined) {
      flags.set(key.slice(2), value);
    }
  }

  return flags;
}

/** The flags of `argv`, as a lookup that throws with `usage` on a missing one. */
export function requiredFlags(argv: string[], usage: string): (name: string) => string {
  const flags = parseFlags(argv);

  return (name) => {
    const value = flags.get(name);

    if (!value) {
      throw new Error(`missing --${name}\nusage: ${usage}`);
    }

    return value;
  };
}

/** Throws with `usage` on a missing required flag. */
export function parseExtractorArgs(argv: string[], usage: string): ExtractorCliOptions {
  const required = requiredFlags(argv, usage);

  return {
    patch: required('patch'),
    tablesDir: required('tables'),
    cacheDir: required('cache'),
    outDir: required('out'),
  };
}

/**
 * {@link parseExtractorArgs}, then turns `--patch latest` into the version the patch server serves now and reports it on
 * stderr. The CDN keeps only the live patch, so `latest` is the value that keeps working after GGG ships an update.
 */
export async function resolveExtractorArgs(argv: string[], usage: string): Promise<ExtractorCliOptions> {
  const options = parseExtractorArgs(argv, usage);
  // The CDN side follows the live patch, the tables don't: say which one they must match.
  const patch = await resolveReported(options.patch, (live) => `--tables must be decoded from ${live}`);

  return { ...options, patch };
}

/** {@link resolvePatch}, reporting on stderr which version `latest` turned into, with `note` about it. */
export async function resolveReported(requested: string, note: (patch: string) => string): Promise<string> {
  const patch = await resolvePatch(requested);

  if (requested === LATEST_PATCH) {
    process.stderr.write(`patch: ${LATEST_PATCH} -> ${patch} (${note(patch)})\n`);
  }

  return patch;
}

export function writeIconTree(iconsDir: string, icons: Record<string, Uint8Array>): void {
  for (const [path, png] of Object.entries(icons)) {
    const outPath = join(iconsDir, path);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, png);
  }
}

/** An extractor's line on its icons: "icons: 12 packed (1 missing: Art/Nope)". */
export function iconsSummary({ packed, missing, missingRefs }: IconsReport): string {
  return `icons: ${packed} packed (${[`${missing} missing`, ...(missing > 0 ? [missingRefs.join(', ')] : [])].join(': ')})`;
}

export function runCli(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
