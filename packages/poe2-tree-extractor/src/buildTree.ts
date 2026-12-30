/** Builds the passive-tree `data.json` from GGPK tables + the `.psg` graph, in the shape `normalizeGggTree` expects. */

import { buildStatIndex, renderBlock   } from '@poe2-toolkit/ggpk';
import type {GgpkSource, StatIndex} from '@poe2-toolkit/ggpk';
import { markedName, markedStats } from '@poe2-toolkit/tree-core';
import type { JewelPassive, JewelRadii, QuestReward } from '@poe2-toolkit/tree-core';

import { assertRequiredRows } from './assertRequiredRows.js';
import { buildJewelRadii } from './buildJewelRadii.js';
import { parsePsg } from './psg.js';
import type { Psg, PsgNode } from './psg.js';

// Orbit radii derived from the live tree (zero spread per orbit; angle formula
// matched 5150/5150 baked positions). Index = orbit.
const ORBIT_RADII = [0, 82, 164, 334, 488, 657, 839, 250, 1076, 1320];

/** The int32 the `.psg` writes as a per-edge orbit when the edge is a straight line. */
const LINE_SENTINEL = 2147483647;

export function orbitPosition(psg: Psg, node: { group: number; orbit: number; orbitIndex: number }): { x: number; y: number } {
  const group = psg.groups[node.group];

  if (!group) {
    return { x: 0, y: 0 };
  }

  const radius = ORBIT_RADII[node.orbit] ?? 0;
  const segments = psg.passivesPerOrbit[node.orbit] || 1;
  const angle = (2 * Math.PI * node.orbitIndex) / segments;

  return { x: group.x + radius * Math.sin(angle), y: group.y - radius * Math.cos(angle) };
}

/** Centre of the radius-`R` circle through `a` and `b` on the side picked by `side`; null when none exists (then it's a line). */
export function arcCentre(
  a: { x: number; y: number },
  b: { x: number; y: number },
  radius: number,
  side: number,
): { x: number; y: number } | null {
  if (radius <= 0) {
    return null;
  }

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);

  if (dist === 0 || dist > 2 * radius) {
    return null;
  }

  const half = Math.sqrt(radius * radius - (dist / 2) ** 2);
  const sign = side < 0 ? -1 : 1;

  // Handedness matches PoB's `BuildConnector`; the mirror bows every arc the wrong way.
  return { x: (a.x + b.x) / 2 + (sign * half * dy) / dist, y: (a.y + b.y) / 2 - (sign * half * dx) / dist };
}

/**
 * Arc centre for one directed `.psg` edge, or null for a straight line (as PoB's `BuildConnector`):
 *  - sentinel orbit -> line;
 *  - `0` -> ring arc for a same-group same-orbit pair (centred on the group), else a spoke (line);
 *  - `±N` -> curved connector between ANY two nodes, radius `ORBIT_RADII[N]`, the sign picks the bow side.
 */
export function edgeArcCentre(psg: Psg, owner: PsgNode, other: PsgNode | undefined, orbit: number): { x: number; y: number } | null {
  const group = psg.groups[owner.group];

  if (!group || !other || orbit === LINE_SENTINEL) {
    return null;
  }

  if (orbit === 0) {
    if (other.group === owner.group && other.orbit === owner.orbit && owner.orbit > 0) {
      return { x: group.x, y: group.y };
    }

    return null;
  }

  const radius = ORBIT_RADII[Math.abs(orbit)] ?? 0;

  return arcCentre(orbitPosition(psg, owner), orbitPosition(psg, other), radius, Math.sign(orbit));
}

const ASC_RADIUS = 1332;

/**
 * The stat of the passive that adds options to every attribute node (the Pathfinder's Traveller's Wisdom), and what the
 * ids of those options begin with. No key of the tables leads from the one to the other.
 */
const EXTRA_ATTRIBUTE_OPTIONS_STAT = 'display_travellers_wisdom_extra_attribute_options';
const EXTRA_ATTRIBUTE_OPTION_ID = 'pathfinder_alternate_generic_attribute';

const PSG_PATH = 'metadata/passiveskillgraph.psg';
const BASE_STATS_PATH = 'data/statdescriptions/stat_descriptions.csd';
const PASSIVE_STATS_PATH = 'data/statdescriptions/passive_skill_stat_descriptions.csd';

interface PassiveSkillRow {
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
}

interface SkillGemRow { BaseItemType?: number | null }
interface BaseItemTypeRow { Id?: string; Name?: string }

/**
 * The gem of the skill a passive grants, by the key gem-extractor files it under: the last segment of its item's id.
 * @throws when `BaseItemTypes` was decoded without `Id`, which would read as a passive that grants nothing.
 */
export function grantedSkillOf(row: PassiveSkillRow, skillGems: SkillGemRow[], baseItemTypes: BaseItemTypeRow[]): { grantedSkill?: string } {
  const gem = row.GrantedSkill != null ? skillGems[row.GrantedSkill] : undefined;
  const item = gem?.BaseItemType != null ? baseItemTypes[gem.BaseItemType] : undefined;

  if (item === undefined) {
    return {};
  }

  if (item.Id === undefined) {
    throw new Error("BaseItemTypes was decoded without Id: decode the columns tree-extractor's GGPK_COLUMNS lists");
  }

  return { grantedSkill: item.Id.slice(item.Id.lastIndexOf('/') + 1) };
}

