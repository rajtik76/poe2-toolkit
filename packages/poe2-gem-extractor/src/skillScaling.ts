/**
 * One granted skill's tooltip numbers per gem level, its stat lines, their level range and its quality bonus: the part of
 * a gem the main skill and every further skill it grants share. Follows Path of Building's export (`Export/Scripts/skills.lua`)
 * and tooltip (`Classes/GemTooltip.lua`) so the numbers match the game.
 */

import { bonusLines, bonusRange, RANGE_QUALITY } from '@poe2-toolkit/gem-core';
import type { QualityBonus, QualityStat } from '@poe2-toolkit/gem-core';
import { blockStats, gameDecimals, pickStatDescriptions, renderRange } from '@poe2-toolkit/ggpk';

import type { Descriptions, GemStatLine } from './descriptions.js';
import type {
  ActiveSkillRow, CostTypeRow, GrantedEffectLabelRow, GrantedEffectPerLevelRow, GrantedEffectQualityStatRow,
  GrantedEffectRow, GrantedEffectStatSetPerLevelRow, GrantedEffectStatSetRow, StatRow,
} from './rows.js';
import { markedLines, markupOf, plainText } from './text.js';

/** One resource a skill costs at a level, as `GrantedEffects.CostTypes` and `CostAmounts` hold it pairwise. */
export interface GemCost {
  /** `CostTypes.Id`: `Mana`, `Life`, `ES`, `Rage`, `Ward`, a `...Percent`, or a `...PerMinute` paid every second. */
  resource: string;
  /** The amount divided by `CostTypes.Divisor` (60 for a per-minute cost, giving it per second), to 2 decimals as Path of Building rounds it. */
  amount: number;
  /** `CostTypes.FormatText` with the amount filled in as the game rounds it, to one decimal: "7 Mana", "27.8 Mana per second". */
  text: string;
}

export interface GemStatSet {
  label: string;
  stats: GemStatLine[];
  /** The set's own attack damage, as `GemLevelScaling.attackDamage`: Forge Hammer's "Fissures" deal 132% of base at level 9. */
  attackDamage: number | null;
}

export interface GemLevelScaling {
  level: number;
  /** The first amount of `CostAmounts`, as the table holds it. `costs` says what each amount is paid in. */
  cost: number | null;
  /** Every resource the skill costs at this level, in the game's order, 0 too ("0 Mana"), as the game shows it. Empty for a skill with no cost type. */
  costs: GemCost[];
  /** Spells read `GrantedEffects.CastTime`; attack skills read the per-level `AttackTime` when nonzero. */
  castTime: number | null;
  cooldown: number | null;
  /** The uses of its cooldown the skill stores, "Cooldown Time: 4 sec (2 uses)": the game shows it above 1. Null where the level has none. */
  storedUses: number | null;
  /** A flat Spirit reservation (`GrantedEffectsPerLevel.Reservation`), Path of Building's "Reservation: X Spirit". */
  reservation: number | null;
  /** `CostMultiplier` in percent where it is not 100: a support's "Cost Multiplier: 120%". */
  costMultiplier: number | null;
  /** `ReservationMultiplier` in percent where it is not 100: a support's "Reservation Multiplier: 120%". */
  reservationMultiplier: number | null;
  /** An attack's speed against its weapon in percent, `100 + AttackSpeedMultiplier`: "Attack Speed: 80% of base". Null where the level has none. */
  attackSpeed: number | null;
  /** `AttackTime` in seconds, an attack's fixed time: "Attack Time: 1.00 sec". Null where the level has none. */
  attackTime: number | null;
  /** Seconds an attack takes beyond its weapon's attack time: "Added Attack Time: +1.00s". Null where the level has none. */
  addedAttackTime: number | null;
  /** An attack's damage against its weapon in percent, `100 + BaseMultiplier / 100` of the first set: "Attack Damage: 150% of base". Null where the level has none. */
  attackDamage: number | null;
  spellCritChance: number;
  attackCritChance: number;
  stats: GemStatLine[];
  /** `GrantedEffects.AdditionalStatSets` (e.g. Ice Nova's "Cold-Infused"); each inherits the first set's stats. */
  additionalStatSets?: GemStatSet[];
  /**
   * The quality bonus at this level, resolved at quality 20 (`min` 0, `max` the bonus). A line the game words together
   * with a stat of the skill shows that stat's value at this level: Arctic Armour's "Gains a Stage every 0.73 seconds,
   * up to a maximum of 1 Stages" at level 20.
   */
  qualityStats: GemStatLine[];
  /** The same bonus from 0 to 20 quality, each as `(0-x)`: "Chains +(0-2) times". */
  qualityRange: string[];
  /** `qualityRange` with the game's keyword links, only when a line carries one. */
  qualityRangeMarkup?: string[];
}

