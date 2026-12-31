import { describe, expect, it } from 'vitest';
import type { Fetchers } from '../src/data/fetchers';
import { gemArtUrl, loadGemSource } from '../src/data/gemBundle';
import { gemNotes, ICONS_NOTE, ORIGINS_NOTE, RANGE_NOTE, SKILL_TYPES_NOTE, STAT_SETS_NOTE, SUPPORT_NOTE, TEMPLATE_NOTE, TOOLTIP_ART_NOTE } from '../src/docs/gemNotes';
import { bundleCode, gemCode } from '../src/gems/gemCode';
import { findGems, gemEntries, levelsOf, shownLevel, supportableGems, valuesOf } from '../src/gems/gemQuery';
import { readGemPick, withGemPick } from '../src/gems/urlState';
import { gemFiles, gemsJson, requirementsJson, scalingJson } from './gemFixture';

const served = (files: Record<string, unknown>): Fetchers => ({
  json: async (url) => files[url],
  image: async () => ({}) as CanvasImageSource,
});

describe('loadGemSource', () => {
  it("reads the gem extractor's files as they are", async () => {
    const source = await loadGemSource('/d/gems', served(gemFiles()));

    expect(source.patch).toBe('1.0.0.2');
    expect(Object.keys(source.gems)).toHaveLength(4);
    expect(source.report).toEqual({ packed: 2, missing: 0 });
    expect(source.tooltipArt.title).toBe('UI/Title');
  });

  it('refuses a meta.json without a patch, or a file that is no object', async () => {
    await expect(loadGemSource('/d/gems', served({ ...gemFiles(), '/d/gems/meta.json': {} }))).rejects.toThrow('no patch');
    await expect(loadGemSource('/d/gems', served({ ...gemFiles(), '/d/gems/meta.json': null }))).rejects.toThrow('no patch');
    await expect(loadGemSource('/d/gems', served({ ...gemFiles(), '/d/gems/gem_scaling.json': [] }))).rejects.toThrow(
      'gem_scaling.json is not an object',
    );
  });
});

describe('gemArtUrl', () => {
  it('serves a reference from icons/, under the file name the toolkit gives', () => {
    const url = gemArtUrl('/d/gems');

    expect(url('Art/2DArt/SkillIcons/IceNova.dds')).toBe('/d/gems/icons/Art/2DArt/SkillIcons/IceNova.png');
    expect(url('Art/2DArt/UIImages/Hover Image')).toBe('/d/gems/icons/Art/2DArt/UIImages/Hover%20Image.png');
  });
});

describe('gemQuery', () => {
  const entries = gemEntries(gemsJson());

  it('lists the gems by name', () => {
    expect(entries.map((entry) => entry.key)).toEqual(['SkillGemBare', 'SupportGemFire', 'Metadata/Items/Gems/SkillGemIceNova', 'Metadata/Items/Gems/SkillGemSummonSpectre']);
  });

  it('keeps two gems of one name in key order', () => {
    const twins = gemEntries({ B: gemsJson().SkillGemBare!, A: gemsJson().SkillGemBare! });

    expect(twins.map((entry) => entry.key)).toEqual(['A', 'B']);
  });

  it('gives the values of a field in the order they appear', () => {
    expect(valuesOf(entries, (gem) => gem.type)).toEqual(['active', 'support', 'meta']);
  });

  it('searches the name, the template, the key and the tags, and filters by kind and colour', () => {
    const keys = (query: string, kinds: string[] = [], colors: string[] = []) =>
      findGems(entries, query, new Set(kinds) as never, new Set(colors) as never).map((entry) => entry.key);

    expect(keys('  ')).toHaveLength(4);
    expect(keys('ICE')).toEqual(['Metadata/Items/Gems/SkillGemIceNova']);
    expect(keys('{0}')).toEqual(['Metadata/Items/Gems/SkillGemSummonSpectre']);
    expect(keys('supportgem')).toEqual(['SupportGemFire']);
    expect(keys('cold')).toEqual(['Metadata/Items/Gems/SkillGemIceNova']);
    expect(keys('', ['active'])).toEqual(['SkillGemBare', 'Metadata/Items/Gems/SkillGemIceNova']);
    expect(keys('', ['active'], ['g'])).toEqual(['SkillGemBare']);
  });

  it("takes a gem's levels from its scaling and its requirement curve together, in order", () => {
    expect(levelsOf(scalingJson()['Metadata/Items/Gems/SkillGemIceNova'], requirementsJson()['Metadata/Items/Gems/SkillGemIceNova'])).toEqual([1, 20, 21]);
    expect(levelsOf(scalingJson().SupportGemFire, requirementsJson().SupportGemFire)).toEqual([1, 2]);
    expect(levelsOf({
      name: 'x', label: 'x', levels: [{ ...scalingJson().SupportGemFire!.levels[0]!, level: 1 }], qualityStats: [], qualityRange: [], grantedSkills: [], displayOrder: [0],
    }, {
      name: 'x',
      levels: { 8: { requiredLevel: 1, str: 0, dex: 0, int: 0 } },
    })).toEqual([1, 8]);
    expect(levelsOf(undefined, requirementsJson()['Metadata/Items/Gems/SkillGemSummonSpectre'])).toEqual([1, 2]);
    expect(levelsOf(undefined, undefined)).toEqual([]);
  });

  it('shows the wanted level, else the highest below it, else the first', () => {
    expect(shownLevel([1, 20], 20)).toBe(20);
    expect(shownLevel([1, 20], 19)).toBe(1);
    expect(shownLevel([5, 6], 1)).toBe(5);
    expect(shownLevel([], 1)).toBeUndefined();
  });
});

