// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NodeKind } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import {
  ASCENDANCY_HOW_IT_WORKS,
  CLASS_HOW_IT_WORKS,
  CONNECTIONS_HOW_IT_WORKS,
  HUB_HOW_IT_WORKS,
  nodeHowItWorks,
  readmeUrl,
  repoUrl,
  sourceUrl,
} from '../src/docs/howItWorks';
import type { HowItWorks } from '../src/docs/howItWorks';

const TREE_CORE = fileURLToPath(new URL('../../../packages/poe2-tree-core/', import.meta.url));

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
function anchorOf(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
}

const README_ANCHORS = readFileSync(`${TREE_CORE}README.md`, 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('#'))
  .map((line) => anchorOf(line.replace(/^#+\s*/, '')));

const KINDS: NodeKind[] = [
  'normal',
  'notable',
  'keystone',
  'mastery',
  'jewel',
  'attribute',
  'classStart',
  'ascendancyStart',
  'ascendancyNormal',
  'ascendancyNotable',
];


describe('nodeHowItWorks', () => {
  it('explains every node kind, pointing at a README section and a source file', () => {
    for (const kind of KINDS) {
      const note = nodeHowItWorks(kind);

      expect(note.text.length).toBeGreaterThan(0);
      expect(README_ANCHORS).toContain(note.readme);
      expect(readmeUrl(note)).toBe(`https://github.com/rajtik76/poe2-toolkit/tree/main/packages/poe2-tree-core#${note.readme}`);
      expect(sourceUrl(note)).toBe(`https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tree-core/src/${note.source}`);
      expect(existsSync(`${TREE_CORE}src/${note.source}`)).toBe(true);
    }
  });
});

describe('the notes of the classes sheet', () => {
  it('point at a README heading and a source file that exist', () => {
    const notes: HowItWorks[] = [HUB_HOW_IT_WORKS, CLASS_HOW_IT_WORKS, ASCENDANCY_HOW_IT_WORKS, CONNECTIONS_HOW_IT_WORKS];

    for (const note of notes) {
      expect(README_ANCHORS).toContain(note.readme);
      expect(existsSync(`${TREE_CORE}src/${note.source}`)).toBe(true);
    }
  });
});

describe('further reading', () => {
  it('points at a heading that exists in the file it names', () => {
    const REPO = fileURLToPath(new URL('../../../', import.meta.url));

    for (const link of CONNECTIONS_HOW_IT_WORKS.also ?? []) {
      const [file, anchor] = link.path.split('#');
      const anchors = readFileSync(`${REPO}${file}`, 'utf8')
        .split('\n')
        .filter((line) => line.startsWith('#'))
        .map((line) => anchorOf(line.replace(/^#+\s*/, '')));

      expect(anchors).toContain(anchor);
      expect(repoUrl(link.path)).toBe(`https://github.com/rajtik76/poe2-toolkit/blob/main/${link.path}`);
    }
  });
});