/** Lines for effects outside `Stats` (granted skill, granted passive points), matching PoB's export. */
export function grantedStats(row: PassiveSkillRow, skillGems: SkillGemRow[], baseItemTypes: BaseItemTypeRow[]): string[] {
  const lines: string[] = [];

  if (row.GrantedSkill != null) {
    const gem = skillGems[row.GrantedSkill];
    const name = gem?.BaseItemType != null ? baseItemTypes[gem.BaseItemType]?.Name : undefined;

    if (name) {
      lines.push(`Grants Skill: ${name}`);
    }
  }

  if (row.GrantedItem != null) {
    const name = baseItemTypes[row.GrantedItem]?.Name;

    if (name) {
      lines.push(`Grants Item: ${name}`);
    }
  }

  if (row.SkillPointsGranted && row.SkillPointsGranted > 0) {
    lines.push(`Grants ${row.SkillPointsGranted} Passive Skill Point${row.SkillPointsGranted === 1 ? '' : 's'}`);
  }

  if (row.WeaponPointsGranted && row.WeaponPointsGranted > 0) {
    lines.push(`${row.WeaponPointsGranted} Passive Skill Points become Weapon Set Skill Points`);
  }

  return lines;
}

interface StatRow { Id?: string }
interface MasteryGroupRow { Art?: number | null }
interface MasteryArtRow { ActiveEffectImage?: string }
interface CharacterRow { Name: string; IntegerId: number; BaseStrength: number; BaseDexterity: number; BaseIntelligence: number }
interface AscendancyRow {
  Id: string;
  Name?: string;
  Character?: number | null;
  Disabled?: boolean;
  BaseAscendancy?: number | null;
}
interface AscendancyOverrideRow { AscendancyToOverrideFor: number; SkillToOverride: number; Override: number }
interface BlightResultRow { PassiveSkill?: number | null }
interface BlightRecipeRow { BlightCraftingResult?: number | null; BlightCraftingItems?: number[] }
interface BlightItemRow { NameShort?: string }
interface JewelSlotRow { Slot?: number | null }
interface ClassOverrideRow { SkillToOverride: number; Override: number; CharacterToOverrideFor: number }
interface QuestStaticRewardRow { QuestFlag?: number | null; WeaponPassives?: number | null }
interface JewelOverrideRow { PassiveSkill: number }
interface PassiveQuestRewardRow { PassiveSkill1: number; UnlockText: string; Description: string; Icon: string; PassiveSkill2: number | null }
interface ExperienceLevelRow { Level?: number | null }
interface QuestFlagRow { Id?: string | null }
interface PassiveSkillVariantRow { Type?: number | null; Variant?: number | null }

/** A graph node, or a data-only class override (skill/name/icon/stats only). Boolean flags are present-only `true`, never `false`. */
export interface ExportNode {
  skill: number;
  /** As the player reads it: "Jewel Socket". */
  name: string;
  /** With the game's keyword links (`[Jewel] Socket`), only when it carries one. */
  nameMarkup?: string;
  icon: string;
  /** As the player reads them. */
  stats: string[];
  /** With the game's keyword links (`[Hit|Hits]`), only when a line carries one. */
  statsMarkup?: string[];
  /**
   * The stats behind the lines, `Stats.Id` of `PassiveSkills.Stats` in order ("keystone_giants_blood"), only when the
   * node has some: what a rule reads instead of the words.
   */
  statIds?: string[];
  /** What each of {@link ExportNode.statIds} is worth, raw, in the same order and as many. A stat that comes twice adds up. */
  statValues?: number[];
  /**
   * The skill the node grants, by its gem's key in gem-extractor's data (`"SkillGemExsanguinate"`), only when it grants
   * one. A variant node's picks and an override's node each have their own.
   */
  grantedSkill?: string;
  group?: number;
  orbit?: number;
  orbitIndex?: number;
  x?: number;
  y?: number;
  out?: number[];
  /** Reserved for incoming edges; emitted empty and filled downstream. */
  in?: number[];
  isNotable?: true;
  isKeystone?: true;
  stringId?: string;
  /** Plain jewel socket; a notable/keystone holding one sets `containJewelSocket` instead. */
  isJewelSocket?: true;
  containJewelSocket?: true;
  /** Socket allocated only through an anointment (Sinister sockets); it has no radius. */
  sinister?: true;
  noRadius?: true;
  aliasPassiveSocket?: string;
  isMultipleChoice?: true;
  isMultipleChoiceOption?: true;
  /** 1.0: one node whose effect is picked among {@link ExportNode.variantEffects}, as in GGG's export. */
  isMultipleChoiceVariant?: true;
  /** The picks, in game order; each `effect` is a `skillOverrides` key carrying its name, icon and stats. */
  variantEffects?: { effect: number; stats: string[]; statsMarkup?: string[]; statIds?: string[]; statValues?: number[]; grantedSkill?: string }[];
  isFreeAllocate?: true;
  /** The game draws no line to the node, as in GGG's export. */
  hideConnection?: true;
  /** @deprecated Misnamed: the column says {@link ExportNode.hideConnection}, set on the same nodes. Kept for readers of it. */
  applyToArmour?: true;
  recipe?: string[];
  isMastery?: true;
  isGenericAttribute?: true;
  isAscendancyStart?: true;
  /** Mastery background pattern (extensionless), on the mastery and the notables that light it. */
  activeEffectImage?: string;
  ascendancyId?: string;
  classStartIndex?: number[];
  /** A keystone's lore, its lines joined by a line break. */
  flavourText?: string;
  /** Hidden until an unlocking passive is taken: `nodes` unlock it, `ascendancy` owns them. */
  unlockConstraint?: { ascendancy?: string; nodes: number[] };
}

