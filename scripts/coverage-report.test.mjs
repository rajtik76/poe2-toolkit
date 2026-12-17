import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { coverageTable, readCoverage } from './lib/coverage.mjs';

const script = fileURLToPath(new URL('coverage-report.mjs', import.meta.url));

function totals(covered, total) {
  return Object.fromEntries(['statements', 'branches', 'functions', 'lines'].map((metric) => [metric, { covered, total }]));
}

function repo(t, workspaces) {
  const dir = mkdtempSync(join(tmpdir(), 'poe2-coverage-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  for (const [path, { name, total }] of Object.entries(workspaces)) {
    mkdirSync(join(dir, path), { recursive: true });
    writeFileSync(join(dir, path, 'package.json'), JSON.stringify({ name }));

    if (total) {
      mkdirSync(join(dir, path, 'coverage'));
      writeFileSync(join(dir, path, 'coverage/coverage-summary.json'), JSON.stringify({ total }));
    }
  }

  return dir;
}

test('readCoverage reads packages and apps in a stable order and skips workspaces without a summary', (t) => {
  const dir = repo(t, {
    'packages/b': { name: '@x/b', total: totals(1, 2) },
    'packages/a': { name: '@x/a', total: totals(2, 2) },
    'packages/untested': { name: '@x/untested' },
    'apps/web': { name: 'web', total: totals(0, 0) },
  });

  assert.deepEqual(
    readCoverage(dir).map(({ name }) => name),
    ['@x/a', '@x/b', 'web'],
  );
});

test('readCoverage gives nothing for a repo without workspace folders', (t) => {
  assert.deepEqual(readCoverage(repo(t, {})), []);
});

test('coverageTable rounds down, counts an empty metric as covered and totals the covered lines, not the percentages', () => {
  assert.equal(
    coverageTable([
      { name: '@x/a', total: totals(2, 3) },
      { name: '@x/b', total: totals(0, 0) },
      { name: '@x/c', total: totals(1, 1) },
    ]),
    [
      '| Package | Statements | Branches | Functions | Lines |',
      '|---|--:|--:|--:|--:|',
      '| `@x/a` | 66.66 % | 66.66 % | 66.66 % | 66.66 % |',
      '| `@x/b` | 100.00 % | 100.00 % | 100.00 % | 100.00 % |',
      '| `@x/c` | 100.00 % | 100.00 % | 100.00 % | 100.00 % |',
      '| **All** | 75.00 % | 75.00 % | 75.00 % | 75.00 % |',
    ].join('\n'),
  );
});

test('the script prints the marked report', (t) => {
  const run = spawnSync(process.execPath, [script, repo(t, { 'packages/a': { name: '@x/a', total: totals(1, 1) } })], {
    encoding: 'utf8',
  });

  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^<!-- coverage-report -->\n## Coverage\n\n\| Package/);
  assert.match(run.stdout, /\| `@x\/a` \| 100\.00 % \|/);
});

test('the script fails when no workspace has a summary', (t) => {
  const run = spawnSync(process.execPath, [script, repo(t, {})], { encoding: 'utf8' });

  assert.equal(run.status, 1);
  assert.match(run.stderr, /npm run test:coverage/);
});
