/** Unit coverage for the shared extractor-CLI building blocks. */

import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { iconsSummary, parseExtractorArgs, resolveExtractorArgs, runCli, writeIconTree } from '../../src/cli/index';

// Never reach the real patch server from a unit test: "latest" resolves to a fixed version.
vi.mock('@poe2-toolkit/patch-version', () => ({
  LATEST_PATCH: 'latest',
  resolvePatch: vi.fn(async (patch: string) => (patch === 'latest' ? '4.5.4.10' : patch)),
}));

describe('parseExtractorArgs', () => {
  const USAGE = 'poe2-x-extract --patch <v> --tables <dir> --cache <dir> --out <dir>';

  it('parses all four required flags', () => {
    const argv = ['--patch', '4.5.4.1', '--tables', './tables', '--cache', './.cache', '--out', './out'];

    expect(parseExtractorArgs(argv, USAGE)).toEqual({
      patch: '4.5.4.1',
      tablesDir: './tables',
      cacheDir: './.cache',
      outDir: './out',
    });
  });

  it('ignores flag order', () => {
    const argv = ['--out', './out', '--patch', '4.5.4.1', '--cache', './.cache', '--tables', './tables'];

    expect(parseExtractorArgs(argv, USAGE)).toEqual({
      patch: '4.5.4.1',
      tablesDir: './tables',
      cacheDir: './.cache',
      outDir: './out',
    });
  });

  it('throws with usage on a missing required flag', () => {
    const argv = ['--patch', '4.5.4.1', '--tables', './tables', '--cache', './.cache'];

    expect(() => parseExtractorArgs(argv, USAGE)).toThrow(`missing --out\nusage: ${USAGE}`);
  });

  it('throws on an empty argv', () => {
    expect(() => parseExtractorArgs([], USAGE)).toThrow('missing --patch');
  });

  it('ignores a non-flag token in flag position', () => {
    const argv = ['positional', '4.5.4.1', '--tables', './tables', '--cache', './.cache', '--out', './out'];

    expect(() => parseExtractorArgs(argv, USAGE)).toThrow('missing --patch');
  });
});

describe('resolveExtractorArgs', () => {
  const USAGE = 'poe2-x-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';
  const rest = ['--tables', './tables', '--cache', './.cache', '--out', './out'];
  let stderr: string[];

  beforeEach(() => {
    stderr = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      stderr.push(String(chunk));

      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps a literal version and says nothing', async () => {
    const options = await resolveExtractorArgs(['--patch', '4.5.4.1', ...rest], USAGE);

    expect(options.patch).toBe('4.5.4.1');
    expect(stderr).toEqual([]);
  });

  it('turns "latest" into the live version and reports it on stderr', async () => {
    const options = await resolveExtractorArgs(['--patch', 'latest', ...rest], USAGE);

    expect(options).toEqual({ patch: '4.5.4.10', tablesDir: './tables', cacheDir: './.cache', outDir: './out' });
    expect(stderr).toEqual(['patch: latest -> 4.5.4.10 (--tables must be decoded from 4.5.4.10)\n']);
  });

  it('still throws with usage on a missing flag', async () => {
    await expect(resolveExtractorArgs(['--patch', 'latest'], USAGE)).rejects.toThrow(`missing --tables\nusage: ${USAGE}`);
  });
});

describe('iconsSummary', () => {
  it('names what is missing', () => {
    expect(iconsSummary({ packed: 12, missing: 0, missingRefs: [] })).toBe('icons: 12 packed (0 missing)');
    expect(iconsSummary({ packed: 12, missing: 2, missingRefs: ['Art/a.dds', 'Art/B'] })).toBe('icons: 12 packed (2 missing: Art/a.dds, Art/B)');
  });
});

describe('writeIconTree', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'poe2-ggpk-cli-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes each icon under its path, creating subdirectories', () => {
    const icons = {
      'a.png': Buffer.from([1, 2, 3]),
      'nested/b.png': Buffer.from([4, 5, 6]),
    };

    writeIconTree(dir, icons);

    expect(readFileSync(join(dir, 'a.png'))).toEqual(Buffer.from([1, 2, 3]));
    expect(readFileSync(join(dir, 'nested/b.png'))).toEqual(Buffer.from([4, 5, 6]));
  });

  it('does nothing for an empty icon map', () => {
    writeIconTree(dir, {});
    expect(existsSync(dir)).toBe(true);
  });
});

describe('runCli', () => {
  let stderr: string[];
  let stderrSpy: ReturnType<typeof spyOnStderr>;

  function spyOnStderr() {
    return vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      stderr.push(String(chunk));

      return true;
    });
  }

  beforeEach(() => {
    stderr = [];
    stderrSpy = spyOnStderr();
    process.exitCode = undefined;
  });

  afterEach(() => {
    stderrSpy.mockRestore();
    process.exitCode = undefined;
  });

  it('does nothing on success', async () => {
    runCli(async () => {});
    await new Promise((resolve) => setImmediate(resolve));

    expect(stderr).toEqual([]);
    expect(process.exitCode).toBeUndefined();
  });

  it('prints an Error message to stderr and sets exit code 1', async () => {
    runCli(async () => {
      throw new Error('boom');
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(stderr).toEqual(['boom\n']);
    expect(process.exitCode).toBe(1);
  });

  it('stringifies a non-Error throw', async () => {
    runCli(async () => {
      throw 'not an error object';
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(stderr).toEqual(['not an error object\n']);
    expect(process.exitCode).toBe(1);
  });
});