export interface ExportAscendancy {
  id: string;
  name: string;
  offsetX: number;
  offsetY: number;
  /** Ascendancy this one replaces (Abyssal Lich -> Lich); its nodes are reused, some swapped per `overridePairs`. */
  replaces?: string;
  overridePairs?: Record<number, number>;
}

export interface ExportClass {
  name: string;
  /** The game's number of the class, `Characters.IntegerId` (Witch 1, Warrior 6), not its index here. */
  integerId: number;
  base_str: number;
  base_dex: number;
  base_int: number;
  ascendancies: ExportAscendancy[];
  overridePairs: Record<number, number>;
}

export interface ExportGroup {
  x: number;
  y: number;
  orbits: number[];
  nodes: number[];
  /** Raw `.psg` group flag word; purpose not yet decoded, kept so nothing is lost. */
  flag: number;
  /** Second raw `.psg` group word; purpose not yet decoded, kept verbatim. */
  unknown1: number;
}

export interface ExportEdge {
  from: number;
  to: number;
  orbit: number;
  /** World x of the arc centre (renderer sweeps the short way `from`->`to`). */
  orbitX: number;
  orbitY: number;
}

export interface ExportRoot {
  id: number;
  /** Raw curvature word; purpose not yet decoded, kept verbatim. */
  curvature: number;
}

export interface TreeExport {
  tree: string;
  classes: ExportClass[];
  groups: Record<number, ExportGroup>;
  nodes: Record<number, ExportNode>;
  edges: ExportEdge[];
  roots: ExportRoot[];
  /**
   * By skill id: the synthesized +attribute choices (allocating a generic attribute node forces Str/Dex/Int), the
   * options a passive adds to them ({@link TreeExport.extraAttributeOptions}) and the effects of every variant node.
   */
  skillOverrides: Record<number, Record<string, unknown>>;
  /**
   * What every generic attribute node may grant instead of Str/Dex/Int, in game order: `effect` is a `skillOverrides` key,
   * `unlockNodes` the passives that must be allocated for it (the Pathfinder's Traveller's Wisdom).
   */
  extraAttributeOptions: { effect: number; unlockNodes: number[] }[];
  jewelSlots: number[];
  /** The circles jewels draw around their socket: sizes, the bases that have one, art. */
  jewelRadii: JewelRadii;
  /** The passives quests grant, on the ring around the ascendancy: apart from `nodes`, as nothing connects to them. */
  questRewards: QuestReward[];
  /** The passives a jewel puts in place of the tree's (Undying Hate's notables), by skill id: not in `nodes`. */
  jewelPassives: Record<number, JewelPassive>;
  /** The extent of the nodes on the tree, the ascendancies' among them. */
  min_x: number;
  min_y: number;
  max_x: number;
  max_y: number;
  /** Points spendable on the main tree at the level cap, derived from GGPK (ExperienceLevels + QuestStaticRewards). */
  maxBasicPoints: number;
  /** Points each weapon set can diverge by (campaign weapon-set grants, from QuestStaticRewards). */
  maxWeaponSetPoints: number;
}

async function readCsd(source: GgpkSource, path: string): Promise<string> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`stat descriptions not found: ${path}`);
  }

  return Buffer.from(bytes).toString('utf16le');
}

