/** Unit coverage for the `poe2-patch-version` CLI, with the patch-server call stubbed out. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const currentPatch = vi.fn<() => Promise<string>>();

vi.mock('../../src/index.js', () => ({ currentPatch }));

describe('poe2-patch-version', () => {
  let stdout: string[];
  let stderr: string[];

  /** Runs the CLI module from scratch and lets its promise settle. */
  async function run(): Promise<void> {
    vi.resetModules();
    await import('../../src/cli.js');
    await new Promise((resolve) => setImmediate(resolve));
  }

  beforeEach(() => {
    stdout = [];
    stderr = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => stdout.push(String(chunk)) > 0);
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => stderr.push(String(chunk)) > 0);
    process.exitCode = undefined;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it('prints the live version', async () => {
    currentPatch.mockResolvedValue('4.5.4.10');

    await run();

    expect(stdout).toEqual(['4.5.4.10\n']);
    expect(stderr).toEqual([]);
    expect(process.exitCode).toBeUndefined();
  });

  it('prints an error message to stderr and exits 1', async () => {
    currentPatch.mockRejectedValue(new Error('patch server unreachable: ECONNREFUSED'));

    await run();

    expect(stdout).toEqual([]);
    expect(stderr).toEqual(['patch server unreachable: ECONNREFUSED\n']);
    expect(process.exitCode).toBe(1);
  });

  it('stringifies a non-Error rejection', async () => {
    currentPatch.mockRejectedValue('gone');

    await run();

    expect(stderr).toEqual(['gone\n']);
    expect(process.exitCode).toBe(1);
  });
});
