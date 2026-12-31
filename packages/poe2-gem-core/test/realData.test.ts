/** gem-core on the real data: gem-extractor's output of a local GGPK extract. Skipped without one. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildGems } from '@poe2-toolkit/gem-extractor';
import type { GemData } from '@poe2-toolkit/gem-extractor';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { characterSupportProblem, grantedSkillLevel, grantedSocketCount, newSkill, socketSupport, supportCapacity, supportProblem } from '../src/index';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
/** The gem build parses several hundred description files. */
const BUILD_TIMEOUT_MS = 60_000;

describe.skipIf(!existsSync(join(TABLES_DIR, 'GrantedSkillSocketNumbers.json')))('gem-core on the real data', () => {
  let data: GemData;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };

    data = await buildGems(await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') }));
  }, BUILD_TIMEOUT_MS);

  it('puts together Freezing Mark with the four supports of an in-game screenshot', () => {
    const mark = ['Metadata/Items/Gems/SupportGemPersistenceTwo', 'Metadata/Items/Gems/SupportGemEternalMark', 'Metadata/Items/Gems/SupportGemChargedMark', 'Metadata/Items/Gems/SupportGemLightningExposure'].reduce(
      (skill, support, index) => socketSupport(data, skill, index, support),
      newSkill(data, 'Metadata/Items/Gem/SkillGemFreezingMark', 11),
    );

    // Lightning Exposure supports the skill Charged Mark grants, not the mark itself.
    expect(supportProblem(data, newSkill(data, 'Metadata/Items/Gem/SkillGemFreezingMark'), 0, 'Metadata/Items/Gems/SupportGemLightningExposure')).toBe('unsupported');
    expect(mark.supports.slice(0, 4).map((support, index) => supportProblem(data, mark, index, support!))).toEqual([null, null, null, null]);
    expect(mark.supports).toHaveLength(5);
    expect(mark.supports[4]).toBeNull();
    expect(supportProblem(data, mark, 4, 'Metadata/Items/Gems/SupportGemChargedMark')).toBe('category');

    const { str, dex, int } = supportCapacity(data, { level: 90, attributes: { str: 100, dex: 100, int: 100 } }, [mark]);

    // None of the four is a lineage or a Kalguuran one.
    expect(str.used + dex.used + int.used).toBe(4);
    expect([str.limit, dex.limit, int.limit]).toEqual([20, 20, 20]);
  });

  it('counts the seven Kalguuran supports apart, two at level 17', () => {
    const kalguuran = Object.entries(data.gems).filter(([, gem]) => gem.supportRule && gem.origins.includes('remnant'));

    expect(kalguuran.map(([, gem]) => gem.name).sort()).toEqual([
      'Concussive Runes', 'Fist Of Kalguur', 'Healing Runes', 'Runeforged Blades', 'Runic Extraction', 'Runic Infusion', 'Scouring Flame',
    ]);
    expect(kalguuran.every(([, gem]) => gem.supportRequirement === null)).toBe(true);
    expect(supportCapacity(data, { level: 17, attributes: { str: 0, dex: 0, int: 0 } }, []).kalguuran).toEqual({ used: 0, limit: 2, over: false });
  });

  it("gives the Blood Mage's skills the level and the sockets of an in-game screenshot", () => {
    // A level 33 character: both level 9, two sockets each.
    for (const gem of ['Metadata/Items/Gems/SkillGemExsanguinate', 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants']) {
      expect(grantedSkillLevel(data, gem, 33)).toBe(9);
      expect([35, 36, 64, 90, 100].map((level) => grantedSkillLevel(data, gem, level))).toEqual([9, 10, 15, 20, 20]);
    }

    // Of a level 55 character: both level 13, three sockets each; a staff's skills of "(Max Level 18)" have four.
    expect(grantedSkillLevel(data, 'Metadata/Items/Gems/SkillGemExsanguinate', 55)).toBe(13);
    expect([13, 18].map((level) => grantedSocketCount(data, level))).toEqual([3, 4]);
    expect([1, 9, 10, 15, 20].map((level) => grantedSocketCount(data, level))).toEqual([2, 2, 3, 4, 5]);
  });

  it('puts skills in meta gems, and supports for them', () => {
    const holding = (meta: string, ...keys: string[]) => keys.reduce((skill, key, index) => socketSupport(data, skill, index, key), newSkill(data, meta));

    // Of an in-game screenshot, Contagion in Spell Totem.
    expect(holding('Metadata/Items/Gems/SkillGemSpellTotem', 'Metadata/Items/Gems/SkillGemContagion').supports[0]).toBe('Metadata/Items/Gems/SkillGemContagion');
    expect(holding('Metadata/Items/Gems/SkillGemBlasphemy', 'Metadata/Items/Gems/SkillGemTemporalChains').supports[0]).toBe('Metadata/Items/Gems/SkillGemTemporalChains');
    expect(supportProblem(data, newSkill(data, 'Metadata/Items/Gems/SkillGemBlasphemy'), 0, 'Metadata/Items/Gems/SkillGemSpark')).toBe('unsupported');

    const cast = holding('Metadata/Items/Gems/SkillGemCastOnCritical', 'Metadata/Items/Gem/SkillGemLivingBombPlayer');

    // For the bomb, not for the meta gem.
    expect(supportProblem(data, newSkill(data, 'Metadata/Items/Gems/SkillGemCastOnCritical'), 1, 'Metadata/Items/Gems/SupportGemInspirationTwo')).toBe('unsupported');
    expect(supportProblem(data, cast, 1, 'Metadata/Items/Gems/SupportGemInspirationTwo')).toBeNull();
    // A skill stays right whatever support comes beside it, and one of an ascendancy is no gem.
    expect(supportProblem(data, holding('Metadata/Items/Gems/SkillGemSpellTotem', 'Metadata/Items/Gems/SkillGemIceNova', 'Metadata/Items/Gems/SupportGemPersistenceThree'), 0, 'Metadata/Items/Gems/SkillGemIceNova')).toBeNull();
    expect(supportProblem(data, newSkill(data, 'Metadata/Items/Gems/SkillGemCastOnCritical'), 0, 'Metadata/Items/Gems/SkillGemExsanguinate')).toBe('unsupported');
    // "Meta Gems can never be socketed into other Meta Gems."
    const meta = Object.keys(data.gems).filter((key) => data.gems[key]!.type === 'meta');

    expect(meta.flatMap((outer) => meta.filter((inner) => supportProblem(data, newSkill(data, outer), 0, inner) !== 'unsupported'))).toEqual([]);
  });

  it('allows a lineage support in one skill of the character', () => {
    const skills = [newSkill(data, 'Metadata/Items/Gems/SkillGemIceNova'), newSkill(data, 'Metadata/Items/Gems/SkillGemSpark')];
    // The first that supports both.
    const key = Object.keys(data.gems).find((name) => data.gems[name]!.lineage && skills.every((skill) => supportProblem(data, skill, 0, name) === null))!;

    skills[0] = socketSupport(data, skills[0]!, 0, key);
    expect(characterSupportProblem(data, { level: 90 }, skills, 1, 0, key)).toBe('lineage');
    expect(characterSupportProblem(data, { level: 90, lineageLimit: 2 }, skills, 1, 0, key)).toBeNull();
  });
});
