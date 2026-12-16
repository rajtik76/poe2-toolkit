/**
 * What a flask or a charm base does: the life or mana it recovers, over how long, the charges it holds and uses, and a
 * charm's effect. From `Flasks`, `ComponentCharges` and, for a charm, `UtilityFlaskBuffs` -> `BuffDefinitions`, whose
 * stats the game writes through the charms' own stat descriptions, which fall back to the common ones ("Grants Immunity
 * to Freeze", "+25% to Fire Resistance").
 */

import { buildStatIndex, renderBlock } from '@poe2-toolkit/ggpk';
import type { GgpkSource, StatIndex } from '@poe2-toolkit/ggpk';

/** A flask's or a charm's own values, in GGPK units. */
export interface ItemFlask {
  /** `Flasks.Type`: a life flask, a mana flask, or a charm. */
  kind: 'life' | 'mana' | 'charm';
  /** The life or mana one use recovers (`LifePerUse`, `ManaPerUse`); 0 for a charm. */
  recovery: number;
  /** How long the recovery takes, or a charm lasts, in tenths of a second (`RecoveryTime`): 30 is 3 seconds. */
  duration: number;
  /** The charges one use takes (`ComponentCharges.PerCharge`). */
  chargesUsed: number;
  /** The charges it holds (`ComponentCharges.MaxCharges`). */
  chargesMax: number;
  /** A charm's effect: its buff's stats with their values, and the lines the game writes for them. `null` on a flask. */
  buff: ItemFlaskBuff | null;
}

export interface ItemFlaskBuff {
  stats: { stat: string; value: number }[];
  lines: string[];
  /** `lines` as the game writes them, keyword links kept (`Immune to [Freeze|Freeze]`). */
  linesMarkup: string[];
}

interface FlaskRow {
  BaseItemType?: number | null;
  Type?: number | null;
  LifePerUse?: number;
  ManaPerUse?: number;
  RecoveryTime?: number;
  UtilityBuff?: number[];
}

interface ComponentChargesRow { BaseItemTypesKey?: string; PerCharge?: number; MaxCharges?: number }
interface UtilityFlaskBuffRow { BuffDefinition?: number | null; StatValues?: number[] }
interface BuffDefinitionRow { GrantedStats?: number[]; GrantedFlags?: number[] }
interface StatRow { Id?: string }

/** `Flasks.Type`, 1-based as the table holds it. */
const FLASK_KINDS: Readonly<Record<number, ItemFlask['kind']>> = { 1: 'life', 2: 'mana', 3: 'charm' };

/** The charms' buff descriptions, then the file they include: the game writes a charm's effect through both. */
const STAT_DESCRIPTION_PATHS = [
  'data/statdescriptions/utility_flask_buff_stat_descriptions.csd',
  'data/statdescriptions/stat_descriptions.csd',
] as const;

async function readStatIndex(source: GgpkSource, path: string): Promise<StatIndex> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`stat descriptions not found: ${path}`);
  }

  return buildStatIndex(Buffer.from(bytes).toString('utf16le'));
}

function readStatChain(source: GgpkSource): Promise<StatIndex[]> {
  return Promise.all(STAT_DESCRIPTION_PATHS.map((path) => readStatIndex(source, path)));
}

/** A charm's buff: its granted stats at their values, each flag at 1, as Path of Building reads it (`bases.lua`). */
function buffOf(
  rows: readonly number[],
  UtilityFlaskBuffs: UtilityFlaskBuffRow[],
  BuffDefinitions: BuffDefinitionRow[],
  Stats: StatRow[],
  index: () => Promise<StatIndex[]>,
): Promise<ItemFlaskBuff | null> | null {
  const stats = rows.flatMap((row) => {
    const buff = UtilityFlaskBuffs[row];
    const definition = buff?.BuffDefinition != null ? BuffDefinitions[buff.BuffDefinition] : undefined;

    if (!definition) {
      return [];
    }

    const id = (stat: number): string | undefined => Stats[stat]?.Id;

    return [
      ...(definition.GrantedStats ?? []).flatMap((stat, i) => {
        const statId = id(stat);

        return statId ? [{ stat: statId, value: buff!.StatValues?.[i] ?? 0 }] : [];
      }),
      ...(definition.GrantedFlags ?? []).flatMap((stat) => {
        const statId = id(stat);

        return statId ? [{ stat: statId, value: 1 }] : [];
      }),
    ];
  });

  if (stats.length === 0) {
    return null;
  }

  return index().then((statIndex) => {
    const render = (markup: boolean): string[] =>
      renderBlock(statIndex, stats.map(({ stat }) => stat), stats.map(({ value }) => value), { markup }).lines;

    return { stats, lines: render(false), linesMarkup: render(true) };
  });
}

/** Each flask and charm base's values, by its `BaseItemTypes` row index. */
export async function buildFlasks(source: GgpkSource): Promise<Map<number, ItemFlask>> {
  const Flasks = (await source.table('Flasks')) as FlaskRow[];
  const ComponentCharges = (await source.table('ComponentCharges')) as ComponentChargesRow[];
  const UtilityFlaskBuffs = (await source.table('UtilityFlaskBuffs')) as UtilityFlaskBuffRow[];
  const BuffDefinitions = (await source.table('BuffDefinitions')) as BuffDefinitionRow[];
  const Stats = (await source.table('Stats')) as StatRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as { Id?: string }[];

  const chargesByBase = new Map(ComponentCharges.flatMap((row) => (row.BaseItemTypesKey ? [[row.BaseItemTypesKey, row]] : [])));
  // Read the description file once, and only when a charm has a buff to write.
  let statIndex: Promise<StatIndex[]> | null = null;
  const index = (): Promise<StatIndex[]> => (statIndex ??= readStatChain(source));
  const flasks = new Map<number, ItemFlask>();

  for (const row of Flasks) {
    const kind = row.Type != null ? FLASK_KINDS[row.Type] : undefined;

    if (row.BaseItemType == null || !kind) {
      continue;
    }

    const id = BaseItemTypes[row.BaseItemType]?.Id;
    const charges = id !== undefined ? chargesByBase.get(id) : undefined;

    flasks.set(row.BaseItemType, {
      kind,
      recovery: kind === 'life' ? row.LifePerUse ?? 0 : kind === 'mana' ? row.ManaPerUse ?? 0 : 0,
      duration: row.RecoveryTime ?? 0,
      chargesUsed: charges?.PerCharge ?? 0,
      chargesMax: charges?.MaxCharges ?? 0,
      buff: await buffOf(row.UtilityBuff ?? [], UtilityFlaskBuffs, BuffDefinitions, Stats, index),
    });
  }

  return flasks;
}
