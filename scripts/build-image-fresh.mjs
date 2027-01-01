#!/usr/bin/env node
// Builds the Explorer's image as a server that has nothing does: from the files of a commit alone, the base images pulled,
// every layer built and the game data fetched afresh. Nothing is kept of it. The pre-push hook runs it, since a push to
// main deploys the Explorer.
//
//   node scripts/build-image-fresh.mjs [<commit>]     # HEAD by default
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutBuildCaches } from './lib/image-build.mjs';
import { ROOT } from './lib/release-packages.mjs';

const commit = process.argv[2] ?? 'HEAD';
const work = mkdtempSync(join(tmpdir(), 'poe2-image-'));

try {
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
    throw new Error('Docker does not run: start it, the image of the Explorer is built before a push');
  }

  const archive = join(work, 'commit.tar');
  const context = join(work, 'repo');
  execFileSync('git', ['archive', '--prefix=repo/', '-o', archive, commit], { cwd: fileURLToPath(ROOT) });
  execFileSync('tar', ['-xf', archive, '-C', work]);

  const dockerfile = join(context, 'apps/explorer/Dockerfile');
  writeFileSync(dockerfile, withoutBuildCaches(readFileSync(dockerfile, 'utf8')));

  const { status } = spawnSync('docker', ['build', '--no-cache', '--pull', '--output', 'type=cacheonly', '-f', dockerfile, context], { stdio: 'inherit' });

  process.exitCode = status ?? 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
