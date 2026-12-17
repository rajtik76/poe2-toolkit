import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { createDescriptions } from '../src/descriptions';

const block = (stat: string, text: string): string[] => ['description', `\t1 ${stat}`, '\t1', `\t\t# "${text}"`];

const GEM_FILE = 'Data/StatDescriptions/gem_stat_descriptions.csd';
const META_FILE = 'Data/StatDescriptions/meta_gem_stat_descriptions.csd';
const SET_0 = 'Data/StatDescriptions/specific_skill_stat_descriptions/bolt/statset_0.csd';
const SET_1 = 'Data/StatDescriptions/specific_skill_stat_descriptions/bolt/statset_1.csd';

const FILES: Record<string, string> = {
  [GEM_FILE.toLowerCase()]: block('gem_only_test', 'Gem Only +{0}').join('\n'),
  [META_FILE.toLowerCase()]: block('meta_only_test', 'Meta Only +{0}').join('\n'),
  [SET_0.toLowerCase()]: [...block('set_zero_test', 'Set Zero +{0}'), ...block('linked_test', 'Deals [Hit|Hits] {0}')].join('\n'),
};

const source: GgpkSource = {
  table: () => Promise.resolve([]),
  file: (path) => Promise.resolve(FILES[path] !== undefined ? new Uint8Array(Buffer.from(FILES[path], 'utf16le')) : null),
};

const texts = (lines: { text: string }[]): string[] => lines.map((line) => line.text);

describe('statSetScope', () => {
  it('renders a support through the gem file, and a meta gem support through the meta file', async () => {
    const descriptions = createDescriptions(source);
    const support = { IsSupport: true };
    const gemScope = await descriptions.statSetScope(support, undefined, 0, false);
    const metaScope = await descriptions.statSetScope(support, undefined, 0, true);

    expect(texts(descriptions.renderStats(gemScope!, new Map([['gem_only_test', 5]])))).toEqual(['Gem Only +5']);
    expect(texts(descriptions.renderStats(metaScope!, new Map([['meta_only_test', 5]])))).toEqual(['Meta Only +5']);
    expect(descriptions.describingScope('meta_only_test', [gemScope])).toBeUndefined();
  });

  it("falls back to the skill's first file for a set that has none of its own", async () => {
    const descriptions = createDescriptions(source);
    const scope = await descriptions.statSetScope({}, { StatDescription: SET_0 }, 1, false);

    expect(texts(descriptions.renderStats(scope!, new Map([['set_zero_test', 3]])))).toEqual(['Set Zero +3']);
  });

  it('gives no scope for a skill whose files the source lacks, or that names none', async () => {
    const descriptions = createDescriptions(source);

    await expect(descriptions.statSetScope({}, { StatDescription: SET_1 }, 1, false)).resolves.toBeNull();
    await expect(descriptions.statSetScope({}, undefined, 0, false)).resolves.toBeNull();
  });
});

describe('renderStats', () => {
  it("keeps the game's keyword link beside the text the player reads", async () => {
    const descriptions = createDescriptions(source);
    const scope = await descriptions.statSetScope({}, { StatDescription: SET_0 }, 0, false);

    expect(descriptions.renderStats(scope!, new Map([['linked_test', 4], ['set_zero_test', 2]]))).toEqual([
      { text: 'Set Zero +2', min: 2, max: 2 },
      { text: 'Deals Hits 4', markup: 'Deals [Hit|Hits] 4', min: 4, max: 4 },
    ]);
  });
});
