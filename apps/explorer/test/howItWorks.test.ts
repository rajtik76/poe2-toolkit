// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NodeKind } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import { ATLAS_HOW_IT_WORKS } from '../src/docs/atlasNotes';
import { AUGMENT_HOW_IT_WORKS } from '../src/docs/augmentNotes';
import * as GEM_NOTES from '../src/docs/gemNotes';
import {
  ASCENDANCY_HOW_IT_WORKS,
  CLASS_HOW_IT_WORKS,
  CONNECTIONS_HOW_IT_WORKS,
  HUB_HOW_IT_WORKS,
  nodeHowItWorks,
  QUEST_REWARDS_HOW_IT_WORKS,
  readmeUrl,
  repoUrl,
  sourceUrl,
} from '../src/docs/howItWorks';
import type { HowItWorks } from '../src/docs/howItWorks';
import { ITEM_HOW_IT_WORKS } from '../src/docs/itemNotes';
import { MOD_HOW_IT_WORKS } from '../src/docs/modNotes';
import { SKILLPANEL_HOW_IT_WORKS } from '../src/docs/skillpanelNotes';
import { ATLAS_INTRO, AUGMENTS_INTRO, GEMS_INTRO, INTRO_README, introReadmeUrl, ITEMS_INTRO, MODS_INTRO, SKILLPANEL_INTRO } from '../src/docs/toolkitIntro';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
function anchorOf(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
}

/** The anchors of every heading in a Markdown file under the repo root. */
function anchorsIn(file: string): string[] {
  return readFileSync(`${REPO}${file}`, 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('#'))
    .map((line) => anchorOf(line.replace(/^#+\s*/, '')));
}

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
      const pkg = note.pkg ?? 'poe2-tree-core';

      expect(anchorsIn(`packages/${pkg}/README.md`)).toContain(note.readme);
      expect(readmeUrl(note)).toBe(`https://github.com/rajtik76/poe2-toolkit/tree/main/packages/${pkg}#${note.readme}`);
      expect(sourceUrl(note)).toBe(`https://github.com/rajtik76/poe2-toolkit/blob/main/packages/${pkg}/src/${note.source}`);
      expect(existsSync(`${REPO}packages/${pkg}/src/${note.source}`)).toBe(true);
    }
  });
});

describe('the note of the quest rewards', () => {
  it('points at a README heading and a source file that exist', () => {
    const note = QUEST_REWARDS_HOW_IT_WORKS;

    expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
    expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);
  });
});

describe('the notes of the classes sheet', () => {
  it('point at a README heading and a source file that exist', () => {
    const notes: HowItWorks[] = [HUB_HOW_IT_WORKS, CLASS_HOW_IT_WORKS, ASCENDANCY_HOW_IT_WORKS, CONNECTIONS_HOW_IT_WORKS];

    for (const note of notes) {
      expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
      expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);
    }
  });
});

describe('further reading', () => {
  it('points at a heading that exists in the file it names', () => {
    for (const link of [...CONNECTIONS_HOW_IT_WORKS.also!, ...QUEST_REWARDS_HOW_IT_WORKS.also!]) {
      const [file = '', anchor] = link.path.split('#');
      expect(anchorsIn(file)).toContain(anchor);
      expect(repoUrl(link.path)).toBe(`https://github.com/rajtik76/poe2-toolkit/blob/main/${link.path}`);
    }
  });
});

describe('the tour of the toolkit', () => {
  it('points at a heading that exists in the root README', () => {
    expect(anchorsIn('README.md')).toContain(INTRO_README.anchor);
    expect(introReadmeUrl()).toBe('https://github.com/rajtik76/poe2-toolkit#how-it-fits-together');
  });
});

