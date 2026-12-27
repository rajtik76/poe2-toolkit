/**
 * Gem tooltips copied from the game (1.0.1.2.2, the league of that patch) against the toolkit's, built from a real GGPK
 * extract: the toolkit compared with the game, not with its own older output. What the toolkit shows another way is
 * named in `OURS`.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildGems } from '@poe2-toolkit/gem-extractor';
import type { GemData } from '@poe2-toolkit/gem-extractor';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Line, TooltipData, TooltipInput } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import { extractTooltips } from '../src/index.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CONFIG = join(EXTRACT, 'config.json');

/** Rows the game has not: the gem's tier, which poe2db shows. */
const OURS = /^Tier: /;

type GemInput = Omit<Extract<TooltipInput, { kind: 'gem' }>, 'kind' | 'gem' | 'scaling' | 'requirement'>;

function available(): boolean {
  return ['SkillGems', 'KeywordPopups'].every((table) => existsSync(join(TABLES_DIR, `${table}.json`))) && existsSync(CONFIG);
}

describe.skipIf(!available())('gem tooltips as the game shows them', () => {
  let gems: GemData;
  let data: TooltipData;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(CONFIG, 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, cacheDir: join(EXTRACT, '.cache'), tablesDir: TABLES_DIR });

    gems = await buildGems(source);
    data = (await extractTooltips(source)).data;
  }, 60_000);

  const text = (line: Line): string => line.map((span) => span.text).join('').replace(/\n/g, ' ').replace(/\u2014/g, '-');

  /** The lines of a gem's tooltip and of the tab picked, the first without one, top to bottom, without the description. */
  function lines(name: string, input: GemInput, tab?: string): string[] {
    const [key, gem] = Object.entries(gems.gems).find(([, one]) => one.name === name && one.type !== 'support')!;
    const tooltip = buildTooltip({ kind: 'gem', gem, scaling: gems.scaling[key]!, requirement: gems.requirements[key]!, ...input }, data);
    const at = tooltip.tabsAt ?? tooltip.sections.length;
    const open = tab === undefined ? tooltip.tabs?.[0] : tooltip.tabs!.find(({ label }) => text(label) === tab)!;
    const sections = [...tooltip.sections.slice(0, at), ...(open?.sections ?? []), ...tooltip.sections.slice(at)];

    return sections.flatMap((section) => section.filter((line) => !line.some((span) => span.italic)).map(text)).filter((line) => !OURS.test(line));
  }

  it('Arc 18, -1 level from corruption, 20% quality: the bonus in its line, the requirement of level 18', () => {
    const arc = { level: 18, levelFromCorruption: -1, corrupted: true, quality: 20 };
    const head = [
      'Projectile, Lightning, Chaining, Repeatable',
      'Level: 17',
      '18 Levels from Gem',
      '-1 Level from Corruption',
      'Quality: +20%',
      'Cost: 60 Mana',
      'Cast Time: 1.10s',
      'Critical Hit Chance: 9.00%',
      'Requires: Level 78, 137 Int',
      'Deals 21 to 395 Lightning Damage',
      'Chains 6 additional times when Lightning Infused',
      '100% more damage when Lightning Infused',
    ];

    expect(lines('Arc', arc)).toEqual([...head, 'Chains 10 times', '50% increased Magnitude of Shock inflicted', 'Corrupted']);
    expect(lines('Arc', { ...arc, advanced: true })).toEqual([
      ...head, 'Chains 8 times', '50% increased Magnitude of Shock inflicted', 'Additional Effects From Quality:', 'Chains +2(0-2) times', 'Corrupted',
    ]);
  });

  it('Gas Arrow 18, 22% quality: the bonus under the tabs of the stat sets it is added to', () => {
    const arrow = { level: 18, corrupted: true, quality: 22 };

    expect(lines('Gas Arrow', arrow, 'Arrow')).toContain('Impact radius is 2.2 metres');
    expect(lines('Gas Arrow', { ...arrow, advanced: true }, 'Explosion')).not.toContain('Additional Effects From Quality:');
  });

  it('Shield Charge 20, +1 level from corruption, 23% quality, in the advanced view: Collision', () => {
    expect(lines('Shield Charge', { level: 20, levelFromCorruption: 1, quality: 23, advanced: true }, 'Collision').slice(-11)).toEqual([
      'Attack Damage: 270%',
      '92 to 137 Base Off Hand Physical Damage',
      'Knocks Back Enemies',
      '6 to 8 Added Physical Damage per 15 Armour on Shield',
      '50% more Stun buildup',
      'Deals up to an additional +100% more Damage, based on the distance travelled',
      'Run speed is affected by movement speed modifiers instead of Attack speed modifiers',
      "Modifiers to Attack speed also affect this Skill's cost",
      'Impact radius is 2.4 metres',
      'Additional Effects From Quality:',
      'Deals up to an additional +46(0-40)% more Damage, based on the distance travelled',
    ]);
  });

  it('Ice Nova 3 without quality, in the advanced view', () => {
    expect(lines('Ice Nova', { level: 3, quality: 0, advanced: true }).slice(0, 5)).toEqual([
      'AoE, Cold, Duration, Nova, Repeatable', 'Level: 3', 'Cost: 10 Mana', 'Cast Time: 1.00s', 'Critical Hit Chance: 12.00%',
    ]);
    expect(lines('Ice Nova', { level: 3, quality: 0, advanced: true }).slice(-2)).toEqual([
      'Additional Effects From Quality:', '0(0-20)% more Damage with Hits against Enemies that are Chilled',
    ]);
  });
});