/** A tooltip number over a span of gem levels: its value at the first level and at the last, null where that level has none. */
export interface GemRangeNumber {
  from: number | null;
  to: number | null;
}

/** One resource a skill costs over a span of gem levels. */
export interface GemRangeCost extends GemRangeNumber {
  /** `CostTypes.Id`, as `GemCost.resource`. */
  resource: string;
  /** The game's text with the amount filled in, `(from-to)` where the two differ: "(8-81) Mana". */
  text: string;
}

/** A further stat set over a span of gem levels. */
export interface GemRangeStatSet {
  label: string;
  stats: string[];
  /** `stats` with the game's keyword links, only when a line carries one. */
  statsMarkup?: string[];
  /** The set's own attack damage at both ends, as `GemStatSet.attackDamage`. */
  attackDamage: GemRangeNumber;
}

/**
 * Stat lines over a span of gem levels, each number that changes shown as `(low-high)`, and the tooltip's numbers at
 * both ends, as Path of Building shows a level range (`Classes/GemTooltip.lua`, `valueOrRange`).
 */
export interface GemStatRange {
  /** The first gem level of the span. */
  from: number;
  /** The last: the gem's `maxLevel`, or the highest level below it the data has. */
  to: number;
  /** The first stat set's lines. */
  stats: string[];
  /** `stats` with the game's keyword links, only when a line carries one. */
  statsMarkup?: string[];
  /** The further stat sets, each under its label, as in `GemLevelScaling.additionalStatSets`. */
  additionalStatSets?: GemRangeStatSet[];
  /** What the skill costs, resource by resource, in the game's order. */
  costs: GemRangeCost[];
  cooldown: GemRangeNumber;
  storedUses: GemRangeNumber;
  reservation: GemRangeNumber;
  attackSpeed: GemRangeNumber;
  attackTime: GemRangeNumber;
  addedAttackTime: GemRangeNumber;
  attackDamage: GemRangeNumber;
  spellCritChance: GemRangeNumber;
  attackCritChance: GemRangeNumber;
}

/** What a skill's tooltip shows over the gem's levels. */
export interface SkillScaling {
  /**
   * The label of the skill's first stat set, as `additionalStatSets[].label`: `GrantedEffectLabels.Text`, else the
   * skill's name, else the gem's, "Support" for a support. The game names a skill's tab by it ("Throw", Freezing Trap's own skill) and, beside
   * further sets, the first set's tab. Its keyword links are in `labelMarkup`.
   */
  label: string;
  /** `label` with the game's keyword links, only when it carries one: "Malignant Growth ([Matching|S])". */
  labelMarkup?: string;
  levels: GemLevelScaling[];
  /**
   * The stat lines from the first level to the gem's `maxLevel` as one range, rendered as Path of Building renders a
   * granted skill's: each end through the stat descriptions, merged. Absent when the skill has a single level.
   */
  range?: GemStatRange;
  /**
   * The same range from the gem's tier to its `maxLevel`, as poe2db shows it: a gem comes from an uncut gem at the level of
   * its tier (`SkillGems.CraftingLevel`), never below. Absent for a gem with no tier, or one whose tier is its first level.
   */
  tierRange?: GemStatRange;
  /** The quality bonus at 20 quality as at the gem's natural max level (`range.to`, the first level if it has one): `levels[].qualityStats` of that level. */
  qualityStats: GemStatLine[];
  /** The same from 0 to 20 quality: `levels[].qualityRange` of that level. */
  qualityRange: string[];
  /** `qualityRange` with the game's keyword links, only when a line carries one. */
  qualityRangeMarkup?: string[];
  /**
   * The bonus as data, once for all levels and qualities: `qualityLines` (`@poe2-toolkit/gem-core`) words it at
   * the quality of the gem a player has. Absent for a skill with none.
   */
  qualityBonuses?: QualityBonus[];
}