describe('supportableGems', () => {
  it("lists the skill gems a support's rule takes, by their own skill or only a granted one", () => {
    const entries = gemEntries(gemsJson());
    const rule = gemsJson().SupportGemFire!.supportRule!;

    expect(supportableGems(entries, scalingJson(), rule).map(({ key, ownSkill, grantedSkills }) => ({ key, ownSkill, grantedSkills }))).toEqual([
      { key: 'Metadata/Items/Gems/SkillGemIceNova', ownSkill: false, grantedSkills: ['Frost Burst'] },
      { key: 'Metadata/Items/Gems/SkillGemSummonSpectre', ownSkill: true, grantedSkills: [] },
    ]);
  });

  it('names a nameless granted skill by its id, and needs no scaling', () => {
    const scaling = scalingJson();
    const burst = scaling['Metadata/Items/Gems/SkillGemIceNova']!.grantedSkills[0]!;

    scaling['Metadata/Items/Gems/SkillGemIceNova']!.grantedSkills[0] = { ...burst, name: null };

    expect(supportableGems(gemEntries(gemsJson()), scaling, gemsJson().SupportGemFire!.supportRule!)[0]?.grantedSkills).toEqual(['IceNovaFrostBurst']);
    expect(supportableGems(gemEntries(gemsJson()), {}, gemsJson().SupportGemFire!.supportRule!).map((entry) => entry.key)).toEqual(['Metadata/Items/Gems/SkillGemSummonSpectre']);
  });

  it('leaves out a support gem, even one that grants a skill the rule takes', () => {
    const scaling = scalingJson();

    scaling.SupportGemFire = { ...scaling.SupportGemFire!, grantedSkills: [scaling['Metadata/Items/Gems/SkillGemIceNova']!.grantedSkills[0]!] };

    expect(supportableGems(gemEntries(gemsJson()), scaling, gemsJson().SupportGemFire!.supportRule!).map((entry) => entry.key)).not.toContain('SupportGemFire');
  });
});

describe('gem url state', () => {
  it('reads the gem and a positive level, and nothing else', () => {
    expect(readGemPick('?gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20')).toEqual({ gem: 'Metadata/Items/Gems/SkillGemIceNova', level: 20 });
    expect(readGemPick('?gem=&level=0')).toEqual({ gem: null, level: 1 });
    expect(readGemPick('?level=x')).toEqual({ gem: null, level: 1 });
  });

  it('sets the pick, drops level 1 and both for no gem, and keeps other parameters', () => {
    expect(withGemPick('http://x/?sheet=gems', { gem: 'A', level: 20 })).toBe('http://x/?sheet=gems&gem=A&level=20');
    expect(withGemPick('http://x/?sheet=gems&level=3', { gem: 'A', level: 1 })).toBe('http://x/?sheet=gems&gem=A');
    expect(withGemPick('http://x/?sheet=gems&gem=A', { gem: null, level: 20 })).toBe('http://x/?sheet=gems');
  });
});

