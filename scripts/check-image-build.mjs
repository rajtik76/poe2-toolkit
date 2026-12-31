#!/usr/bin/env node
// Fails when the Explorer's Dockerfile does not build a package before another one that imports it. `npm run build` builds
// them all, so nothing else in CI shows it: the deploy does.
import { readdirSync, readFileSync } from 'node:fs';
import { builtPackages, imageBuildProblems, importedPackages } from './lib/image-build.mjs';
import { ROOT } from './lib/release-packages.mjs';

const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const commands = read('apps/explorer/Dockerfile').replace(/^#.*$/gm, '');
// The Explorer itself, built last, is no package: vite reads the packages from their source.
const built = builtPackages(commands, JSON.parse(read('package.json')).scripts).filter(name => name !== 'explorer');
const imports = Object.fromEntries(built.map(name => {
  const src = `packages/poe2-${name}/src/`;
  const files = readdirSync(new URL(src, ROOT), { recursive: true }).filter(file => /\.tsx?$/.test(file));

  return [name, [...new Set(files.flatMap(file => importedPackages(read(src + file))))]];
}));
const problems = built.length === 0 ? ['it builds no package'] : imageBuildProblems(built, imports);

if (problems.length > 0) {
  console.error(`apps/explorer/Dockerfile would not build:\n\n${problems.map(line => `  ${line}`).join('\n')}`);
  process.exit(1);
}

console.log(`apps/explorer/Dockerfile builds its ${built.length} packages in an order that works.`);