/** The tables a skill's scaling reads. */
export interface SkillTables {
  GrantedEffects: GrantedEffectRow[];
  GrantedEffectsPerLevel: GrantedEffectPerLevelRow[];
  ActiveSkills: ActiveSkillRow[];
  GrantedEffectStatSets: GrantedEffectStatSetRow[];
  GrantedEffectStatSetsPerLevel: GrantedEffectStatSetPerLevelRow[];
  GrantedEffectQualityStats: GrantedEffectQualityStatRow[];
  GrantedEffectLabels: GrantedEffectLabelRow[];
  Stats: StatRow[];
  CostTypes: CostTypeRow[];
}

export interface ScaleOptions {
  /** A meta gem's support renders through `meta_gem_stat_descriptions.csd`. */
  isMeta: boolean;
  /** The gem's natural max level: the end of the level range. */
  maxLevel: number;
  /** A stat set's label when it has none and the skill has no name: the gem's name, "Support" for a support. */
  fallbackLabel: string;
  /** The gem's tier, the level it comes at from an uncut gem (`Gem.tier`); null or absent for a gem with none. */
  tier?: number | null;
}

/** Groups rows by a key, dropping rows without one. */
function groupBy<T>(rows: readonly T[], key: (row: T) => number | null | undefined): Map<number, T[]> {
  const groups = new Map<number, T[]>();

  for (const row of rows) {
    const value = key(row);

    if (value == null) {
      continue;
    }

    const list = groups.get(value) ?? [];
    list.push(row);
    groups.set(value, list);
  }

  return groups;
}

/** Hundredths of a percent over 100% (`BaseMultiplier`) as a percent of base; null at 0, where the game shows none. */
function percentOfBase(baseMultiplier: number | undefined): number | null {
  return baseMultiplier ? 100 + baseMultiplier / 100 : null;
}

