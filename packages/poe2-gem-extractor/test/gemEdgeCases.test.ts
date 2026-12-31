/** The gem build against sparse tables: rows with columns missing, which the game's tables rarely have but a patch can. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildGems } from '../src/buildGems';

const META_FILE = 'Data/StatDescriptions/meta_gem_stat_descriptions.csd';

const FILES: Record<string, string> = {
  [META_FILE.toLowerCase()]: ['description', '\t1 meta_only_test', '\t1', '\t\t# "Meta Only +{0}"'].join('\n'),
};

const TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [
    // 0: no name. 1: a gem with a named base item. 2: a gem of the meta kind.
    { Id: 'Metadata/Items/Gems/Bare', InheritsFrom: '' },
    { Id: 'Metadata/Items/Gems/Parent', Name: 'Parent' },
    { Id: 'Metadata/Items/Gems/Meta', Name: 'Meta' },
    { Id: 'Metadata/Items/Gems/NoGrant', Name: 'No Grant' },
    { Id: 'Metadata/Items/Gems/Curve', Name: 'Curve' },
    { Id: 'Metadata/Items/Gems/Nameless', Name: undefined },
  ],
  ActiveSkills: [
    { DisplayedName: 'Accelerated Growth (<<support_context_spell>>)' },
  ],
  GrantedEffects: [
    // 0: the further skills of Parent and Nameless: a support with a stat set of its own, one with none.
    { Id: 'Echo', IsSupport: true, StatSet: 0 },
    { Id: 'Mute' },
    // 2: Parent's further skill with a marked name.
    { Id: 'Growth', ActiveSkill: 0, StatSet: 0 },
    // 3: the support of a meta gem.
    { Id: 'MetaSupport', IsSupport: true, StatSet: 1 },
    // 4: a skill with a level curve.
    { Id: 'CurveSkill', StatSet: 0 },
  ],
  GemEffects: [
    { GrantedEffect: 4, GrantedEffectDisplayOrder: [] },
    { AdditionalGrantedEffects: [], GemTags: [99] },
    { GrantedEffect: 0, AdditionalGrantedEffects: [2], GemTags: [0] },
    { GrantedEffect: 3, GemTags: [1] },
    {},
    { GrantedEffect: 0, AdditionalGrantedEffects: [1, 0] },
  ],
  GemTags: [{ Id: 'minion' }, { Id: 'meta', Name: 'Meta' }],
  GrantedEffectStatSets: [{ UseSetAttackMulti: false }, { ConstantStats: [0], ConstantStatsValues: [7] }],
  GrantedEffectStatSetsPerLevel: [
    { StatSet: 0, GemLevel: 1 },
    { StatSet: 1, GemLevel: 1 },
  ],
  Stats: [{ Id: 'meta_only_test' }],
  // Progression 5 holds a row with no required level.
  ItemExperiencePerLevel: [{ ItemExperienceType: 5, ItemCurrentLevel: 1 }],
  GrantedEffectsPerLevel: [
    { GrantedEffect: 4, Level: 2, AdditionalAttackTime: 0 },
    { GrantedEffect: 4 },
    { GrantedEffect: 4, Level: 1 },
  ],
  SkillGems: [
    // 0: a gem with no column but its base item: no GemType, colour, effects. The first row carries the columns the
    // origins read, as a decoded table always does.
    { BaseItemType: 0, CraftingTypes: [], BaseSkillGem: null },
    // 1: a row with no base item at all.
    { GemType: 0 },
    // 2: an effect with a tag the table lacks, and no skill.
    { BaseItemType: 3, GemEffects: [1] },
    // 3: skills with a base item that has no name.
    { BaseItemType: 5, GemType: 0, GemEffects: [5] },
    // 4: further skills of a named gem.
    { BaseItemType: 1, GemType: 0, GemEffects: [2] },
    // 5: a meta gem.
    { BaseItemType: 2, GemType: 1, GemEffects: [3] },
    // 6: a gem whose skill has per-level rows out of order and one with no level, and whose progression has no required level.
    { BaseItemType: 4, GemType: 0, GemEffects: [0], ItemExperienceType: 5 },
    // 7: the same curve with no progression at all.
    { BaseItemType: 4, GemType: 0, GemEffects: [0] },
    // 8: an effect row with no skill.
    { BaseItemType: 3, GemType: 0, GemEffects: [4] },
  ],
};

const source: GgpkSource = {
  table: (name) => Promise.resolve(TABLES[name] ?? []),
  file: (path) => Promise.resolve(FILES[path] !== undefined ? new Uint8Array(Buffer.from(FILES[path], 'utf16le')) : null),
};

describe('buildGems with sparse rows', () => {
  it('builds a gem that has only its base item as an active, white, untagged gem with no text, art or scaling', async () => {
    const { gems, requirements, scaling } = await buildGems(source);

    expect(gems['Metadata/Items/Gems/Bare']).toMatchObject({ name: '', kind: 'active', type: 'active', color: 'w', tags: [], description: null, icon: null, hoverImage: null, itemArt: null, maxLevel: 1 });
    expect(requirements['Metadata/Items/Gems/Bare']).toBeUndefined();
    expect(scaling['Metadata/Items/Gems/Bare']).toBeUndefined();
  });

  it("gives a gem of the game's meta type its name, and the kind spirit it had first", async () => {
    const meta = { BaseItemType: 3, GemType: 2, GemEffects: [4], CraftingTypes: [], BaseSkillGem: null };
    const { gems } = await buildGems({ ...source, table: (name) => (name === 'SkillGems' ? Promise.resolve([meta]) : source.table(name)) });

    expect(Object.values(gems).map(({ type, kind }) => [type, kind])).toEqual([['meta', 'spirit']]);
  });

  it('skips a row with no base item, and drops a tag the table lacks', async () => {
    const { gems } = await buildGems(source);

    expect(Object.keys(gems).sort()).toEqual(['Bare', 'Curve', 'Meta', 'Nameless', 'NoGrant', 'Parent'].map((name) => `Metadata/Items/Gems/${name}`));
    expect(gems['Metadata/Items/Gems/NoGrant']?.tags).toEqual([]);
  });

  it('renders the support of a meta gem through the meta file', async () => {
    const { scaling } = await buildGems(source);

    expect(scaling['Metadata/Items/Gems/Meta']?.levels[0]?.stats).toEqual([{ text: 'Meta Only +7', min: 7, max: 7 }]);
  });

  it("gives a further skill the game's marked name beside the name the player reads", async () => {
    const { scaling } = await buildGems(source);
    const [growth] = scaling['Metadata/Items/Gems/Parent']!.grantedSkills;

    expect(growth).toMatchObject({ id: 'Growth', name: 'Accelerated Growth (Spell)', nameMarkup: 'Accelerated Growth (<<support_context_spell>>)' });
  });

  it("labels the skills of a gem whose base item has no name with the empty name, rather than failing", async () => {
    const { gems, scaling } = await buildGems(source);
    const [mute, echo] = scaling['Metadata/Items/Gems/Nameless']!.grantedSkills;

    expect(gems['Metadata/Items/Gems/Nameless']?.name).toBe('');
    expect(scaling['Metadata/Items/Gems/Nameless']?.label).toBe('');
    expect([mute?.label, echo?.label]).toEqual(['', '']);
  });

  it('builds a requirement curve from per-level rows in any order, a row with no level skipped and no progression reading as level 1', async () => {
    const { requirements } = await buildGems(source);

    expect(requirements['Metadata/Items/Gems/Curve']?.levels).toEqual({
      1: { requiredLevel: 1, str: 0, dex: 0, int: 0 },
      2: { requiredLevel: 1, str: 0, dex: 0, int: 0 },
    });
  });
});
