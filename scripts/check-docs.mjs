#!/usr/bin/env node
// Fails when the docs fall behind the code: a public function or a table an extractor reads that no doc names, a name no
// source has any more, a link that leads nowhere, an example that does not type-check, a sheet of the Explorer its README
// leaves out. What a sentence says of the code no script can check: docs/RELEASING.md has that read before a release.
// Needs the packages built.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { brokenLinks, exampleErrors, examplesOf, ownNames, unknownNames, unnamed } from './lib/docs.mjs';
import { ORDER, ROOT } from './lib/release-packages.mjs';

/** Names the docs give of other projects and of the browser. */
const OTHERS = [
  // Path of Building's
  'requireSkillTypes', 'excludeSkillTypes', 'addSkillTypes', 'weaponClassMap', 'naturalMaxLevel', 'catalystTags', 'effectId',
  // the canvas'
  'drawImage',
];

const root = fileURLToPath(ROOT).replace(/\/$/, '');
const textOf = path => readFileSync(`${root}/${path}`, 'utf8');
const read = path => (!existsSync(`${root}/${path}`) ? null : statSync(`${root}/${path}`).isDirectory() ? '' : textOf(path));
const filesIn = (folder, name) =>
  readdirSync(`${root}/${folder}`, { recursive: true }).filter(file => name.test(file) && !/(^|\/)(node_modules|dist|coverage)\//.test(file)).map(file => `${folder}/${file}`);

const NOTES = filesIn('apps/explorer/src/docs', /\.tsx?$/);
const docs = [
  'README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'NOTICE.md', 'AGENTS.md', 'apps/explorer/README.md',
  ...filesIn('docs', /\.md$/),
  ...ORDER.flatMap(name => ['README.md', 'DATA.md'].map(file => `packages/${name}/${file}`)),
].filter(path => read(path) !== null);
const problems = [];
const add = (file, names, what) => names.length > 0 && problems.push(`${file}: ${what}: ${names.join(', ')}`);

/** What each package exports so far, by its name: ORDER lists a package after everything it depends on. */
const exportsOf = new Map();

for (const name of ORDER) {
  const folder = `packages/${name}`;
  const readme = textOf(`${folder}/README.md`);
  const entries = Object.values(JSON.parse(textOf(`${folder}/package.json`)).exports).map(entry => entry.default ?? entry).filter(path => path.endsWith('.js'));
  const modules = await Promise.all(entries.map(path => import(new URL(`${folder}/${path}`, ROOT))));
  const { GGPK_TABLES = [] } = modules[0];
  const exported = Object.assign({}, ...modules);
  const { name: pkg, dependencies = {} } = JSON.parse(textOf(`${folder}/package.json`));

  exportsOf.set(pkg, exported);
  add(`${folder}/README.md`, unnamed(ownNames(exported, Object.keys(dependencies).flatMap(dependency => exportsOf.get(dependency) ?? [])), readme), 'exported and not named');
  add(`${folder}/README.md`, unnamed(GGPK_TABLES, readme), 'read and not named, tables');

  if (GGPK_TABLES.length > 0) {
    add(`${folder}/DATA.md`, unnamed(GGPK_TABLES, textOf(`${folder}/DATA.md`)), 'read and not named, tables');
  }
}

const sources = ['packages', 'apps/explorer', 'scripts'].flatMap(folder => filesIn(folder, /(\.(tsx?|mjs|js)|package\.json)$/)).filter(path => !NOTES.includes(path) && path !== 'scripts/check-docs.mjs');
const words = new Set([...OTHERS, ...`${sources.map(path => `${path}\n${textOf(path)}`).join('\n')}\n${textOf('package.json')}`.match(/[\w$]+/g)]);

for (const path of docs) {
  add(path, unknownNames(textOf(path), words), 'named and in no source');
  add(path, brokenLinks(path, textOf(path), read), 'links that lead nowhere');
}

// The Explorer's Docs tab: its own test follows the notes' links.
for (const path of NOTES) {
  const notes = [...textOf(path).matchAll(/\btext:\s*(["'`])((?:\\.|(?!\1)[\s\S])*)\1/g)].map(match => match[2]);

  add(path, unknownNames(notes.join('\n'), words, { plain: true }), 'named and in no source');
}

const sheets = [...textOf('apps/explorer/src/shell/sheets.ts').matchAll(/\blabel: '([^']+)', title: '([^']+)'/g)].map(match => match.slice(1));
const screens = textOf('apps/explorer/README.md').match(/^\d+\. \*\*[^*]+\*\*/gm) ?? [];
const described = ([label, title], i) => [label, title].some(name => screens[i]?.startsWith(`${i + 1}. **${name}`));

add('apps/explorer/README.md', sheets.filter((sheet, i) => !described(sheet, i)).map(([, title]) => title), 'sheets not among its Screens in their order');
add('apps/explorer/README.md', screens.slice(sheets.length), 'Screens that are no sheet');
problems.push(...exampleErrors(docs.flatMap(file => examplesOf(textOf(file)).map(example => ({ file, ...example }))), root));

if (problems.length > 0) {
  console.error(`The docs are behind the code:\n\n${problems.map(line => `  ${line}`).join('\n')}`);
  process.exit(1);
}

console.log(`${docs.length} docs and ${NOTES.length} files of the Explorer's notes are in step with the code.`);
