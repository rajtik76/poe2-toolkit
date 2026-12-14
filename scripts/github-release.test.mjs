import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { changelogSection, ORDER, readPackage } from './lib/release-packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const tags = ORDER.map(dir => readPackage(dir).tag);

function runRelease(t, scenario = {}, args = [], env = { GITHUB_SHA: 'abc123' }) {
  const dir = mkdtempSync(join(tmpdir(), 'poe2-gh-release-'));
  const callsFile = join(dir, 'calls.jsonl');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(callsFile, '');
  // Fake only the gh executable. No GitHub access, credentials, or tags.
  writeFileSync(join(dir, 'gh'), String.raw`#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(2);
const scenario = JSON.parse(process.env.RELEASE_TEST_SCENARIO);
appendFileSync(process.env.RELEASE_TEST_CALLS, JSON.stringify(args) + '\n');
if (args[0] === 'release' && args[1] === 'view') {
  if (scenario.viewError) {
    console.error(scenario.viewError);
    process.exit(1);
  }
  if (!(scenario.released || []).includes(args[2])) {
    console.error('release not found');
    process.exit(1);
  }
  console.log(JSON.stringify({ tagName: args[2] }));
} else if (args[0] === 'release' && args[1] === 'create') {
  if (scenario.createError) {
    console.error(scenario.createError);
    process.exit(1);
  }
} else {
  console.error('Unexpected gh command: ' + JSON.stringify(args));
  process.exit(1);
}
`, { mode: 0o755 });

  const result = spawnSync(process.execPath, ['scripts/github-release.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_SHA: '',
      ...env,
      PATH: `${dir}:${process.env.PATH}`,
      RELEASE_TEST_SCENARIO: JSON.stringify(scenario),
      RELEASE_TEST_CALLS: callsFile,
    },
  });
  const calls = readFileSync(callsFile, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);

  return { ...result, calls, creates: calls.filter(call => call[1] === 'create') };
}

test('releases every version without a Release, in dependency order, on the pushed commit', (t) => {
  const result = runRelease(t, { released: [tags[1]] });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.creates.map(call => call[2]), tags.filter(tag => tag !== tags[1]));

  const ggpk = readPackage('poe2-tree-core');
  const create = result.creates.find(call => call[2] === ggpk.tag);
  const option = name => create[create.indexOf(name) + 1];
  assert.equal(option('--target'), 'abc123');
  assert.equal(option('--title'), ggpk.title);
  assert.equal(option('--notes'), changelogSection(readFileSync(join(root, 'packages/poe2-tree-core/CHANGELOG.md'), 'utf8'), ggpk.version));
  assert.match(result.stdout, new RegExp(`Released ${tags.length - 1} package\\(s\\) on GitHub`));
});

test('a version that already has its Release is skipped', (t) => {
  const result = runRelease(t, { released: tags });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.creates.length, 0);
  assert.match(result.stdout, /Nothing to release/);
});

test('--package releases only that package', (t) => {
  const result = runRelease(t, {}, ['--package', 'ggpk']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.creates.map(call => call[2]), [readPackage('poe2-ggpk').tag]);
});

test('--target overrides the commit GitHub Actions gives', (t) => {
  const result = runRelease(t, {}, ['--package', 'ggpk', '--target', 'def456']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.creates[0].includes('def456'));
});

test('--check creates nothing and names what is ready', (t) => {
  const result = runRelease(t, {}, ['--check'], {});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.creates.length, 0);
  assert.equal(result.stdout.match(/^ready /gm).length, tags.length);
});

test('without a commit to tag nothing is created', (t) => {
  const result = runRelease(t, {}, [], {});
  assert.notEqual(result.status, 0);
  assert.equal(result.calls.length, 0);
  assert.match(result.stderr, /No commit to tag/);
});

test('an unknown package is rejected before any gh command', (t) => {
  const result = runRelease(t, {}, ['--package', 'unknown']);
  assert.notEqual(result.status, 0);
  assert.equal(result.calls.length, 0);
});

test('a GitHub failure is not mistaken for a missing Release', (t) => {
  const result = runRelease(t, { viewError: 'HTTP 401: Bad credentials' });
  assert.notEqual(result.status, 0);
  assert.equal(result.creates.length, 0);
  assert.match(result.stderr, /Could not check the GitHub Release/);
});

test('a failed create stops the run', (t) => {
  const result = runRelease(t, { createError: 'HTTP 403: Resource not accessible by integration' });
  assert.notEqual(result.status, 0);
  assert.equal(result.creates.length, 1);
});

test('changelogSection takes the lines under the version up to the next heading', () => {
  const changelog = '# Changelog\n\nIntro [link](x).\n\n## [2.0.0] - 2026-12-13\n\n### Added\n\n- new\n\n## [1.0.0] - 2026-01-01\n\n- old\n';
  assert.equal(changelogSection(changelog, '2.0.0'), '### Added\n\n- new');
  assert.equal(changelogSection(changelog, '1.0.0'), '- old');
});

test('changelogSection stops at the link references', () => {
  assert.equal(changelogSection('## [1.0.0]\n\n- one\n\n[1.0.0]: https://example.com\n', '1.0.0'), '- one');
});

test('changelogSection throws for a missing or blank section', () => {
  assert.throws(() => changelogSection('## [1.0.0]\n\n- one\n', '1.0.1', 'packages/x/CHANGELOG.md'), /packages\/x\/CHANGELOG\.md has no notes under "## \[1\.0\.1\]"/);
  assert.throws(() => changelogSection('## [1.0.1]\n\n## [1.0.0]\n\n- one\n', '1.0.1'), /CHANGELOG\.md has no notes/);
  assert.throws(() => changelogSection('## [1.0.10]\n\n- ten\n', '1.0.1'), /has no notes/);
});

test('every package has notes for its current version', () => {
  for (const dir of ORDER) {
    const { version } = readPackage(dir);
    assert.doesNotThrow(() => changelogSection(readFileSync(join(root, `packages/${dir}/CHANGELOG.md`), 'utf8'), version), dir);
  }
});

test('every package under packages/ is released, after the packages it depends on', () => {
  const dirs = readdirSync(join(root, 'packages'), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
  assert.deepEqual([...ORDER].sort(), dirs.sort());

  const nameToDir = new Map(ORDER.map(dir => [readPackage(dir).name, dir]));

  ORDER.forEach((dir, index) => {
    const { dependencies = {} } = JSON.parse(readFileSync(join(root, `packages/${dir}/package.json`), 'utf8'));

    for (const name of Object.keys(dependencies).filter(name => nameToDir.has(name))) {
      assert.ok(ORDER.indexOf(nameToDir.get(name)) < index, `${dir} comes before ${name}`);
    }
  });
});

test('the manual release run offers every package', () => {
  const workflow = readFileSync(join(root, '.github/workflows/release.yml'), 'utf8');
  const options = [...workflow.matchAll(/^ {10}- ([a-z-]+)$/gm)].map(match => match[1]).filter(option => option !== 'all');
  assert.deepEqual(options, ORDER.map(dir => readPackage(dir).short));
});

// npm 12 drops a `bin` entry whose path starts with "./" when it publishes ("script name ... was invalid and removed"):
// tree-extractor 2.4.0 went out without its CLI that way.
test('no package names its CLI with a leading ./', () => {
  for (const dir of ORDER) {
    const { bin = {} } = JSON.parse(readFileSync(join(root, `packages/${dir}/package.json`), 'utf8'));

    for (const [command, path] of Object.entries(bin)) {
      assert.ok(!path.startsWith('./'), `${dir}: bin ${command} is ${path}`);
    }
  }
});
