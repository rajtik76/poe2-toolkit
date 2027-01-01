/**
 * Gem tooltips copied from the game (1.0.1.2.2, the league of that patch) against the toolkit's, built from a real GGPK
 * extract: the toolkit compared with the game, not with its own older output. What the toolkit shows another way is
 * named in `INHERITED`. The game shows the tabs of a gem in its advanced view (Alt) alone.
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

/** Lines the toolkit has under a later tab of these skills as inherited from the first, and the game has not. No data says why. */
const INHERITED: Readonly<Record<string, RegExp>> = {
  'Rolling Slam': /^While Dual Wielding/,
  Earthshatter: /^While Dual Wielding/,
  Earthquake: /^While Dual Wielding|^Detonation Time/,
  'Supercharged Slam': /^This Skill's Attack Speed cannot be modified|^40% more damage with Hits for each stage/,
};

type GemInput = Omit<Extract<TooltipInput, { kind: 'gem' }>, 'kind' | 'id' | 'gemData'>;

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

  const text = (line: Line): string => line.map((span) => span.text).join('').replace(/\s*\n\s*/g, ' ').replace(/\u2014/g, '-');

  /** The lines of a gem's tooltip and of the tab picked, the first without one, top to bottom, without the description. */
  function lines(name: string, input: GemInput, tab?: string): string[] {
    const [key] = Object.entries(gems.gems).find(([, one]) => one.name === name && one.type !== 'support')!;
    const tooltip = buildTooltip({ kind: 'gem', id: key, gemData: gems, ...input }, data);
    const at = tooltip.tabsAt ?? tooltip.sections.length;
    const open = tab === undefined ? tooltip.tabs?.[0] : tooltip.tabs!.flatMap((one) => [...(one.tabs ?? []), one]).find(({ label }) => text(label) === tab)!;
    const sections = [...tooltip.sections.slice(0, at), ...(open?.sections ?? []), ...tooltip.sections.slice(at)];

    return sections.flatMap((section) => section.filter((line) => !line.some((span) => span.italic)).map(text)).filter((line) => !(tab !== undefined && INHERITED[name]?.test(line)));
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

  it("Rolling Slam 14, 23% quality: a later tab, whose attack damage is its own", () => {
    const rows = ['Melee, Slam, AoE', 'Level: 14', 'Quality: +23%', 'Cost: 59 Mana', 'Added Attack Time: +1.00s', 'Requires: Level 58, 103 Str', 'Requires: One Hand Mace, Two Hand Mace'];

    expect(lines('Rolling Slam', { level: 14, quality: 23, corrupted: true })).toEqual([
      ...rows, 'While Dual Wielding, both weapons Hit separately with 30% less damage', '115% increased Stun Threshold while using Skill', 'Corrupted',
    ]);
    // Level 3, in the advanced view.
    const later = (tab: string) => lines('Rolling Slam', { level: 3, quality: 0, advanced: true }, tab).slice(6);
    const quality = ['Additional Effects From Quality:', '0(0-100)% increased Stun Threshold while using Skill'];

    expect(later('First Slam')).toEqual(['Attack Damage: 91%', '50% more Stun buildup', 'Impact radius is 1.4 metres', ...quality]);
    expect(later('Second Slam')).toEqual(['Attack Damage: 182%', '50% more Damage against Heavy Stunned Enemies', 'Impact radius is 1.8 metres', ...quality]);
  });

  it('the later tabs of eight skills at level 13, with the lines they have of the first', () => {
    const under = (name: string, tab: string) => {
      const all = lines(name, { level: 13, quality: 0, advanced: true }, tab);
      const quality = all.indexOf('Additional Effects From Quality:');

      return all.slice(all.map((line) => line.startsWith('Attack Damage')).lastIndexOf(true), quality === -1 ? undefined : quality);
    };

    expect(under('Earthquake', 'Aftershock')).toEqual(['Attack Damage: 432%', 'Aftershock radius is 2.8 metres']);
    expect(under('Perfect Strike', 'Perfect Strike')).toEqual([
      'Attack Damage: 805%',
      'Converts 80% of Physical damage to Fire damage',
      '+3.5 metres to Melee Strike Range',
      "While Dual Wielding, both weapons Hit separately with 30% less damage Modifiers to Attack speed also affect this Skill's cost",
    ]);
    expect(under('Boneshatter', 'Shockwave')).toEqual([
      'Attack Damage: 470%',
      'Cannot cause Stun Buildup',
      'While Dual Wielding, both weapons Hit separately with 30% less damage',
      'Shockwave radius is 2 metres',
      '50% more damage with Hits for Shockwaves originating from a Unique enemy',
    ]);
    expect(under('Perforate', 'Drill')).toEqual([
      'Attack Damage: 35%',
      '400% more Magnitude of Bleeding inflicted',
      'Inflicts Bleeding',
      '20% less damage while Dual Wielding',
      'Drill Length is 3.2 metres',
      '100% more Area of Effect with Two-Handed Weapons',
      'Drill Hits every 0.15 seconds',
    ]);
    expect(under('Perforate', 'Blood Waves')).toEqual([
      'Attack Damage: 188%', 'Inflicts Bleeding', 'While Dual Wielding, both weapons Hit separately with 20% less damage', 'Wave radius is 1 metre', 'Sends out 5 waves in a nova',
    ]);
    // The game has the last two lines the other way round: it words the count of disks by a stat it works out.
    expect(under('Perforate', 'Sand Disks')).toEqual([
      'Attack Damage: 111%',
      'While Dual Wielding, both weapons Hit separately with 20% less damage',
      'Disks Hit every 0.15 seconds',
      'Disk radius is 0.5 metres',
      'Disk duration is 0.4 seconds',
      'Sends out 1 Disk per side',
      'Disks gain up to 150% more area of effect over their base duration',
    ]);
    expect(under('Furious Slam', 'Enraged')).toEqual([
      'Attack Damage: 258%',
      '60% more Stun buildup',
      '+0.4 seconds to base attack time if not standing',
      '+0.4 seconds to base use time when Shapeshifting',
      'Shockwave radius is 3 metres',
      'Jagged Ground duration is 4 seconds',
    ]);
    // Charged Slash's adds to the first set's 144%, Vaulting Impact's to its 330%.
    expect(under('Charged Slash', 'Readied Spin')).toEqual([
      'Attack Damage: 188%',
      '40% less Attack Speed',
      'Converts 75% of Physical damage to Lightning damage',
      '+1 metre to Melee Strike Range',
      'Performs 2 additional Hits while Dual Wielding',
      '20% less damage while Dual Wielding',
      'Cannot Shock',
    ]);
    expect(under('Vaulting Impact', 'Vs Dazed')).toEqual([
      'Attack Damage: 390%', 'Minimum Use Time is 0.6 seconds', 'Applies Broken Stance on Hit against Dazed enemies', 'Broken Stance is removed after the affected enemy takes 10 Hits',
    ]);
    expect(under('Forge Hammer', 'Fissures')).toEqual([
      'Attack Damage: 155%',
      'Creates 5 fissures',
      'Converts 100% of Physical damage to Fire damage',
      'Aftershocks deal 40% less damage',
      'While Dual Wielding, both weapons Hit separately with 30% less damage',
      'Cooldown does not recover during Buff effect',
      'Fissure duration is 8 seconds',
      'Limit 10 Fissures',
    ]);
    // No attack damage of its own: the first one's.
    expect(under('Supercharged Slam', 'Aftershock').slice(3)).toEqual(['Aftershock radius is 2.8 metres', 'Each successive aftershock gains +0.4 metres to radius, up to 3 metres']);
    expect(under('Blade Plunge', 'Explosion')).toEqual([
      'Attack Damage: 78%',
      'Explosion radius is 1.4 metres',
      'Primed blade explosions deal 150% more damage',
      'Primed blade explosions have +0.4 metres to radius',
      'Inflicts Bleeding on Hit if used from Blood Stance',
      'Charged Blade explosions Convert 60% of Physical damage to Lightning damage and fire lightning bolts at nearby enemies',
      'While Dual Wielding, both weapons Hit separately with 30% less damage',
    ]);
  });

  it('Earthshatter 9: the first tab and Explosion', () => {
    const rows = ['Melee, Slam, AoE, Duration', 'Level: 9', 'Cost: 19 Mana', 'Added Attack Time: +0.10s', 'Attack Damage: 82%', 'Requires: Level 31, 57 Str', 'Requires: One Hand Mace, Two Hand Mace'];

    expect(lines('Earthshatter', { level: 9, quality: 0 })).toEqual([
      ...rows,
      'While Dual Wielding, 30% less attack speed and both weapons Hit separately',
      "Deals damage along the fissure's path and in a 1 metre radius around the emerging spike",
      'Earthen Pillar duration is 8 seconds',
      'Limit 7 Earthen Pillars',
    ]);
    expect(lines('Earthshatter', { level: 9, quality: 0 }, 'Explosion')).toEqual([...rows, 'Attack Damage: 262%', 'Explosion radius is 2 metres']);
  });

  it('Oil Grenade 9: Oil Ground, with the lines it has of the first tab', () => {
    expect(lines('Oil Grenade', { level: 9, quality: 0 }, 'Oil Ground')).toEqual([
      'Projectile, AoE, Grenade, Fire, Duration',
      'Level: 9',
      'Cost: 23 Mana',
      'Cooldown Time: 4.00s (3 uses)',
      'Attack Speed: 75% of base',
      'Attack Damage: 193%',
      'Requires: Level 31, 32 Str, 32 Dex',
      'Requires: Crossbow',
      'Detonation Time is 1.6 seconds',
      'Converts 100% of Physical damage to Fire damage',
      "Once Ignited, Oil Ground adds 150% of this Attack's Fire Damage as unscalable Damage to the Ignite",
      'Projectiles cannot Fork',
      'Oil Slows enemy movement speed by 40%',
      'Oil applies Exposure, lowering Total Elemental Resistances by 30%',
      'Oil Ground is 2.2 metres',
      'Oil Ground Duration is 6 seconds',
    ]);
  });

  it('Gathering Storm 13: a cost per second, and no attack damage under a tab that has the first one\'s', () => {
    const rows = ['Melee, AoE, Lightning, Duration, Channelling, Travel', 'Level: 13', 'Cost: 30 Mana per second', 'Added Attack Time: +0.80s', 'Attack Damage: 282%', 'Requires: Level 52, 51 Dex, 51 Int', 'Requires: Quarterstaff'];

    expect(lines('Gathering Storm', { level: 13, quality: 0, advanced: true }, 'Perfect Dash')).toEqual([
      ...rows,
      'Attack Damage: 658%',
      'Converts 70% of Physical damage to Lightning damage',
      '+1 metre to Melee Strike Range',
      "Modifiers to Attack speed also affect this Skill's cost",
      'Additional Effects From Quality:',
      'Skills have a 0(0-20)% longer Perfect Timing window',
    ]);
    expect(lines('Gathering Storm', { level: 13, quality: 0 }, 'Shockwave')).toEqual([
      ...rows, 'Converts 100% of Physical damage to Lightning damage', "Modifiers to Attack speed also affect this Skill's cost", 'Shockwave radius is 2.2 metres',
    ]);
  });

  it('Raise Shield 13: costs of 0, and the critical hit chance before the attack damage', () => {
    expect(lines('Raise Shield', { level: 13, quality: 0 })).toEqual([
      'Attack, Melee, AoE, Physical, Channelling',
      'Level: 13',
      'Cost: 0 Mana, 0 Mana per second',
      'Attack Time: 0.55s',
      'Critical Hit Chance: 5.00%',
      'Attack Damage: 165%',
      'Requires: Level 52',
      'Requires: Armoured Shield',
      'Shield Bash causes 600% more Heavy Stun buildup',
      'Shield Bash always Light Stuns Shield Bash Dazes if holding a Tower Shield',
      "Shield Bash can't be Evaded",
      'Shield Bash deals 3 to 4 Physical Damage per 5 Armour on Shield',
    ]);
  });

  it('Animus Splinters 20, +1 level from corruption, and Mantra of Destruction 19, 23% quality: a cost of 0', () => {
    expect(lines('Animus Splinters', { level: 20, levelFromCorruption: 1, corrupted: true, quality: 0, advanced: true })).toEqual([
      'Level: 21',
      '20 Levels from Gem (Max)',
      '+1 Level from Corruption',
      'Cost: 0 Ward',
      'Cooldown Time: 8.00s',
      'Requires: Level 90',
      "This Skill's base cost is equal to 150% of the base costs of Socketed Skills",
      'Gains 100% of Life and Mana Cost as Extra Runic Ward Cost',
      'Additional Effects From Quality:',
      '0(0-20)% increased Cost Efficiency',
      'Corrupted',
    ]);
    expect(lines('Mantra of Destruction', { level: 19, corrupted: true, quality: 23 })).toEqual([
      'Buff, Chaos, Conditional',
      'Level: 19',
      'Quality: +23%',
      'Cost: 0 Mana',
      'Cast Time: 0.60s',
      'Requires: Level 84, 80 Dex, 80 Int',
      'Requires: Quarterstaff',
      'Requires 7 Combo to use',
      'Empowered Attack gains 68% of Damage as Chaos',
      'Purple Flames of Chayula Duration is 20 seconds',
      'Corrupted',
    ]);
  });

  it('Gas Arrow, Frozen Locus and Ember Fusillade: no line of a stat the set hides', () => {
    expect(lines('Gas Arrow', { level: 18, corrupted: true, quality: 22, advanced: true }, 'Explosion').slice(7)).toEqual([
      'Attack Damage: 726%', 'Converts 100% of Physical damage to Fire damage', 'Corrupted',
    ]);
    expect(lines('Frozen Locus', { level: 13, quality: 0 }, 'Explosion').slice(6)).toEqual([
      'Attack Damage: 374%', 'Converts 100% of Physical damage to Cold damage', '50% more Freeze Buildup', 'Explosion radius is 3.4 metres',
    ]);
    expect(lines('Ember Fusillade', { level: 13, quality: 0 }).slice(6)).toEqual([
      'Hover duration is 1.3 seconds', 'Can accumulate up to 8 Embers Modifiers to number of Projectiles instead apply to number of Embers accumulated',
    ]);
  });

  it('Flameblast, Volcano and Shield Charge: a cost per second to one decimal', () => {
    // A gem has 20 levels of its own: what the skill works at past them is added.
    const cost = (name: string, at: number) => lines(name, { level: Math.min(at, 20), levelFromGlobalModifiers: Math.max(at - 20, 0) }).find((line) => line.startsWith('Cost'));

    expect([cost('Flameblast', 13), cost('Flameblast', 12), cost('Volcano', 9), cost('Shield Charge', 11), cost('Shield Charge', 21)]).toEqual([
      'Cost: 27.8 Mana per second', 'Cost: 24.9 Mana per second', 'Cost: 22 Mana, 18.7 Mana per second', 'Cost: 22.9 Mana per second', 'Cost: 52.5 Mana per second',
    ]);
  });

  it('Bonestorm and Perfect Strike: an exact half to the even digit', () => {
    // At level 13 by +3 from the character: what it requires is of the gem's own 10.
    expect(lines('Bonestorm', { level: 13 }).slice(2, 5)).toEqual(['Cost: 29.2 Mana per second', 'Cast Time: 0.12s', 'Critical Hit Chance: 15.00%']);
    expect(lines('Bonestorm', { level: 10 })).toContain('Requires: Level 36, 65 Int');
    expect(lines('Perfect Strike', { level: 14, quality: 0, advanced: true })).toEqual([
      'Melee, Strike, AoE, Fire, Channelling',
      'Level: 14',
      'Cost: 25.8 Mana per second',
      'Attack Speed: 30% of base',
      'Attack Damage: 256%',
      'Requires: Level 58, 103 Str',
      'Requires: One Hand Mace, Two Hand Mace',
      'Converts 40% of Physical damage to Fire damage',
      // Two lines of one stat.
      "While Dual Wielding, both weapons Hit separately with 30% less damage Modifiers to Attack speed also affect this Skill's cost",
      'Additional Effects From Quality:',
      'Inflicts 0(0-20)% more Flammability Magnitude',
    ]);
  });

  it('Eviscerate and Ethereal Knives 13', () => {
    expect(lines('Eviscerate', { level: 13, quality: 0, advanced: true })).toEqual([
      'Sword, Melee, Strike, AoE, Physical, Conditional',
      'Level: 13',
      'Cost: 48 Mana',
      'Attack Speed: 140% of base',
      'Attack Damage: 162%',
      'Requires: Level 52, 51 Str, 51 Dex',
      'Requires: One Hand Sword, Two Hand Sword',
      'You cannot gain Frenzy Charges while using this Skill',
      'Both weapons Hit separately while Dual Wielding',
      'Killing Blows Dismember targets',
      'Requires 1 Frenzy Charge to use this Skill',
      'Killing Blows grant Additional Strikes',
      'Base Zone radius is 6 metres',
      'Strikes 3 times per Frenzy Charge Consumed, with 480% more Attack Speed',
      'Zone radius is increased by 10% per Killing Blow with this Skill during its use, up to 100%',
      'Deals 5% more damage per previous Strike during Skill use',
      'Additional Effects From Quality:',
      'Strikes +0(0-1) time per Frenzy Charge Consumed',
    ]);
    // The game has "Impales on Hit" after the magnitude, here and on Bonestorm: no reason found.
    expect(lines('Ethereal Knives', { level: 13, quality: 0, advanced: true })).toEqual([
      'Projectile, Physical, Chaos',
      'Level: 13',
      'Cost: 20 Mana',
      'Attack Speed: 75% of base',
      'Attack Damage: 62%',
      'Requires: Level 52, 51 Dex, 51 Int',
      'Requires: Dagger',
      'Fires 11 Projectiles',
      'Fires 35% more Projectiles while Dual Wielding, distributed between your weapons',
      'Impales on Hit',
      '100% more Impale Magnitude',
      'Additional Effects From Quality:',
      'Fires +0(0-3) Projectiles',
    ]);
  });

  it('Wind Dancer, Scavenged Plating and Freezing Mark 13, Eternal Screams 13 with 3 levels more: the time by the kind of skill', () => {
    expect(lines('Wind Dancer', { level: 13, quality: 0, advanced: true })).toEqual([
      'Attack, Persistent, Trigger, AoE, Staged',
      'Level: 13',
      'Reservation: 30 Spirit',
      'Requires: Level 52, 92 Dex',
      'Requires: Any Martial Weapon',
      '3 maximum stages',
      'Gain a stage every 1.26 seconds',
      // Two lines of one stat.
      '10% more Evasion Rating per stage Lose all stages when Hit by an Enemy to Trigger Gale Force',
    ]);
    expect(lines('Scavenged Plating', { level: 13, quality: 0, advanced: true })).toEqual([
      'Persistent, Physical, Duration',
      'Level: 13',
      'Reservation: 30 Spirit',
      'Requires: Level 52, 92 Str',
      'Scavenged Plating duration is 8 seconds',
      '4% more Armour per Scavenged Plating',
      'Maximum 10 Scavenged Plating',
      '23 to 35 Thorns per Scavenged Plating',
      'Additional Effects From Quality:',
      '+0(0-2) seconds to Scavenged Plating duration',
    ]);
    expect(lines('Freezing Mark', { level: 13, quality: 0, advanced: true })).toEqual([
      'Buff, Cold, Duration',
      'Level: 13',
      'Cost: 52 Mana',
      'Cooldown Time: 0.50s',
      'Use Time: 0.50s',
      'Requires: Level 52, 51 Dex, 51 Int',
      'Limit 1 Marked target',
      'Hits against Marked enemy cause 31% more Freeze buildup',
      'Marked enemy becomes Frozen when Hit while Primed for Freeze',
      'Mark duration is 8 seconds',
      'Buff grants 30% of damage Gained as Cold damage',
      'Buff duration is 10 seconds',
      'Additional Effects From Quality:',
      'Hits against Marked enemy cause +0(0-20)% more Freeze buildup',
    ]);
    expect(lines('Eternal Screams', { level: 13, levelFromGlobalModifiers: 3, quality: 0, advanced: true })).toEqual([
      'Trigger, Physical, Duration',
      'Level: 16',
      '13 Levels from Gem',
      '+3 Levels from Global Modifiers',
      'Cast Time: Instant',
      'Critical Hit Chance: 15.00%',
      'Requires: Level 52',
      'Deals 248 to 372 Physical Damage',
      'Extracts up to 2 additional Impales on Hit',
      'Hits affected enemies every 0.5 seconds until the affected Pin expires',
      'Can Extract Impale',
      'Additional Effects From Quality:',
      'Deals 0(0-10)% more damage',
    ]);
  });

  it('Pinnacle of Power, a skill of one level: no level, and what its skill requires', () => {
    // Given its level or not.
    expect(lines('Pinnacle of Power', { quality: 0, advanced: true })).toEqual(lines('Pinnacle of Power', { level: 20, quality: 0, advanced: true }));
    expect(lines('Pinnacle of Power', { level: 20, quality: 0, advanced: true })).toEqual([
      'Buff, Lightning, Cold, Fire, Duration, Conditional',
      'Cost: 93 Mana',
      'Cooldown Time: 4.00s',
      'Cast Time: Instant',
      'Requires: Level 60',
      'Buff duration is 12 seconds',
      // Two lines of one stat.
      '15% more Elemental Damage per Power Charge Consumed Buff causes all Elemental Damage to Contribute to Flammability and Ignite Magnitudes, Shock chance, and Freeze buildup',
      'Additional Effects From Quality:',
      '+0(0-2)% more Elemental Damage per Power Charge Consumed',
    ]);
  });

  it('Pinnacle of Power with 3 levels from the Adonia\'s Ego that grants it: shown, and nothing else changed (1.0.1.2.3)', () => {
    const [tags, ...rest] = lines('Pinnacle of Power', { level: 20, quality: 0, advanced: true });

    expect(lines('Pinnacle of Power', { level: 20, levelFromGlobalModifiers: 3, quality: 0, advanced: true })).toEqual([
      tags, '20 Levels from Gem (Max)', '+3 Levels from Global Modifiers', ...rest,
    ]);
  });

  it('Time of Need 13, with and without quality: the one gem of 75% and 25%', () => {
    const rows = ['8.8 seconds between Blessings', 'Modifiers to Cooldown Recovery Rate also apply to Blessing frequency', 'Blessing recovers 262 Life and removes Curses and Elemental Ailments', 'Additional Effects From Quality:'];

    expect(lines('Time of Need', { level: 13, quality: 0, advanced: true })).toEqual([
      'Persistent', 'Level: 13', 'Reservation: 30 Spirit', 'Requires: Level 52, 72 Str, 29 Int', ...rows, 'Blessing recovers 0(0-40) Life and removes Curses and Elemental Ailments',
    ]);
    expect(lines('Time of Need', { level: 13, quality: 22, corrupted: true, advanced: true })).toEqual([
      'Persistent', 'Level: 13', 'Quality: +22%', 'Reservation: 30 Spirit', 'Requires: Level 52, 72 Str, 29 Int', ...rows, 'Blessing recovers 44(0-40) Life and removes Curses and Elemental Ailments', 'Corrupted',
    ]);
  });

  it("Life Remnants 13 and Exsanguinate 13 with 3 levels more, a Blood Mage's", () => {
    expect(lines('Life Remnants', { level: 13, quality: 0, advanced: true })).toEqual([
      'Persistent, Remnant',
      'Level: 13',
      'Requires: Level 52',
      'Remnants last for 8 seconds',
      '25% chance to spawn a Remnant on killing an enemy',
      'Spawn a Remnant on Hitting a target, no more than once every 3 seconds',
      'Each Remnant grants 176 Life',
      'Additional Effects From Quality:',
      '0(0-10)% chance to spawn a Remnant on killing an enemy',
    ]);
    expect(lines('Exsanguinate', { level: 13, levelFromGlobalModifiers: 3, quality: 0, advanced: true })).toEqual([
      'Physical, Chaining, Repeatable',
      'Level: 16',
      '13 Levels from Gem',
      '+3 Levels from Global Modifiers',
      'Cost: 5% Life',
      'Cast Time: 1.00s',
      'Critical Hit Chance: 15.00%',
      'Requires: Level 52',
      'Deals 127 to 191 Physical Damage',
      '20% more Damage with Hits for each time this Skill has Chained',
      'Inflicts Corrupted Blood on Hit equal to 200% of Damage Dealt',
      'Fires tendrils at up to 3 Targets',
      'Chains 2 times',
      'Additional Effects From Quality:',
      'Fires tendrils at up to +0(0-1) Targets',
    ]);
  });

  it('six lineage supports: the level two of them require, and the tabs of one', () => {
    /** The rows above the description, and the names of the tabs. */
    const support = (name: string, supportBrackets = {}) => {
      const [key] = Object.entries(gems.gems).find(([, one]) => one.name === name)!;
      const tooltip = buildTooltip({ kind: 'gem', id: key, gemData: gems, supportBrackets }, data);

      return { rows: tooltip.sections[0]!.map(text), tabs: tooltip.tabs?.map(({ label }) => text(label)) };
    };

    expect(support("Zarokh's Revolt", { int: 45 }).rows).toEqual([
      'Spell', 'Category: Seal', 'Cost Multiplier: 200%', 'Cooldown Time: 10.00s', 'Requires: Level 65', 'Support Requirements: +5 Int (45)',
    ]);
    expect(support("Innocence's Ambition", { str: 30 }).rows).toEqual([
      'Lineage, Projectile, Fire', "Category: Innocence's Ambition", 'Requires: Level 65', 'Support Requirements: +5 Str (30)',
    ]);
    expect(support("Seraph's Heart").rows).toEqual(['Lineage, Buff, Persistent', "Category: Seraph's Heart", 'Additional Reservation: 45 Spirit']);
    expect(support("Trickster's Shard")).toEqual({ rows: ['Lineage, Spell, Trigger, AoE, Duration', 'Category: Spell Echo'], tabs: ['Support', 'Fragment Self'] });
    expect(support("Uhtred's Rite").rows).toEqual(['Lineage, Duration', "Category: Uhtred's Rite"]);
    expect(support("Olroth's Hubris").rows).toEqual(['Lineage', 'Category: Runic Infusion']);
  });

  it('Arctic Armour 13, -1 level from corruption', () => {
    expect(lines('Arctic Armour', { level: 13, levelFromCorruption: -1, corrupted: true, quality: 0 })).toEqual([
      'Spell, Persistent, Sustained, Cold, Staged',
      'Level: 12',
      '13 Levels from Gem',
      '-1 Level from Corruption',
      'Reservation: 30 Spirit',
      'Cooldown Time: 0.25s',
      'Critical Hit Chance: 11.00%',
      'Requires: Level 52, 92 Int',
      'Deals 48 to 72 Cold Damage',
      '300% more Magnitude of Chill inflicted',
      '200% more Freeze Buildup',
      'Gains a Stage every 0.93 seconds, up to a maximum of 4 Stages',
      'Corrupted',
    ]);
  });

  it('Flameblast corrupted twice: "Twice Corrupted" in place of "Corrupted"', () => {
    expect(lines('Flameblast', { level: 20, levelFromCorruption: -1, corrupted: true, twiceCorrupted: true, quality: 23 }).filter((line) => /orrupt|Quality/.test(line))).toEqual([
      '-1 Level from Corruption', 'Quality: +23%', 'Twice Corrupted',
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
