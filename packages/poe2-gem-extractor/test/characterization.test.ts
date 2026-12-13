/** Characterization test: rebuild gem data from a real GGPK extract and assert it reproduces the deployed golden `gems.json` / `gem_requirements.json` / `gem_scaling.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildGems } from '../src/buildGems';
import type { Gem, GemData, GemLevelScaling, GemScaling } from '../src/buildGems';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_GEMS = join(GOLDEN, 'gems.json');
const GOLDEN_REQS = join(GOLDEN, 'gem_requirements.json');
const GOLDEN_SCALING = join(GOLDEN, 'gem_scaling.json');

/** The build parses every description file a skill scope names (several hundred, stat_descriptions.csd alone tens of MB), close to vitest's 10 s hook default. */
const BUILD_TIMEOUT_MS = 60_000;

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'SkillGems.json')) && existsSync(GOLDEN_GEMS) && existsSync(GOLDEN_REQS) && existsSync(GOLDEN_SCALING);
}

/** Map the app's icon paths back to the GGPK base paths. */
function toBaseIcon(icon: string | null): string | null {
  return icon ? icon.replace('/4k/', '/') : icon;
}

function normalizeGoldenIcons(gems: Record<string, Gem>): Record<string, Gem> {
  return Object.fromEntries(Object.entries(gems).map(([key, gem]) => [key, { ...gem, icon: toBaseIcon(gem.icon) }]));
}

/** A gem without the fields the deployed golden predates. */
function withoutNewFields(gems: Record<string, Gem>): Record<string, Omit<Gem, 'itemArt' | 'lineage' | 'maxLevel'>> {
  return Object.fromEntries(
    Object.entries(gems).map(([key, gem]) => {
      const rest: Partial<Gem> = { ...gem };

      delete rest.itemArt;
      delete rest.lineage;
      delete rest.maxLevel;

      return [key, rest as Omit<Gem, 'itemArt' | 'lineage' | 'maxLevel'>];
    }),
  );
}

describe.skipIf(!available())('gems 1:1 against the deployed golden', () => {
  let built: GemData;
  let goldenGems: Record<string, Gem>;
  let goldenReqs: GemData['requirements'];
  let goldenScaling: GemData['scaling'];

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildGems(source);
    goldenGems = JSON.parse(readFileSync(GOLDEN_GEMS, 'utf8')) as Record<string, Gem>;
    goldenReqs = JSON.parse(readFileSync(GOLDEN_REQS, 'utf8')) as GemData['requirements'];
    goldenScaling = JSON.parse(readFileSync(GOLDEN_SCALING, 'utf8')) as GemData['scaling'];
  }, BUILD_TIMEOUT_MS);

  it('reproduces every gem (icon paths normalized to GGPK base)', () => {
    // itemArt, lineage and maxLevel are newer than the deployed golden: checked on their own below.
    expect(withoutNewFields(built.gems)).toEqual(withoutNewFields(normalizeGoldenIcons(goldenGems)));
  });

  it('gives every gem its item art', () => {
    expect(Object.values(built.gems).filter((gem) => !gem.itemArt?.startsWith('Art/2DItems/'))).toEqual([]);
  });

  it('marks lineage gems, all of them supports', () => {
    const lineage = Object.values(built.gems).filter((gem) => gem.lineage);

    expect(lineage.length).toBeGreaterThan(50);
    expect(lineage.every((gem) => gem.kind === 'support')).toBe(true);
  });

  it('reproduces the per-level requirement curves exactly', () => {
    expect(built.requirements).toEqual(goldenReqs);
  });

  it('reproduces the tooltip scaling exactly', () => {
    // The level range, the quality range, costs by resource and the multipliers are newer than the deployed golden:
    // checked on their own below.
    const withoutRange = Object.fromEntries(
      Object.entries(built.scaling).map(([key, entry]) => {
        const rest: Partial<GemScaling> = { ...entry };

        delete rest.range;
        delete rest.qualityRange;
        rest.levels = entry.levels.map((level) => {
          const older: Partial<GemLevelScaling> = { ...level };

          delete older.costs;
          delete older.costMultiplier;
          delete older.reservationMultiplier;

          return older as GemLevelScaling;
        });

        return [key, rest];
      }),
    );

    expect(withoutRange).toEqual(goldenScaling);
  });

  it('gives skill gems their natural max level of 20, supports 1, as Path of Building does', () => {
    const gems = Object.values(built.gems);

    expect(gems.filter((gem) => gem.kind === 'support').every((gem) => gem.maxLevel === 1)).toBe(true);
    expect(built.gems.SkillGemArc?.maxLevel).toBe(20);
  });

  it('gives costs by resource and the quality bonus as a range, as Path of Building shows them', () => {
    const arc = built.scaling.SkillGemArc!;

    expect(arc.levels.find((level) => level.level === 20)?.costs).toEqual([{ resource: 'Mana', amount: 81, text: '81 Mana' }]);
    expect(arc.qualityRange).toEqual(['Chains +(0-2) times']);
    expect(built.scaling.SkillGemVolcano?.levels[0]?.costs.map((cost) => cost.resource)).toEqual(['Mana', 'ManaPerMinute']);
    expect(built.scaling.SupportGemAcceleration?.levels[0]?.costMultiplier).toBe(120);
  });

  it("renders a skill's stats over its level range as Path of Building does", () => {
    const range = built.scaling.SkillGemArc?.range;

    expect(range).toMatchObject({ from: 1, to: 20 });
    expect(range?.stats[0]).toMatch(/^Deals \(\d+-\d+\) to \(\d+-\d+\) Lightning Damage$/);
  });
});