describe('the notes of the gems sheet', () => {
  const notes = Object.values(GEM_NOTES).filter((value): value is HowItWorks => typeof value === 'object');
  const gemReadme = anchorsIn('packages/poe2-gem-extractor/README.md');

  it("point at a heading of gem-extractor's README, a source file and further reading that exist", () => {
    expect(notes.length).toBeGreaterThan(5);

    for (const note of notes) {
      expect(gemReadme).toContain(note.readme);
      expect(readmeUrl(note)).toBe(`https://github.com/rajtik76/poe2-toolkit/tree/main/packages/poe2-gem-extractor#${note.readme}`);
      expect(existsSync(`${REPO}packages/poe2-gem-extractor/src/${note.source}`)).toBe(true);

      for (const link of note.also ?? []) {
        const [file = '', anchor] = link.path.split('#');
        expect(anchorsIn(file)).toContain(anchor);
      }
    }
  });

  it('point the tour at a heading of the README', () => {
    expect(gemReadme).toContain(GEMS_INTRO.link.href.split('#')[1]);
  });
});

describe('the notes of the Atlas sheet', () => {
  it("point at a heading of each package's README, a source file and further reading that exist, and the tour at tree-core's", () => {
    for (const note of ATLAS_HOW_IT_WORKS) {
      expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
      expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);

      for (const link of note.also ?? []) {
        const [file = '', anchor] = link.path.split('#');
        expect(anchorsIn(file)).toContain(anchor);
      }
    }

    expect(anchorsIn('packages/poe2-tree-core/README.md')).toContain(ATLAS_INTRO.link.href.split('#')[1]);
  });
});

describe('the notes of the items sheet', () => {
  it("point at a heading of each package's README, a source file and further reading that exist, and the tour at item-extractor's", () => {
    for (const note of ITEM_HOW_IT_WORKS) {
      expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
      expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);

      for (const link of note.also ?? []) {
        const [file = '', anchor] = link.path.split('#');

        if (anchor !== undefined) {
          expect(anchorsIn(file)).toContain(anchor);
        }

        expect(existsSync(`${REPO}${file}`)).toBe(true);
      }
    }

    expect(anchorsIn('packages/poe2-item-extractor/README.md')).toContain(ITEMS_INTRO.link.href.split('#')[1]);
    expect(ITEMS_INTRO.tabs.map((tab) => tab.key)).toEqual(['item', 'mods', 'tooltip', 'stats', 'code', 'docs']);
  });
});

describe('the notes of the skills sheet', () => {
  it("point at a heading of each package's README, a source file and further reading that exist, and the tour at skillpanel-scene's", () => {
    for (const note of SKILLPANEL_HOW_IT_WORKS) {
      expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
      expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);

      for (const link of note.also ?? []) {
        const [file, anchor] = link.path.split('#') as [string, string?];

        expect(existsSync(`${REPO}${file}`)).toBe(true);
        expect(anchor === undefined || anchorsIn(file).includes(anchor)).toBe(true);
      }
    }

    expect(anchorsIn('packages/poe2-skillpanel-scene/README.md')).toContain(SKILLPANEL_INTRO.link.href.split('#')[1]);
    expect(SKILLPANEL_INTRO.tabs.map((tab) => tab.key)).toEqual(['extractor', 'core', 'scene', 'react', 'code', 'docs']);
  });
});

describe('the notes of the augments and the mods sheets', () => {
  it("point at a heading of each package's README, a source file and further reading that exist, and the tours at the extractors'", () => {
    for (const note of [...AUGMENT_HOW_IT_WORKS, ...MOD_HOW_IT_WORKS]) {
      expect(anchorsIn(`packages/${note.pkg}/README.md`)).toContain(note.readme);
      expect(existsSync(`${REPO}packages/${note.pkg}/src/${note.source}`)).toBe(true);

      for (const link of note.also ?? []) {
        expect(existsSync(`${REPO}${link.path.split('#')[0]}`)).toBe(true);
      }
    }

    expect(anchorsIn('packages/poe2-rune-extractor/README.md')).toContain(AUGMENTS_INTRO.link.href.split('#')[1]);
    expect(anchorsIn('packages/poe2-mod-extractor/README.md')).toContain(MODS_INTRO.link.href.split('#')[1]);
    expect(AUGMENTS_INTRO.tabs.map((tab) => tab.key)).toEqual(['augment', 'core', 'tooltip', 'code', 'docs']);
    expect(MODS_INTRO.tabs.map((tab) => tab.key)).toEqual(['mod', 'core', 'code', 'docs']);
  });
});
