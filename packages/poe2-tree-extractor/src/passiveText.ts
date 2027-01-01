/** What a `PassiveSkills` row says of itself, the same on every passive tree: its stats, their lines, its flavour text. */

import { buildStatIndex, renderBlock } from '@poe2-toolkit/ggpk';
import type { GgpkSource, StatIndex } from '@poe2-toolkit/ggpk';

import type { ExportNode } from './buildTree.js';

/** The stat descriptions every other file of them builds on. */
export const BASE_STATS_PATH = 'data/statdescriptions/stat_descriptions.csd';

export interface StatRow { Id?: string }

export interface PassiveSkillRow {
  Id?: string;
  PassiveSkillGraphId?: number | null;
  Name?: string;
  Icon_DDSFile?: string;
  Stats?: number[];
  Stat1Value?: number;
  Stat2Value?: number;
  Stat3Value?: number;
  Stat4Value?: number;
  Stat5Value?: number;
  Stat6Value?: number;
  Stat7Value?: number;
  IsNotable?: boolean;
  IsKeystone?: boolean;
  IsJewelSocket?: boolean;
  IsAttribute?: boolean;
  IsAscendancyStartingNode?: boolean;
  MasteryGroup?: number | null;
  Ascendancy?: number | null;
  Characters?: number[];
  FlavourText?: unknown;
  UnlockedBy?: number[];
  VisibleForAscendancy?: number | null;
  GrantedSkill?: number | null;
  SkillPointsGranted?: number;
  WeaponPointsGranted?: number;
  IsMultipleChoice?: boolean;
  IsMultipleChoiceOption?: boolean;
  IsAnointmentOnly?: boolean;
  IsFree?: boolean;
  /** The game draws no line to the node. */
  HideConnection?: boolean;
  /** Key into `BaseItemTypes`: an item the node grants (1.0's "Maligaro's Perfection"). */
  GrantedItem?: number | null;
  /** Key into `PassiveSkillVariantTypes`: the node is a pick among that type's `PassiveSkillVariants`. */
  VariantType?: number | null;
  /** On the Atlas tree: key into `AtlasPassiveSkillSubTrees`, null on the general one. */
  AtlasSubTree?: number | null;
  IsRootOfAtlasTree?: boolean;
  /** Key into `ClientStrings`. */
  Requirement?: number | null;
}

async function readCsd(source: GgpkSource, path: string): Promise<string> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`stat descriptions not found: ${path}`);
  }

  return Buffer.from(bytes).toString('utf16le');
}

/**
 * The stat descriptions of `paths` as one index. A file of the game `include`s the one it builds on, which the parser
 * does not follow: list them from the base one up, so a later file's block supersedes an earlier one.
 */
export async function readStatIndex(source: GgpkSource, paths: readonly string[]): Promise<StatIndex> {
  const files: string[] = [];

  for (const path of paths) {
    files.push(await readCsd(source, path));
  }

  return buildStatIndex(files.join('\n'));
}

/** The row's lore as the export's `flavourText`, or nothing when it has none. GGG breaks its lines with CRLF; plain newlines here, as PoB has them. */
export function flavourOf(row: PassiveSkillRow): { flavourText?: string } {
  return typeof row.FlavourText === 'string' && row.FlavourText ? { flavourText: row.FlavourText.replace(/\r/g, '') } : {};
}

export interface PassiveText {
  /** The row's stats as `statIds` and `statValues` carry them, one value per id: neither for a row of none. */
  statFieldsOf: (row: PassiveSkillRow) => Pick<ExportNode, 'statIds' | 'statValues'>;
  /** The row's stat lines in the order of the description files, with the game's keyword links. */
  renderStats: (row: PassiveSkillRow) => string[];
}

/** Reads rows against the `Stats` table and the descriptions of `index`. */
export function passiveText(stats: readonly StatRow[], index: StatIndex): PassiveText {
  /**
   * The row's stats, each with its value, in order. Paired before a stat the table lacks is dropped, so a gap never
   * shifts the values onto the wrong stats.
   */
  function statsOf(row: PassiveSkillRow): { id: string; value: number }[] {
    const values = [
      row.Stat1Value, row.Stat2Value, row.Stat3Value, row.Stat4Value, row.Stat5Value, row.Stat6Value, row.Stat7Value,
    ];

    return (row.Stats ?? [])
      .map((stat, slot) => ({ id: stats[stat]?.Id, value: values[slot] ?? 0 }))
      .filter((pair): pair is { id: string; value: number } => Boolean(pair.id));
  }

  return {
    statFieldsOf(row) {
      const pairs = statsOf(row);

      return pairs.length > 0 ? { statIds: pairs.map(({ id }) => id), statValues: pairs.map(({ value }) => value) } : {};
    },
    renderStats(row) {
      const pairs = statsOf(row);

      if (!pairs.length) {
        return [];
      }

      // GGG templates carry literal "\n" for multi-line stats; make it a real newline.
      return renderBlock(index, pairs.map((pair) => pair.id), pairs.map((pair) => pair.value), { descriptionOrder: true, markup: true })
        .lines.map((line) => line.replace(/\\n/g, '\n'));
    },
  };
}
