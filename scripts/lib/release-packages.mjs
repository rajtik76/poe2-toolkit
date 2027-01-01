// The packages the Release workflow ships, and what each one's release is called. Shared by publish-changed.mjs (npm)
// and github-release.mjs (tags and GitHub Releases), so both walk the same list in the same order.
import { readFileSync } from 'node:fs';

export const ROOT = new URL('../../', import.meta.url);

// Dependency order: a package is published only after everything it depends on.
export const ORDER = [
  'poe2-patch-version', // no internal deps
  'poe2-stat-descriptions', // no internal deps
  'poe2-ggpk', // -> patch-version, stat-descriptions
  'poe2-tree-core', // no internal deps
  'poe2-tree-scene', // -> tree-core
  'poe2-tree-react', // -> tree-scene
  'poe2-tree-extractor', // -> ggpk, tree-core
  'poe2-item-extractor', // -> ggpk
  'poe2-gem-core', // -> stat-descriptions
  'poe2-gem-extractor', // -> ggpk, gem-core
  'poe2-skillpanel-extractor', // -> ggpk
  'poe2-skillpanel-scene', // -> gem-core
  'poe2-rune-extractor', // -> ggpk
  'poe2-mod-core', // -> stat-descriptions
  'poe2-mod-extractor', // -> ggpk, mod-core
  'poe2-item-core', // -> mod-core
  'poe2-tooltip-core', // -> stat-descriptions, tree-core, mod-core, item-core, gem-core
  'poe2-tooltip-extractor', // -> ggpk, tooltip-core
  'poe2-tooltip-react', // -> tooltip-core
  'poe2-paperdoll-extractor', // -> ggpk
  'poe2-paperdoll-core', // -> item-core
  'poe2-paperdoll-scene', // -> paperdoll-core, item-core
  'poe2-paperdoll-react', // -> paperdoll-scene, tooltip-core, tooltip-react
  'poe2-skillpanel-react', // -> skillpanel-scene, tooltip-core, tooltip-react
];

// `--package ggpk` or `all`/nothing; an unknown name throws before anything runs.
export function selectPackages(selected) {
  if (!selected || selected === 'all') {
    return ORDER.map(readPackage);
  }

  const dir = `poe2-${selected}`;

  if (!ORDER.includes(dir)) {
    throw new Error(`Unknown release package: ${selected}`);
  }

  return [readPackage(dir)];
}

export function readPackage(dir) {
  const { name, version } = JSON.parse(readFileSync(new URL(`packages/${dir}/package.json`, ROOT), 'utf8'));
  const short = dir.slice('poe2-'.length);

  return { dir, name, version, short, tag: `${short}-v${version}`, title: `${short} v${version}` };
}

// The lines under `## [version]` up to the next version heading or the link references at the end, trimmed. A missing or
// blank section throws: a version is never released without its notes.
export function changelogSection(changelog, version, file = 'CHANGELOG.md') {
  const lines = changelog.split('\n');
  const start = lines.findIndex(line => line.startsWith(`## [${version}]`));
  const rest = start === -1 ? [] : lines.slice(start + 1);
  const end = rest.findIndex(line => line.startsWith('## ') || /^\[[^\]]+\]:\s/.test(line));
  const notes = rest.slice(0, end === -1 ? rest.length : end).join('\n').trim();

  if (notes === '') {
    throw new Error(`${file} has no notes under "## [${version}]".`);
  }

  return notes;
}