export function createSkillScaler(tables: SkillTables, descriptions: Descriptions) {
  const { GrantedEffects, ActiveSkills, GrantedEffectStatSets, GrantedEffectLabels, Stats, CostTypes } = tables;
  const statId = (index: number): string => Stats[index]?.Id ?? '';
  const multiplier = (value: number | undefined): number | null => (value === undefined || value === 100 ? null : value);

  /** An amount divided by its cost type's divisor, to 2 decimals as Path of Building rounds it. The game shows a 0 too: Raise Shield's "0 Mana, 0 Mana per second". */
  const amountOf = (type: CostTypeRow, raw: number | undefined): number | null =>
    raw === undefined ? null : Math.round((raw / (type.Divisor || 1)) * 100) / 100;
  /** The amount as the game writes it, to one decimal: 24.85 is "24.9", 29.25 is "29.2" and 30.05 is "30". */
  const amountText = (type: CostTypeRow, raw: number): string => String(Number(gameDecimals(raw / (type.Divisor || 1), 1)));
  const costText = (type: CostTypeRow, amount: string): string => (type.FormatText ?? '{0}').replace('{0}', amount).trim();

  /** A level's costs, each amount against its cost type (the two lists run in parallel), as Path of Building pairs them. */
  const costsOf = (types: readonly number[], amounts: readonly number[]): GemCost[] =>
    types.flatMap((typeIndex, i) => {
      const type = CostTypes[typeIndex];
      const amount = type?.Id ? amountOf(type, amounts[i]) : null;

      return amount === null ? [] : [{ resource: type!.Id!, amount, text: costText(type!, amountText(type!, amounts[i]!)) }];
    });

  /** The same over a level range: each cost type's amount at both ends, paired by its place in the list. */
  const rangeCostsOf = (types: readonly number[], first: readonly number[], last: readonly number[]): GemRangeCost[] =>
    types.flatMap((typeIndex, i) => {
      const type = CostTypes[typeIndex];

      if (!type?.Id) {
        return [];
      }

      const from = amountOf(type, first[i]);
      const to = amountOf(type, last[i]);

      if (from === null && to === null) {
        return [];
      }

      const [low, high] = [first[i], last[i]].map((raw) => (raw === undefined ? undefined : amountText(type, raw)));
      const amount = low !== undefined && high !== undefined && low !== high ? `(${low}-${high})` : (low ?? high)!;

      return [{ resource: type.Id, from, to, text: costText(type, amount) }];
    });

  const perLevelByGrantedEffect = groupBy(tables.GrantedEffectsPerLevel, (row) => row.GrantedEffect);
  const statSetPerLevelByStatSet = groupBy(tables.GrantedEffectStatSetsPerLevel, (row) => row.StatSet);
  // GrantedEffect index -> its quality bonus row (a skill has at most one).
  const qualityByGrantedEffect = new Map(
    tables.GrantedEffectQualityStats.filter((row) => row.GrantedEffect != null).map((row) => [row.GrantedEffect!, row] as const),
  );

  /** The skill's scaling, or undefined when its `GrantedEffects` row has no stat set (or one that does not resolve) or no level. */
  return async function scaleSkill(grantedIndex: number, options: ScaleOptions): Promise<SkillScaling | undefined> {
    const granted = GrantedEffects[grantedIndex];
    const setIndices = granted?.StatSet != null ? [granted.StatSet, ...(granted.AdditionalStatSets ?? [])] : [];
    const sets = setIndices.map((index) => GrantedEffectStatSets[index]);

    if (!granted || sets.length === 0 || sets.some((set) => set === undefined)) {
      return undefined;
    }

    const statSets = sets as GrantedEffectStatSetRow[];
    const active = granted.ActiveSkill != null ? ActiveSkills[granted.ActiveSkill] : undefined;
    const perLevel = perLevelByGrantedEffect.get(grantedIndex) ?? [];
    const scopes = await Promise.all(statSets.map((_, k) => descriptions.statSetScope(granted, active, k, options.isMeta)));
    // Per set: GemLevel -> that level's scaling row.
    const levelRows = setIndices.map((index) => new Map(
      (statSetPerLevelByStatSet.get(index) ?? [])
        .filter((row) => row.GemLevel != null)
        .map((row) => [row.GemLevel!, row] as const),
    ));
    /** Set `k`'s row at a gem level. A later set may have one row for several levels: Vaulting Impact's "Vs Dazed" one for them all. */
    const setRow = (k: number, level: number): GrantedEffectStatSetPerLevelRow | undefined => {
      const rows = levelRows[k]!;

      return k === 0 ? rows.get(level) : rows.get(Math.max(...[...rows.keys()].filter((from) => from <= level)));
    };
    /** Set `k`'s attack damage in hundredths of a percent over 100%: a later set's its own, or added to the first's (`UseSetAttackMulti`). */
    const damageOf = (k: number, level: number): number =>
      (setRow(k, level)?.BaseMultiplier ?? 0) + (k > 0 && !statSets[k]!.UseSetAttackMulti ? damageOf(0, level) : 0);
    const label = (set: GrantedEffectStatSetRow): string =>
      (set.Label != null ? GrantedEffectLabels[set.Label]?.Text : undefined) || active?.DisplayedName || options.fallbackLabel;
    // Sets labelled "Hidden" are left out of the tooltip (as in PoB), and so is a later one with no label (Earthrend's), as in
    // the game; both still count for scope numbering.
    const shown = statSets
      .map((set, k) => k)
      .filter((k) => {
        const named = GrantedEffectLabels[statSets[k]!.Label ?? -1];

        return named?.Id !== 'Hidden' && (k === 0 || Boolean(named?.Text));
      });

    /** Set `k`'s stats at a gem level, summed as PoB's `buildSkillInstanceStats`: per-level values, then flags at 1 (if unset), then constants. A later set inherits the first set's stats minus the ones it ignores. */
    const statsAt = (k: number, level: number): Map<string, number> => {
      const stats = new Map<string, number>();
      const ignored = new Set(k > 0 ? (statSets[k]!.IgnoredStats ?? []).map(statId) : []);
      const parts = k > 0 ? [0, k] : [0];
      // The first set's stats are inherited, and only those can be ignored.
      const keep = (part: number, id: string): boolean => Boolean(id) && (part > 0 || !ignored.has(id));
      const add = (id: string, value: number): void => {
        stats.set(id, (stats.get(id) ?? 0) + value);
      };

      parts.forEach((setK, part) => {
        const row = setRow(setK, level);

        (row?.FloatStats ?? []).forEach((index, i) => {
          const id = statId(index);

          if (keep(part, id)) {
            add(id, row!.BaseResolvedValues?.[i] ?? 0);
          }
        });
        (row?.AdditionalStats ?? []).forEach((index, i) => {
          const id = statId(index);

          if (keep(part, id)) {
            add(id, row!.AdditionalStatsValues?.[i] ?? 0);
          }
        });
      });

      const flag = (id: string): void => {
        if (id && !stats.has(id)) {
          stats.set(id, 1);
        }
      };

      (setRow(k, level)?.AdditionalFlags ?? []).map(statId).forEach(flag);
      parts.forEach((setK, part) => {
        (statSets[setK]!.ImplicitStats ?? []).map(statId).filter((id) => keep(part, id)).forEach(flag);
      });
      parts.forEach((setK, part) => {
        const set = statSets[setK]!;

        (set.ConstantStats ?? []).forEach((index, i) => {
          const id = statId(index);

          if (keep(part, id)) {
            add(id, set.ConstantStatsValues?.[i] ?? 0);
          }
        });
      });

      return stats;
    };

    // PoB gives supports no quality bonus. Each bonus renders through the scope of the first set it applies
    // to, then of the skill's other shown sets: some stats only another set's file describes (Blade Vortex's hits per blade,
    // in its Blades set). PoB adds the bonus to every set's stats (CalcTools' buildSkillInstanceStats), so its 20-quality
    // tooltip shows that line in the Blades set, while its 0-20 range (GemTooltip's addQualityRangeInfo) drops it.
    const quality = !granted.IsSupport ? qualityByGrantedEffect.get(grantedIndex) : undefined;
    const appliedTo = quality?.ApplyToStatSets?.length ? quality.ApplyToStatSets : [0];
    // A hidden set's file is never a fallback: its wording is not on the tooltip.
    const candidateSets = [...appliedTo, ...shown];
    const bonusStats = (quality?.Stats ?? []).map((index, i) => ({ id: statId(index), permille: quality?.StatsValuesPermille?.[i] ?? 0 }));
    const worded = (id: string, k: number): boolean => descriptions.describingScope(id, [scopes[k]]) !== undefined;

    /** Bonuses by the set each is worded in, one entry per line: those one block describes together ("Adds {0} to {1}") are one. */
    const linesOfBonuses = (bonuses: { id: string; k: number; permille: number }[]): { k: number; stats: QualityStat[] }[] => {
      const blocks: { k: number; bonus: Map<string, number> }[] = [];

      for (const { id, k, permille } of bonuses) {
        const block = blockStats(scopes[k]!, id);
        const shared = blocks.find((group) => group.k === k && block.some((stat) => group.bonus.has(stat.replace(/^base_/, '')) || group.bonus.has(stat)));

        if (shared) {
          shared.bonus.set(id, permille);
        } else {
          blocks.push({ k, bonus: new Map([[id, permille]]) });
        }
      }

      // Each line's stats as the file names them, maybe base_-prefixed: the bonuses, and the skill's stats read with them.
      return blocks.map(({ k, bonus }) => {
        const [first] = bonus.keys();
        const ids = [first!, ...blockStats(scopes[k]!, first!).filter((stat) => stat !== first && stat !== `base_${first}`)];

        return { k, stats: ids.map((id): QualityStat => ({ id, permille: bonus.get(id) ?? bonus.get(id.replace(/^base_/, '')) ?? 0 })) };
      });
    };

    const bonusLineStats = linesOfBonuses(bonusStats.flatMap(({ id, permille }) => {
      const k = candidateSets.find((set) => worded(id, set));

      return k === undefined ? [] : [{ id, k, permille }];
    }));
    // The game adds the bonus to every set the row names, to all of them where it names none, and shows it in each one's tab.
    const everySet = shown.filter((k) => !quality?.ApplyToStatSets?.length || quality.ApplyToStatSets.includes(k));
    const bonusesOfSets = linesOfBonuses(everySet.flatMap((k) => bonusStats.flatMap(({ id, permille }) => (worded(id, k) ? [{ id, k, permille }] : []))));

    /** The skill's own values of a line's stats at a level. */
    const ownValues = (k: number, stats: readonly QualityStat[], level: number): number[] => {
      const values = statsAt(k, level);

      return stats.map(({ id }) => values.get(id) ?? values.get(id.replace(/^base_/, '')) ?? 0);
    };

    /**
     * The quality lines at a level. The line is the one the game picks for the bonus alone, the block's other stats at
     * 0: GGG words many bonuses that way on purpose ("+0.4 metres to explosion radius", where the skill's own line reads
     * "Explosion radius is ..."). Where that line still shows another stat of the skill (Arctic Armour's seconds between
     * stages), it shows the stat's value at this level, not the 0 Path of Building prints.
     */
    const qualityAt = (level: number): Pick<GemLevelScaling, 'qualityStats' | 'qualityRange' | 'qualityRangeMarkup'> => {
      const qualityStats: GemStatLine[] = [];
      const qualityRange: string[] = [];

      for (const { k, stats } of bonusLineStats) {
        const scope = scopes[k]!;
        const own = ownValues(k, stats, level);
        const max = Math.trunc((stats.filter(({ permille }) => permille !== 0).at(-1)?.permille ?? 0) * RANGE_QUALITY / 1000);

        qualityStats.push(...bonusLines(scope, stats, own, RANGE_QUALITY).map((written) => {
          const markup = markupOf(written);

          return { text: plainText(written), ...(markup !== undefined && { markup }), min: 0, max };
        }));
        qualityRange.push(...bonusRange(scope, stats, own));
      }

      return { qualityStats, ...markedLines('qualityRange', qualityRange) };
    };

    /** The same as data, once for the skill: `qualityLines` words it at any quality. */
    const qualityBonuses = bonusesOfSets.map(({ k, stats }): QualityBonus => {
      const own: NonNullable<QualityBonus['own']> = [];

      for (const level of [...levelRows[0]!.keys()].sort((a, b) => a - b)) {
        const values = ownValues(k, stats, level);
        const last = own.at(-1)?.values ?? stats.map(() => 0);

        if (values.some((value, i) => value !== last[i])) {
          own.push({ level, values });
        }
      }

      return {
        set: shown.indexOf(k),
        stats,
        ...(own.length > 0 && { own }),
        descriptions: pickStatDescriptions(scopes[k]!, stats.map(({ id }) => id)),
      };
    });

    const levels: GemLevelScaling[] = [];

    for (const level of [...levelRows[0]!.keys()].sort((a, b) => a - b)) {
      const row = levelRows[0]!.get(level)!;
      const costRow = perLevel.find((r) => r.Level === level);
      const attackTimeMs = costRow?.AttackTime ?? 0;
      const castTimeMs = attackTimeMs > 0 ? attackTimeMs : (granted.CastTime ?? 0);
      const cooldownMs = costRow?.Cooldown ?? 0;
      const reservation = costRow?.Reservation ?? 0;
      const rendered = shown.map((k): GemStatSet => ({
        label: label(statSets[k]!),
        stats: scopes[k] ? descriptions.renderStats(scopes[k]!, statsAt(k, level)) : [],
        attackDamage: percentOfBase(damageOf(k, level)),
      }));
      const additionalStatSets = rendered.slice(1);

      levels.push({
        level,
        cost: costRow?.CostAmounts?.[0] ?? null,
        costs: costsOf(granted.CostTypes ?? [], costRow?.CostAmounts ?? []),
        castTime: castTimeMs > 0 ? castTimeMs / 1000 : null,
        cooldown: cooldownMs > 0 ? cooldownMs / 1000 : null,
        storedUses: costRow?.StoredUses || null,
        reservation: reservation > 0 ? reservation : null,
        costMultiplier: multiplier(costRow?.CostMultiplier),
        reservationMultiplier: multiplier(costRow?.ReservationMultiplier),
        attackSpeed: costRow?.AttackSpeedMultiplier ? 100 + costRow.AttackSpeedMultiplier : null,
        attackTime: attackTimeMs > 0 ? attackTimeMs / 1000 : null,
        addedAttackTime: costRow?.AdditionalAttackTime ? costRow.AdditionalAttackTime / 1000 : null,
        attackDamage: percentOfBase(row.BaseMultiplier),
        spellCritChance: (row.SpellCritChance ?? 0) / 100,
        attackCritChance: (row.AttackCritChance ?? 0) / 100,
        stats: rendered[0]?.stats ?? [],
        ...(additionalStatSets.length ? { additionalStatSets } : {}),
        ...qualityAt(level),
      });
    }

    if (levels.length === 0) {
      return undefined;
    }

    // Path of Building's level range: each set's stats at the first level and at the natural max, rendered as one range.
    // A line the game shows at one level only stays as that level shows it.
    const to = levels.map((entry) => entry.level).filter((level) => level <= options.maxLevel).at(-1);
    const rangeOver = (from: number, to: number): GemStatRange => {
      const rangeLines = (k: number): string[] => {
        const low = statsAt(k, from);
        const high = statsAt(k, to);
        const ids = [...new Set([...low.keys(), ...high.keys()])];

        return scopes[k]
          ? renderRange(scopes[k]!, ids, ids.map((id) => low.get(id) ?? 0), ids.map((id) => high.get(id) ?? 0), {
            descriptionOrder: true,
            // As Path of Building and the game: a 0 at one level means no line there (a curse with no level limit),
            // and the range reads from the first level to the last.
            zeroTakesOtherEnd: false,
            ascending: false,
            markup: true,
          }).lines
          : [];
      };
      const rangeSets = shown.map((k): GemRangeStatSet => ({
        label: label(statSets[k]!),
        ...markedLines('stats', rangeLines(k)),
        attackDamage: {
          from: percentOfBase(damageOf(k, from)),
          to: percentOfBase(damageOf(k, to)),
        },
      }));
      const additional = rangeSets.slice(1);
      const first = levels.find((entry) => entry.level === from)!;
      const last = levels.find((entry) => entry.level === to)!;
      const ends = (key: 'cooldown' | 'storedUses' | 'reservation' | 'attackSpeed' | 'attackTime' | 'addedAttackTime' | 'attackDamage' | 'spellCritChance' | 'attackCritChance'): GemRangeNumber =>
        ({ from: first[key], to: last[key] });

      return {
        from,
        to,
        stats: rangeSets[0]?.stats ?? [],
        ...(rangeSets[0]?.statsMarkup && { statsMarkup: rangeSets[0].statsMarkup }),
        ...(additional.length ? { additionalStatSets: additional } : {}),
        costs: rangeCostsOf(
          granted.CostTypes ?? [],
          perLevel.find((row) => row.Level === from)?.CostAmounts ?? [],
          perLevel.find((row) => row.Level === to)?.CostAmounts ?? [],
        ),
        cooldown: ends('cooldown'),
        storedUses: ends('storedUses'),
        reservation: ends('reservation'),
        attackSpeed: ends('attackSpeed'),
        attackTime: ends('attackTime'),
        addedAttackTime: ends('addedAttackTime'),
        attackDamage: ends('attackDamage'),
        spellCritChance: ends('spellCritChance'),
        attackCritChance: ends('attackCritChance'),
      };
    };
    const from = levels[0]!.level;
    const range = to !== undefined && to > from ? rangeOver(from, to) : undefined;
    // poe2db's level range starts where the gem comes from an uncut gem: its tier (SkillGems.CraftingLevel).
    const tier = options.tier;
    const levelNumbers = new Set(levels.map((entry) => entry.level));
    const tierRange =
      range && tier !== null && tier !== undefined && tier > from && tier < to! && levelNumbers.has(tier) ? rangeOver(tier, to!) : undefined;

    // The gem-wide quality lines are those of the level the range ends at.
    const { qualityStats, qualityRange, qualityRangeMarkup } = levels.find((entry) => entry.level === (to ?? from))!;

    // The first set the tooltip shows: a set labelled Hidden is never a tab's name.
    const firstLabel = shown.length ? label(statSets[shown[0]!]!) : active?.DisplayedName || options.fallbackLabel;
    const labelMarkup = markupOf(firstLabel);

    return {
      label: plainText(firstLabel),
      ...(labelMarkup !== undefined && { labelMarkup }),
      levels,
      ...(range && { range }),
      ...(tierRange && { tierRange }),
      qualityStats,
      qualityRange,
      ...(qualityRangeMarkup && { qualityRangeMarkup }),
      ...(qualityBonuses.length > 0 && { qualityBonuses }),
    };
  };
}
