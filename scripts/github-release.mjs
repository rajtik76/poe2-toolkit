#!/usr/bin/env node
// Tags each package version that has no GitHub Release yet and publishes the Release, its notes taken from the version's
// section of the package's CHANGELOG.md. Run by the Release workflow after publish-changed.mjs, so a tag only appears once
// npm has the version. A version that already has a Release is skipped, so a rerun picks up only what a failed run left.
//
// `--check` creates nothing: it fails when a version to release has no CHANGELOG section, and runs before the publish so a
// version never reaches npm without its notes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { changelogSection, ROOT, selectPackages } from './lib/release-packages.mjs';

const { values } = parseArgs({
  options: {
    package: { type: 'string' },
    check: { type: 'boolean', default: false },
    target: { type: 'string', default: process.env.GITHUB_SHA },
  },
});

const packages = selectPackages(values.package);

if (!values.check && !values.target) {
  throw new Error('No commit to tag: pass --target <sha> (GitHub Actions sets GITHUB_SHA).');
}

function gh(args) {
  return execFileSync('gh', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
}

function hasRelease(tag) {
  try {
    gh(['release', 'view', tag, '--json', 'tagName']);

    return true;
  } catch (error) {
    // Only a missing release means create it. Auth or API outages must fail.
    if (/release not found/i.test(error.stderr?.toString() ?? '')) {
      return false;
    }

    throw new Error(`Could not check the GitHub Release ${tag}.`, { cause: error });
  }
}

function releaseNotes({ dir, version }) {
  const file = `packages/${dir}/CHANGELOG.md`;

  return changelogSection(readFileSync(new URL(file, ROOT), 'utf8'), version, file);
}

let released = 0;

for (const pkg of packages) {
  if (hasRelease(pkg.tag)) {
    console.log(`skip    ${pkg.tag} (already released)`);
    continue;
  }

  const notes = releaseNotes(pkg);

  if (values.check) {
    console.log(`ready   ${pkg.tag}`);
    continue;
  }

  gh(['release', 'create', pkg.tag, '--target', values.target, '--title', pkg.title, '--notes', notes]);
  console.log(`release ${pkg.tag}`);
  released++;
}

if (!values.check) {
  console.log(released === 0 ? 'Nothing to release - every version has its GitHub Release.' : `Released ${released} package(s) on GitHub.`);
}