describe('gemCode', () => {
  it('names the gem, the level, the patch and its art, or says the data has none', () => {
    const code = gemCode('Metadata/Items/Gems/SkillGemIceNova', gemsJson()['Metadata/Items/Gems/SkillGemIceNova']!, 20, true, '1.0.0.2');

    expect(code).toContain("const patch = '1.0.0.2';");
    expect(code).toContain('await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });');
    expect(code).toContain('data.gems["Metadata/Items/Gems/SkillGemIceNova"]');
    expect(code).toContain('requirement?.levels[20]');
    expect(code).toContain('icons.icons[iconFile(gem.hoverImage!)]');
    expect(code).toContain('icons.icons[iconFile(gem.itemArt!)]');
    // A line break in a comment is written out, not broken: the line stays one line.
    expect(code).toContain('its lines joined by \\n\n');
    expect(code).toContain('iconFile(data.tooltipArt.title)');
    expect(gemCode('SupportGemFire', gemsJson().SupportGemFire!, 1, true, 'p')).toContain('iconFile(data.tooltipArt.titleLineage)');
    expect(code).toContain('gem.req.int');
    expect(code).toContain('gem.maxLevel (20)');

    const bare = gemCode('SkillGemBare', gemsJson().SkillGemBare!, 1, true, 'p');

    expect(bare).toContain('gem.icon; // null');
    expect(bare).toContain('gem.itemArt; // null');
    expect(bare).toContain('gem.req.str');
    // A skill gem is read for the supports it takes, a support for the skills it supports.
    expect(code).toContain("gem.skillTypes; // SkillTypes | null");
    expect(code).toContain('canSupport(other.supportRule, gem.skillTypes)');
    expect(gemCode('SupportGemFire', gemsJson().SupportGemFire!, 1, true, 'p')).toContain('canSupport(gem.supportRule!, other.skillTypes)');
    // The brackets with what they need: the import, and the sample character's socketed supports.
    expect(code).toContain("import { supportBrackets } from '@poe2-toolkit/gem-extractor/support-requirement';");
    expect(code).toContain('const socketedSupports = ["Metadata/Items/Gems/SupportGemPersistenceTwo","Metadata/Items/Gems/SupportGemEternalMark","Metadata/Items/Gems/SupportGemLightningExposure","Metadata/Items/Gems/SupportGemChargedMark"]');
    expect(code).toContain('supportBrackets(gem, socketedSupports, { isSocketed: false })');
    expect(gemCode('Metadata/Items/Gems/SupportGemChargedMark', gemsJson().SupportGemFire!, 1, true, 'p')).toContain('{ isSocketed: true }');
    expect(gemCode('Metadata/Items/Gems/SkillGemIceNova', gemsJson()['Metadata/Items/Gems/SkillGemIceNova']!, 1, true, 'p')).toContain('gem.origins; // GemOrigin[]: the ways a player gets it, ["uncut"]');
    expect(gemCode('Metadata/Items/Gems/SkillGemSummonSpectre', gemsJson()['Metadata/Items/Gems/SkillGemSummonSpectre']!, 1, true, 'p')).toContain('absent from data before gem-extractor 2.10');
    // No formula for a level the requirement curve does not have.
    expect(gemCode('SkillGemBare', gemsJson().SkillGemBare!, 1, false, 'p')).not.toContain('gemStatRequirement(at');
  });

  it('shows the whole bundle: both steps, the tables, the helper and the CLI', () => {
    const code = bundleCode('1.0.0.2');

    expect(code).toContain('buildGemIcons(source, gems)');
    expect(code).toContain('GGPK_COLUMNS; // the tables and columns it reads');
    expect(code).not.toContain('GGPK_TABLES');
    expect(code).toContain('poe2-export-tables --patch latest --tables-from @poe2-toolkit/gem-extractor');
    expect(code).toContain('stripBbcode');
    expect(code).toContain('data.tooltipArt');
    expect(code).toContain('gem_tooltip_art.json');
    expect(code).toContain('poe2-gem-extract');
  });
});

describe('gemNotes', () => {
  it('picks the notes that apply to a gem', () => {
    const gems = gemsJson();
    const scaling = scalingJson();

    expect(gemNotes(gems['Metadata/Items/Gems/SkillGemIceNova']!, scaling['Metadata/Items/Gems/SkillGemIceNova'])).toContain(STAT_SETS_NOTE);
    expect(gemNotes(gems['Metadata/Items/Gems/SkillGemIceNova']!, scaling['Metadata/Items/Gems/SkillGemIceNova'])).toContain(RANGE_NOTE);
    expect(gemNotes(gems.SupportGemFire!, scaling.SupportGemFire)).not.toContain(RANGE_NOTE);
    expect(gemNotes(gems.SupportGemFire!, scaling.SupportGemFire)).toContain(SUPPORT_NOTE);
    expect(gemNotes(gems.SupportGemFire!, scaling.SupportGemFire)).toContain(ORIGINS_NOTE);
    expect(gemNotes(gems.SupportGemFire!, scaling.SupportGemFire)).not.toContain(STAT_SETS_NOTE);
    expect(gemNotes(gems['Metadata/Items/Gems/SkillGemSummonSpectre']!, undefined)).toContain(TEMPLATE_NOTE);
    expect(gemNotes(gems.SkillGemBare!, undefined).slice(-3)).toEqual([SKILL_TYPES_NOTE, ICONS_NOTE, TOOLTIP_ART_NOTE]);
    expect(gemNotes(gems.SupportGemFire!, scaling.SupportGemFire)).toContain(SKILL_TYPES_NOTE);
    expect(gemNotes({ ...gems.SkillGemBare!, skillTypes: null }, undefined)).not.toContain(SKILL_TYPES_NOTE);
  });
});
