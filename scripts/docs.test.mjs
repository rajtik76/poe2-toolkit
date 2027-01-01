import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { anchorsOf, brokenLinks, exampleErrors, examplesOf, ownNames, unknownNames, unnamed } from './lib/docs.mjs';
import { ROOT } from './lib/release-packages.mjs';

test('a name is in a text as a whole word alone', () => {
  assert.deepEqual(unnamed(['canRoll', 'rollWeight', 'Mods'], 'See `canRoll(item)` and `rollWeights`; `Mods.Id`.'), ['rollWeight']);
});

test('a name handed on from a dependency is not a package\'s own, another thing by that name is', () => {
  const rule = () => {};

  assert.deepEqual(ownNames({ rule, build: () => {}, LIMIT: 2 }, [{ rule, LIMIT: 1 }]), ['build', 'LIMIT']);
});

test('a name of code no source has is found: in backticks in a doc, anywhere in a plain text', () => {
  const words = new Set(['itemTags', 'maxSockets']);

  assert.deepEqual(unknownNames('`itemTags(data)` and `oldName`, `oldName` again, poeNinja', words), ['oldName']);
  assert.deepEqual(unknownNames('itemTags reads maxSockets and goneField', words, { plain: true }), ['goneField']);
  // The start of several, a path, a type, a table.
  assert.deepEqual(unknownNames('`canSocketIn...`, `./src/buildAll.ts`, `ItemData`, `Mods.SpawnWeight`', words), []);
});

test('the headings have the anchors GitHub gives them', () => {
  assert.deepEqual([...anchorsOf('# The `A` table: rows & columns\n\n```sh\n# a comment\n```\n\n## See [B](./b.md)')], ['the-a-table-rows--columns', 'see-b']);
});

test('a link to a missing file or heading is found, relative or by its address on GitHub', () => {
  const files = { 'README.md': '# Top', packages: '', 'packages/a': '', 'packages/a/README.md': '## Use', 'packages/a/src/x.ts': 'code' };
  const read = path => files[path] ?? null;
  const main = 'https://github.com/rajtik76/poe2-toolkit/blob/main';
  const good = ['#use', '../../README.md#top', '../a', '../a/#use', './src/x.ts#L1', `${main}/README.md#top`, 'https://example.com/gone', '#'];
  const bad = ['#gone', '../../GONE.md', '../../README.md#gone', '../a#gone', '../b', `${main}/packages/b`];
  const text = `## Use\n${[...good, ...bad].map(link => `[x](${link})`).join('\n')}\n\`\`\`md\n[x](./in-code.md)\n\`\`\``;

  assert.deepEqual(brokenLinks('packages/a/README.md', text, read), bad);
});

test('the TypeScript examples come with the line of their code', () => {
  assert.deepEqual(examplesOf('a\n\n```ts\nconst a = 1;\n```\n\n- b\n\n  ```tsx\n  <a />\n  ```\n\n```sh\nls\n```\n'), [
    { language: 'ts', code: 'const a = 1;\n', line: 4 },
    { language: 'tsx', code: '  <a />\n', line: 10 },
  ]);
});

test('an example that does not compile is named by its line; what it leaves to the reader is no error', () => {
  const errors = exampleErrors([
    { file: 'A.md', line: 10, language: 'ts', code: 'const wide = items.map((item) => item.width);\n\nexport const n: number = 1;\n' },
    { file: 'B.md', line: 20, language: 'ts', code: "import { gone } from 'node:fs';\n\nconst n: number = 'text';\n" },
  ], fileURLToPath(ROOT).replace(/\/$/, ''));

  assert.deepEqual(errors.map(line => line.slice(0, 8)), ['B.md:20:', 'B.md:22:']);
  assert.match(errors[1], /not assignable to type 'number'/);
});