export async function buildTree(source: GgpkSource): Promise<TreeExport> {
  const PassiveSkills = (await source.table('PassiveSkills')) as PassiveSkillRow[];
  const Stats = (await source.table('Stats')) as StatRow[];
  const MasteryGroups = (await source.table('PassiveSkillMasteryGroups')) as MasteryGroupRow[];
  const MasteryArt = (await source.table('PassiveSkillTreeMasteryArt')) as MasteryArtRow[];
  const Characters = assertRequiredRows<CharacterRow>(
    await source.table('Characters'), 'Characters', ['Name', 'IntegerId', 'BaseStrength', 'BaseDexterity', 'BaseIntelligence'],
  );
  const Ascendancy = assertRequiredRows<AscendancyRow>(await source.table('Ascendancy'), 'Ascendancy', ['Id']);
  const JewelSlots = (await source.table('PassiveJewelSlots')) as JewelSlotRow[];
  const ClassOverrides = assertRequiredRows<ClassOverrideRow>(
    await source.table('ClassPassiveSkillOverrides'), 'ClassPassiveSkillOverrides',
    ['SkillToOverride', 'Override', 'CharacterToOverrideFor'],
  );
  const QuestStaticRewards = (await source.table('QuestStaticRewards')) as QuestStaticRewardRow[];
  const JewelOverrides = assertRequiredRows<JewelOverrideRow>(
    await source.table('AlternateTreeExtraPassiveOverridesFromJewelStats'), 'AlternateTreeExtraPassiveOverridesFromJewelStats', ['PassiveSkill'],
  );
  const PassiveQuestRewards = assertRequiredRows<PassiveQuestRewardRow>(
    await source.table('PassiveSkillQuestStaticRewards'), 'PassiveSkillQuestStaticRewards', ['PassiveSkill1', 'UnlockText', 'Description', 'Icon', 'PassiveSkill2'],
  );
  const ExperienceLevels = (await source.table('ExperienceLevels')) as ExperienceLevelRow[];
  const QuestFlags = (await source.table('QuestFlags')) as QuestFlagRow[];
  // Some nodes describe themselves via a granted skill or passive points rather
  // than `Stats`; resolve the skill's display name through SkillGems -> BaseItemTypes.
  const SkillGems = (await source.table('SkillGems')) as SkillGemRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const AscendancyOverrides = assertRequiredRows<AscendancyOverrideRow>(
    await source.table('AscendancyPassiveSkillOverrides'), 'AscendancyPassiveSkillOverrides',
    ['AscendancyToOverrideFor', 'SkillToOverride', 'Override'],
  );
  // Anointment recipes: BlightCraftingResults ties a passive to a result, a recipe
  // lists the distilled emotions that craft that result.
  const BlightResults = (await source.table('BlightCraftingResults')) as BlightResultRow[];
  const BlightRecipes = (await source.table('BlightCraftingRecipes')) as BlightRecipeRow[];
  const BlightItems = (await source.table('BlightCraftingItems')) as BlightItemRow[];
  // 1.0 variant nodes: a node's VariantType lists its picks here, in game order.
  const Variants = (await source.table('PassiveSkillVariants')) as PassiveSkillVariantRow[];

  // The passive file `include`s the base one but the parser doesn't follow includes: index base text then
  // passive text, so passive blocks supersede base ones and keep their position (orders a node's stat lines).
  const statIdx: StatIndex = buildStatIndex(
    `${await readCsd(source, BASE_STATS_PATH)}\n${await readCsd(source, PASSIVE_STATS_PATH)}`,
  );

  const psgBytes = await source.file(PSG_PATH);

  if (!psgBytes) {
    throw new Error(`passive skill graph not found: ${PSG_PATH}`);
  }

  const psg = parsePsg(psgBytes);

  const byGraphId = new Map<number, PassiveSkillRow>();

  for (const row of PassiveSkills) {
    if (row.PassiveSkillGraphId != null) {
      byGraphId.set(row.PassiveSkillGraphId, row);
    }
  }

  /** The flavour text, if any. GGG writes line breaks as CRLF; keep plain newlines like PoB does. */
  /** The row's lore as the export's `flavourText`, or nothing when it has none. */
  function flavourOf(row: PassiveSkillRow): { flavourText?: string } {
    return typeof row.FlavourText === 'string' && row.FlavourText ? { flavourText: row.FlavourText.replace(/\r/g, '') } : {};
  }

  /**
   * The row's stats, each with its value, in order. Paired before a stat the table lacks is dropped, so a gap never shifts
   * the values onto the wrong stats.
   */
  function statsOf(row: PassiveSkillRow): { id: string; value: number }[] {
    const values = [
      row.Stat1Value, row.Stat2Value, row.Stat3Value, row.Stat4Value, row.Stat5Value, row.Stat6Value, row.Stat7Value,
    ];

    return (row.Stats ?? [])
      .map((index, slot) => ({ id: Stats[index]?.Id, value: values[slot] ?? 0 }))
      .filter((pair): pair is { id: string; value: number } => Boolean(pair.id));
  }

  /** The row's stats as `statIds` and `statValues` carry them, one value per id: neither for a row of none. */
  function statFieldsOf(row: PassiveSkillRow): Pick<ExportNode, 'statIds' | 'statValues'> {
    const stats = statsOf(row);

    return stats.length > 0 ? { statIds: stats.map(({ id }) => id), statValues: stats.map(({ value }) => value) } : {};
  }

  /** Stat lines, then what the node grants (a skill, an item, passive points) as PoB's export words it. */
  function allStats(row: PassiveSkillRow): string[] {
    return [...renderStats(row), ...grantedStats(row, SkillGems, BaseItemTypes)];
  }

  function renderStats(row: PassiveSkillRow): string[] {
    const pairs = statsOf(row);

    if (!pairs.length) {
      return [];
    }

    // GGG templates carry literal "\n" for multi-line stats; make it a real newline.
    return renderBlock(statIdx, pairs.map((pair) => pair.id), pairs.map((pair) => pair.value), { descriptionOrder: true, markup: true })
      .lines.map((line) => line.replace(/\\n/g, '\n'));
  }

  // Released content only, as PoB's passivetree export keeps it: nodes with a name
  // that isn't a [DNT ...] placeholder, outside disabled or [DNT ...] ascendancies.
  // Free nodes without an icon in `PassiveSkills` are quest rewards, which GGG's own tree
  // export leaves out: they go in `questRewards`, with the icon their own table has. A mastery needs no name: 1.0 ships
  // one unnamed (the bleeding pattern by "Rivers of Blood"), and GGG's export keeps it.
  const DNT = (s: unknown): boolean => typeof s === 'string' && s.startsWith('[DNT');
  const isReleasedAscendancy = (a: AscendancyRow): boolean => Boolean(a.Name) && !DNT(a.Name) && !a.Disabled;
  const isReleasedNode = (row: PassiveSkillRow | undefined): row is PassiveSkillRow => {
    if (!row || (!row.Name && !isMasteryNode(row)) || DNT(row.Name) || (row.IsFree && !row.Icon_DDSFile)) {
      return false;
    }

    const ascendancy = row.Ascendancy != null ? Ascendancy[row.Ascendancy] : undefined;

    return !ascendancy || isReleasedAscendancy(ascendancy);
  };
  const released = new Set(psg.nodes.filter((node) => isReleasedNode(byGraphId.get(node.skillId))).map((node) => node.skillId));

  const variantsByType = new Map<number, PassiveSkillRow[]>();

  for (const variant of Variants) {
    const row = variant.Variant != null ? PassiveSkills[variant.Variant] : undefined;

    // A pick obeys the node rules: no [DNT ...] placeholder, no disabled ascendancy.
    if (variant.Type != null && row?.PassiveSkillGraphId != null && isReleasedNode(row)) {
      variantsByType.set(variant.Type, [...(variantsByType.get(variant.Type) ?? []), row]);
    }
  }

  /** A variant node's picks. Generic attribute nodes carry a VariantType too, but keep their own Str/Dex/Int choice. */
  function variantsOf(row: PassiveSkillRow): PassiveSkillRow[] {
    return row.VariantType != null && !row.IsAttribute ? variantsByType.get(row.VariantType) ?? [] : [];
  }

  const recipes = new Map<number, string[]>();

  for (const recipe of BlightRecipes) {
    const passive = recipe.BlightCraftingResult != null ? BlightResults[recipe.BlightCraftingResult]?.PassiveSkill : undefined;

    if (passive != null) {
      recipes.set(passive, (recipe.BlightCraftingItems ?? []).map((item) => BlightItems[item]?.NameShort ?? ''));
    }
  }

  const rowIndex = new Map(PassiveSkills.map((row, index) => [row, index]));

  // A mastery's cluster all carry MasteryGroup; the mastery node itself grants
  // nothing (no stats) and isn't a notable/keystone.
  function isMasteryNode(row: PassiveSkillRow): boolean {
    return row.MasteryGroup != null && (!row.Stats || row.Stats.length === 0) && !row.IsNotable && !row.IsKeystone;
  }

  function activeEffectImage(row: PassiveSkillRow): string | undefined {
    if (row.MasteryGroup == null) {
      return undefined;
    }

    const group = MasteryGroups[row.MasteryGroup];
    const art = group?.Art != null ? MasteryArt[group.Art] : undefined;

    return art?.ActiveEffectImage || undefined;
  }

  // Bidirectional adjacency (the `.psg` stores each edge once, directed, so
  // mirror it). `incoming` keeps the raw direction: the nodes that point INTO a
  // given node - that's what activates a mastery.
  const adjacency = new Map<number, Set<number>>();
  const incoming = new Map<number, Set<number>>();
  const addEdge = (a: number, b: number): void => {
    if (!adjacency.has(a)) {
      adjacency.set(a, new Set());
    }

    adjacency.get(a)!.add(b);
  };

  const psgById = new Map(psg.nodes.map((node) => [node.skillId, node]));

  // Arc geometry from the `.psg` per-edge orbit word: sentinel -> line; `0` -> ring arc (same group + orbit only,
  // else a spoke); `±N` -> curved connector between ANY two nodes, radius `ORBIT_RADII[N]`, sign picks the bow.
  // The centre is resolved here so the renderer just sweeps the short way A->B.
  const edges: ExportEdge[] = [];

  for (const node of psg.nodes) {
    if (!released.has(node.skillId)) {
      continue;
    }

    for (const target of node.connections) {
      if (!released.has(target.id)) {
        continue;
      }

      addEdge(node.skillId, target.id);
      addEdge(target.id, node.skillId);

      if (!incoming.has(target.id)) {
        incoming.set(target.id, new Set());
      }

      incoming.get(target.id)!.add(node.skillId);

      const other = psgById.get(target.id);
      const centre = edgeArcCentre(psg, node, other, target.orbit);

      if (centre) {
        edges.push({
          from: node.skillId,
          to: target.id,
          orbit: Math.abs(target.orbit),
          orbitX: Number(centre.x.toFixed(3)),
          orbitY: Number(centre.y.toFixed(3)),
        });
      }
    }
  }

  function position(node: { group: number; orbit: number; orbitIndex: number }): { x: number; y: number } {
    const group = psg.groups[node.group]!;
    const radius = ORBIT_RADII[node.orbit] ?? 0;
    const segments = psg.passivesPerOrbit[node.orbit] || 1;
    const angle = (2 * Math.PI * node.orbitIndex) / segments;

    return { x: group.x + radius * Math.sin(angle), y: group.y - radius * Math.cos(angle) };
  }

  /** {@link position} as the export writes it, to three decimals. */
  function placeOf(node: PsgNode): { x: number; y: number } {
    const { x, y } = position(node);

    return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
  }

  // Real PoE2 classes only: GGPK still carries PoE1 placeholder classes whose
  // ascendancies are all [DNT-UNUSED]. Keep classes with a released ascendancy;
  // remap the class-start indices a node lists onto the filtered class array.
  const realClassIndices = [...Characters.keys()].filter((index) =>
    Ascendancy.some((a) => a.Character === index && isReleasedAscendancy(a)),
  );
  const classRemap = new Map(realClassIndices.map((oldIndex, newIndex) => [oldIndex, newIndex]));

  const nodes: Record<number, ExportNode> = {};

  for (const pnode of psg.nodes) {
    const row = byGraphId.get(pnode.skillId);

    if (!row || !released.has(pnode.skillId)) {
      continue;
    }

    const ascendancy = row.Ascendancy != null ? Ascendancy[row.Ascendancy] : undefined;
    const characters = Array.isArray(row.Characters) ? row.Characters : [];
    const classStart = characters.filter((i) => classRemap.has(i)).map((i) => classRemap.get(i)!);
    const mastery = isMasteryNode(row);
    const effect = activeEffectImage(row);
    const recipe = recipes.get(rowIndex.get(row)!);
    // PoB's flag order: a keystone or notable that holds a socket is not itself a
    // jewel socket; on an ascendancy it is marked as containing one instead.
    const plainSocket = row.IsJewelSocket && !row.IsKeystone && !row.IsNotable && !mastery;
    // An anointment-only socket (Sinister) has no radius; anointments refer to it by its string id.
    const sinister = row.IsJewelSocket && row.IsAnointmentOnly;
    // Nodes hidden until an unlocking passive is allocated. `UnlockedBy` holds rows mapped to skill ids;
    // `VisibleForAscendancy` names the ascendancy that reveals them.
    const unlockNodes = (row.UnlockedBy ?? [])
      .map((i) => PassiveSkills[i]?.PassiveSkillGraphId)
      .filter((id): id is number => id != null);
    const unlockAscendancy = row.VisibleForAscendancy != null ? Ascendancy[row.VisibleForAscendancy]?.Name : undefined;
    const unlockConstraint = unlockNodes.length
      ? { ...(unlockAscendancy ? { ascendancy: unlockAscendancy } : {}), nodes: unlockNodes }
      : undefined;
    // A mastery's effect lights when any node sharing a `.psg` edge with it (either direction) is allocated.
    // Masteries nothing points into never light, so they get no activators.
    const connections = mastery
      ? (incoming.has(pnode.skillId) ? [...adjacency.get(pnode.skillId)!] : [])
      : [...(adjacency.get(pnode.skillId) ?? [])];
    const variants = variantsOf(row);

    nodes[pnode.skillId] = {
      skill: pnode.skillId,
      // An ascendancy's start node carries an internal name; it shows as the ascendancy.
      ...markedName(row.IsAscendancyStartingNode && ascendancy?.Name ? ascendancy.Name : row.Name ?? ''),
      icon: row.Icon_DDSFile ?? '',
      ...markedStats(allStats(row)),
      ...statFieldsOf(row),
      ...grantedSkillOf(row, SkillGems, BaseItemTypes),
      group: pnode.group,
      orbit: pnode.orbit,
      orbitIndex: pnode.orbitIndex,
      ...placeOf(pnode),
      out: connections,
      in: [],
      ...(row.Id ? { stringId: row.Id } : {}),
      ...(row.IsNotable ? { isNotable: true } : {}),
      ...(row.IsKeystone ? { isKeystone: true } : {}),
      ...(plainSocket ? { isJewelSocket: true } : {}),
      ...(row.IsJewelSocket && ascendancy ? { containJewelSocket: true } : {}),
      ...(sinister ? { sinister: true, noRadius: true, aliasPassiveSocket: row.Id ?? '' } : {}),
      ...(mastery ? { isMastery: true } : {}),
      ...(row.IsAttribute ? { isGenericAttribute: true } : {}),
      ...(row.IsAscendancyStartingNode ? { isAscendancyStart: true } : {}),
      ...(row.IsMultipleChoice ? { isMultipleChoice: true } : {}),
      ...(row.IsMultipleChoiceOption ? { isMultipleChoiceOption: true } : {}),
      ...(variants.length
        ? {
          isMultipleChoiceVariant: true,
          variantEffects: variants.map((variant) => ({ effect: variant.PassiveSkillGraphId!, ...markedStats(allStats(variant)), ...statFieldsOf(variant), ...grantedSkillOf(variant, SkillGems, BaseItemTypes) })),
        }
        : {}),
      ...(row.IsFree ? { isFreeAllocate: true } : {}),
      ...(row.HideConnection ? { hideConnection: true, applyToArmour: true } : {}),
      ...(effect ? { activeEffectImage: effect } : {}),
      ...(ascendancy ? { ascendancyId: ascendancy.Id } : {}),
      ...(unlockConstraint ? { unlockConstraint } : {}),
      ...(classStart.length ? { classStartIndex: classStart } : {}),
      ...flavourOf(row),
      ...(recipe ? { recipe } : {}),
    };
  }

  // A group lists only its exported nodes; one left with none (an unreleased
  // ascendancy's cluster) is dropped, so every group key is backed by a node.
  const groups: Record<number, ExportGroup> = {};
  psg.groups.forEach((group, index) => {
    const members = group.nodes.filter((id) => nodes[id]);

    if (!members.length) {
      return;
    }

    const orbits = new Set<number>(members.map((id) => nodes[id]!.orbit!));

    groups[index] = {
      x: Number(group.x.toFixed(3)),
      y: Number(group.y.toFixed(3)),
      orbits: [...orbits].sort((a, b) => a - b),
      nodes: members,
      flag: group.flag,
      unknown1: group.unknown1,
    };
  });

  // Hub centre = centroid of the class-start nodes; ascendancy discs sit 1332u
  // out along each class's axis (derived from GGPK geometry, matches GGG layout).
  const startNodes = Object.values(nodes).filter((n) => n.classStartIndex);
  const hub = {
    x: startNodes.reduce((s, n) => s + n.x!, 0) / startNodes.length,
    y: startNodes.reduce((s, n) => s + n.y!, 0) / startNodes.length,
  };

  function classStartFor(classIndex: number): ExportNode | undefined {
    return startNodes.find((n) => n.classStartIndex?.includes(classIndex));
  }

  function ascendancyOffset(classIndex: number): { x: number; y: number } {
    const start = classStartFor(classIndex);

    if (!start) {
      return { x: 0, y: 0 };
    }

    const dx = start.x! - hub.x;
    const dy = start.y! - hub.y;
    const len = Math.hypot(dx, dy) || 1;

    // The renderer relocates the disc so its start diamond lands at `centre - offset`.
    // To put that diamond on the class quatrefoil (out along +direction), the offset
    // must point the opposite way: -direction * radius.
    return { x: -(dx / len) * ASC_RADIUS, y: -(dy / len) * ASC_RADIUS };
  }

  // Per-class node overrides: GGG swaps some nodes for a class-specific variant
  // (e.g. the Witch sees the generic "Spell Damage" as "Spell and Minion
  // Damage"). Keyed by the base node's graph id -> the override node's, per class.
  const overrideByClass = new Map<number, Record<number, number>>();

  for (const row of ClassOverrides) {
    const base = PassiveSkills[row.SkillToOverride]?.PassiveSkillGraphId;
    const target = PassiveSkills[row.Override]?.PassiveSkillGraphId;

    // GGG keeps overrides for nodes it has since taken off the tree; skip those.
    if (base == null || target == null || !nodes[base]) {
      continue;
    }

    if (!overrideByClass.has(row.CharacterToOverrideFor)) {
      overrideByClass.set(row.CharacterToOverrideFor, {});
    }

    overrideByClass.get(row.CharacterToOverrideFor)![base] = target;
  }

  // Per-ascendancy node overrides: an ascendancy that replaces another (Abyssal
  // Lich -> Lich) reuses its nodes but swaps some for its own variant.
  const overrideByAscendancy = new Map<number, Record<number, number>>();

  for (const row of AscendancyOverrides) {
    const base = PassiveSkills[row.SkillToOverride]?.PassiveSkillGraphId;
    const target = PassiveSkills[row.Override]?.PassiveSkillGraphId;

    if (base == null || target == null || !nodes[base]) {
      continue;
    }

    if (!overrideByAscendancy.has(row.AscendancyToOverrideFor)) {
      overrideByAscendancy.set(row.AscendancyToOverrideFor, {});
    }

    overrideByAscendancy.get(row.AscendancyToOverrideFor)![base] = target;
  }

  const classes = realClassIndices.map((oldIndex, newIndex) => {
    const character = Characters[oldIndex]!;
    const offset = ascendancyOffset(newIndex);
    const ascendancies = [...Ascendancy.entries()]
      .filter(([, a]) => a.Character === oldIndex && isReleasedAscendancy(a))
      .map(([index, a]): ExportAscendancy => {
        const replaced = a.BaseAscendancy != null ? Ascendancy[a.BaseAscendancy] : undefined;
        const overridePairs = overrideByAscendancy.get(index);

        return {
          id: a.Id,
          name: a.Name!,
          offsetX: offset.x,
          offsetY: offset.y,
          ...(replaced ? { replaces: replaced.Id } : {}),
          ...(overridePairs ? { overridePairs } : {}),
        };
      });

    return {
      name: character.Name,
      integerId: character.IntegerId,
      base_str: character.BaseStrength,
      base_dex: character.BaseDexterity,
      base_int: character.BaseIntelligence,
      ascendancies,
      overridePairs: overrideByClass.get(oldIndex) ?? {},
    };
  });

  // Override target nodes aren't in the graph - they only supply display data
  // when a class or ascendancy override swaps them in at the base node's
  // position. Add them as data-only entries (no geometry) so the renderer can
  // resolve their fields.
  for (const pairs of [...overrideByClass.values(), ...overrideByAscendancy.values()]) {
    for (const target of Object.values(pairs)) {
      if (nodes[target]) {
        continue;
      }

      // A target is a PassiveSkills row's own graph id.
      const row = byGraphId.get(target)!;

      const recipe = recipes.get(rowIndex.get(row)!);

      nodes[target] = {
        skill: target,
        ...markedName(row.Name ?? ''),
        icon: row.Icon_DDSFile ?? '',
        ...markedStats(renderStats(row)),
        ...statFieldsOf(row),
        ...grantedSkillOf(row, SkillGems, BaseItemTypes),
        ...(recipe ? { recipe } : {}),
      };
    }
  }

  // A generic +attribute node shows "+N to any Attribute"; allocating it in-game forces Str/Dex/Int.
  // GGG's PassiveSkillOverrides table is empty in PoE2, so synthesise the three here.
  const skillOverrides: Record<number, Record<string, unknown>> = {};
  const anyAttribute = Object.values(nodes).find((node) => node.isGenericAttribute)?.stats?.[0] ?? '';
  const attributeValue = Number(anyAttribute.match(/\d+/)?.[0] ?? 5);
  const ATTRIBUTE_CHOICES = [
    { skill: 26297, key: 'strength', name: 'Strength', grant: 'grantedStrength', icon: 'plusstrength' },
    { skill: 14927, key: 'dexterity', name: 'Dexterity', grant: 'grantedDexterity', icon: 'plusdexterity' },
    { skill: 57022, key: 'intelligence', name: 'Intelligence', grant: 'grantedIntelligence', icon: 'plusintelligence' },
  ];

  for (const choice of ATTRIBUTE_CHOICES) {
    skillOverrides[choice.skill] = {
      id: `generic_attribute_${choice.key}`,
      skill: choice.skill,
      name: choice.name,
      icon: `Art/2DArt/SkillIcons/passives/${choice.icon}.dds`,
      [choice.grant]: attributeValue,
      stats: [`+${attributeValue} to ${choice.name}`],
      // Each has its own row, off the tree.
      ...statFieldsOf(byGraphId.get(choice.skill)!),
    };
  }

  /** A pick as a `skillOverrides` entry, the way GGG's export writes it. */
  function overrideOf(variant: PassiveSkillRow): Record<string, unknown> {
    const ascendancy = variant.Ascendancy != null ? Ascendancy[variant.Ascendancy] : undefined;

    return {
      ...(variant.Id ? { id: variant.Id } : {}),
      skill: variant.PassiveSkillGraphId,
      ...markedName(variant.Name ?? ''),
      icon: variant.Icon_DDSFile ?? '',
      ...(variant.IsNotable ? { isNotable: true } : {}),
      ...(ascendancy ? { ascendancyId: ascendancy.Id } : {}),
      ...markedStats(allStats(variant)),
      ...statFieldsOf(variant),
      ...grantedSkillOf(variant, SkillGems, BaseItemTypes),
      ...flavourOf(variant),
    };
  }

  // The options a passive adds to every attribute node (the Pathfinder's).
  const attributeUnlockers = Object.values(nodes)
    .filter((node) => node.statIds?.includes(EXTRA_ATTRIBUTE_OPTIONS_STAT))
    .map((node) => node.skill);

  const extraOptions = attributeUnlockers.length === 0 ? [] : [...variantsByType.values()].flat().filter((row) => row.Id?.startsWith(EXTRA_ATTRIBUTE_OPTION_ID));

  for (const option of extraOptions) {
    skillOverrides[option.PassiveSkillGraphId!] = overrideOf(option);
  }

  const extraAttributeOptions = extraOptions.map((option) => ({ effect: option.PassiveSkillGraphId!, unlockNodes: attributeUnlockers }));

  // A variant node's picks, keyed by skill id the way GGG's export keys them.
  for (const node of Object.values(nodes)) {
    // Every node was made from its row.
    for (const variant of variantsOf(byGraphId.get(node.skill)!)) {
      skillOverrides[variant.PassiveSkillGraphId!] = overrideOf(variant);
    }
  }

  // Both columns are keys into PassiveSkills, and every reward has a graph id: it is what a build lists it by.
  const graphIdAt = (index: number): number => PassiveSkills[index]!.PassiveSkillGraphId!;
  const questRewards = PassiveQuestRewards.map((reward): QuestReward => {
    const row = PassiveSkills[reward.PassiveSkill1]!;
    const skill = graphIdAt(reward.PassiveSkill1);

    return {
      skill,
      ...markedName(row.Name ?? ''),
      ...markedStats(allStats(row)),
      ...statFieldsOf(row),
      // The .psg places every reward, and no choice: it takes its reward's place.
      ...(reward.PassiveSkill2 !== null ? { choiceOf: graphIdAt(reward.PassiveSkill2) } : placeOf(psgById.get(skill)!)),
      icon: reward.Icon,
      unlockText: reward.UnlockText,
      description: reward.Description,
    };
  });

  const jewelPassives = Object.fromEntries(
    JewelOverrides.map(({ PassiveSkill }): [number, JewelPassive] => {
      const row = PassiveSkills[PassiveSkill]!;
      const skill = graphIdAt(PassiveSkill);

      return [skill, { skill, ...markedName(row.Name ?? ''), icon: row.Icon_DDSFile ?? '', ...markedStats(allStats(row)), ...statFieldsOf(row) }];
    }),
  );

  const jewelSlots = JewelSlots
    .map((s) => (s.Slot != null ? PassiveSkills[s.Slot]?.PassiveSkillGraphId : undefined))
    .filter((v): v is number => v != null);

  // Of the nodes on the tree: the override nodes appended above have no place.
  const placed = Object.values(nodes).filter((n): n is ExportNode & { x: number; y: number } => n.x !== undefined && n.y !== undefined);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  for (const n of placed) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x);
    maxY = Math.max(maxY, n.y);
  }

  // Level points: (maxLevel - 1) from ExperienceLevels. Weapon-set quest points: every campaign grant from
  // QuestStaticRewards; grants from optional content (fishing, logbook runes) are filtered out by id, as PoB does.
  const NON_CAMPAIGN_WEAPON_GRANT = /logbook|fish/i;
  const flagId = (index?: number | null): string => (index != null ? QuestFlags[index]?.Id ?? '' : '');
  const maxLevel = ExperienceLevels.reduce((max, row) => Math.max(max, row.Level ?? 0), 0);
  const maxWeaponSetPoints = QuestStaticRewards.reduce(
    (sum, row) => (NON_CAMPAIGN_WEAPON_GRANT.test(flagId(row.QuestFlag)) ? sum : sum + (row.WeaponPassives ?? 0)),
    0,
  );
  const maxBasicPoints = Math.max(0, maxLevel - 1) + maxWeaponSetPoints;

  return {
    tree: 'Default',
    classes,
    groups,
    nodes,
    edges,
    roots: psg.roots.map((root) => ({ id: root.id, curvature: root.curvature })),
    skillOverrides,
    extraAttributeOptions,
    jewelSlots,
    jewelRadii: await buildJewelRadii(source),
    questRewards,
    jewelPassives,
    min_x: Math.round(minX),
    min_y: Math.round(minY),
    max_x: Math.round(maxX),
    max_y: Math.round(maxY),
    maxBasicPoints,
    maxWeaponSetPoints,
  };
}
