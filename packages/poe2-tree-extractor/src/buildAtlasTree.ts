/** Builds the Atlas passive tree ("Atlas Skills") from GGPK tables and its own `.psg` graph, in the shape the character's tree has. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { markedName, markedStats } from '@poe2-toolkit/tree-core';

import { assertRequiredRows } from './assertRequiredRows.js';
import type { ExportEdge, ExportGroup, ExportNode, ExportRoot } from './buildTree.js';
import { extentOf, groupsOf, linkNodes, placeOf, readPsg } from './graph.js';
import { BASE_STATS_PATH, flavourOf, passiveText, readStatIndex } from './passiveText.js';
import type { PassiveSkillRow, PassiveText, StatRow } from './passiveText.js';

/** The row of `PassiveSkillTrees`. Also what the general tree goes by: no row of `AtlasPassiveSkillSubTrees` stands for it. */
const ATLAS_TREE = 'Atlas';

/** From the base file up, each the one before it `include`s. */
const ATLAS_STATS_PATHS = [
  BASE_STATS_PATH,
  'data/statdescriptions/map_stat_descriptions.csd',
  'data/statdescriptions/atlas_stat_descriptions.csd',
];
/** What the options of a node are worded by: shorter lines, and some stats left out. */
const OPTION_STATS_PATHS = [...ATLAS_STATS_PATHS, 'data/statdescriptions/atlas_variant_stat_descriptions.csd'];

/** `PassiveSkillTreeNodeFrameArt` row of the general tree's root. */
const GENERAL_ROOT_ART = 'AtlasStart';

/**
 * How the general tree's background and counter are placed. No table says so, as `AtlasPassiveSkillSubTrees` does for
 * the others: measured on the game's screen, patch 1.0.1.2.3.
 */
const GENERAL_ART = {
  background: 'Art/2DArt/UIImages/InGame/AtlasScreen/PrecursorTheme/AtlasMainTreeBG2',
  backgroundSize: 5985,
  backgroundOffset: { x: 0, y: -2364 },
  counterOffset: { x: 0, y: 230 },
};
/** The size of the other trees' backgrounds, measured too: 4.5 units to a pixel. */
const SUB_TREE_BACKGROUND_SIZE = 2700;

interface FrameArtRow { Id: string; Normal: string }
interface TreeRow { Id: string; PassiveSkillGraph: string }
interface SubTreeRow {
  Id: string;
  UI_Image: string;
  UI_Background: string;
  IllustrationX: number;
  IllustrationY: number;
  CounterX: number;
  CounterY: number;
}
interface ClientStringRow { Text: string }
interface VariantRow { Type: number | null; Variant: number | null }

/** A node of the Atlas tree: the character tree's shape, less what only that tree has (ascendancies, sockets, masteries). */
export interface AtlasNode extends ExportNode {
  /** The tree the node is on, {@link AtlasSubTree.id}. */
  atlasTree: string;
  /**
   * What the game's data says the node requires: "Requires defeating Atziri in the Temple". For information: whether the
   * game refuses the node without it is not known.
   */
  requirement?: string;
}

/** One of the trees the Atlas Skills are made of. No edge leads from one to another, and each has points of its own. */
export interface AtlasSubTree {
  /** `Atlas`, the general tree, or the game's id of the mechanic's: `Breach`, `Incursion` (the game shows "Temple"). */
  id: string;
  /** Skill id of the node its paths start at. It costs no point. */
  root: number;
  /** The most points the tree takes: its nodes less the root and the free ones. */
  maxPoints: number;
  /** What the tree is drawn with. Places and sizes are in the units of the nodes' coordinates. */
  art: {
    /** UI sprite name of the root. */
    root: string;
    /** UI sprite name of the picture behind the tree. */
    background: string;
    /** The width and height `background` is drawn at. */
    backgroundSize: number;
    /** The centre of `background`, from the root. */
    backgroundOffset: { x: number; y: number };
    /** The centre of the points counter, from the root. */
    counterOffset: { x: number; y: number };
  };
}

/** The Atlas tree, readable by tree-core's `normalizeGggTree` as the character's: it has no classes and no jewel sockets. */
export interface AtlasTreeExport {
  tree: string;
  /** In the order the game lists them: the general tree, then the mechanics'. */
  atlasTrees: AtlasSubTree[];
  classes: never[];
  groups: Record<number, ExportGroup>;
  nodes: Record<number, AtlasNode>;
  edges: ExportEdge[];
  roots: ExportRoot[];
  /** The options of the nodes that have a choice, by skill id. */
  skillOverrides: Record<number, Record<string, unknown>>;
  jewelSlots: never[];
  /** The extent of the nodes, all trees together. */
  min_x: number;
  min_y: number;
  max_x: number;
  max_y: number;
}

export async function buildAtlasTree(source: GgpkSource): Promise<AtlasTreeExport> {
  const trees = assertRequiredRows<TreeRow>(await source.table('PassiveSkillTrees'), 'PassiveSkillTrees', ['Id', 'PassiveSkillGraph']);
  const subTrees = assertRequiredRows<SubTreeRow>(
    await source.table('AtlasPassiveSkillSubTrees'), 'AtlasPassiveSkillSubTrees',
    ['Id', 'UI_Image', 'UI_Background', 'IllustrationX', 'IllustrationY', 'CounterX', 'CounterY'],
  );
  const passives = assertRequiredRows<PassiveSkillRow>(
    await source.table('PassiveSkills'), 'PassiveSkills', ['Id', 'Name', 'Icon_DDSFile', 'AtlasSubTree', 'IsRootOfAtlasTree', 'IsFree', 'VariantType', 'Requirement'],
  );
  const clientStrings = (await source.table('ClientStrings')) as unknown as ClientStringRow[];
  const variants = (await source.table('PassiveSkillVariants')) as unknown as VariantRow[];
  const stats = (await source.table('Stats')) as StatRow[];
  const frameArt = assertRequiredRows<FrameArtRow>(await source.table('PassiveSkillTreeNodeFrameArt'), 'PassiveSkillTreeNodeFrameArt', ['Id', 'Normal']);
  const generalRoot = frameArt.find(({ Id }) => Id === GENERAL_ROOT_ART)?.Normal;

  if (!generalRoot) {
    throw new Error(`PassiveSkillTreeNodeFrameArt has no "${GENERAL_ROOT_ART}" row`);
  }

  const graph = trees.find(({ Id }) => Id === ATLAS_TREE)?.PassiveSkillGraph;

  if (!graph) {
    throw new Error(`PassiveSkillTrees has no "${ATLAS_TREE}" row`);
  }

  const psg = await readPsg(source, `${graph.toLowerCase()}.psg`);
  const nodeText = passiveText(stats, await readStatIndex(source, ATLAS_STATS_PATHS));
  const optionText = passiveText(stats, await readStatIndex(source, OPTION_STATS_PATHS));
  const rowOf = new Map(passives.map((row) => [row.PassiveSkillGraphId, row]));
  const { adjacency, edges } = linkNodes(psg, new Set(psg.nodes.map((node) => node.skillId)));
  const nodes: Record<number, AtlasNode> = {};
  const skillOverrides: AtlasTreeExport['skillOverrides'] = {};

  for (const place of psg.nodes) {
    const row = rowOf.get(place.skillId);

    if (!row) {
      throw new Error(`PassiveSkills has no row for node ${place.skillId} of the Atlas tree`);
    }

    // A key into PassiveSkills, whose every option has a graph id: it is what a build stores the pick by.
    const options = variants
      .filter(({ Type, Variant }) => row.VariantType != null && Type === row.VariantType && Variant !== null)
      .map(({ Variant }) => passives[Variant!]!);

    for (const option of options) {
      skillOverrides[option.PassiveSkillGraphId!] = { id: option.Id, ...shown(option, optionText) };
    }

    nodes[place.skillId] = {
      ...shown(row, nodeText),
      group: place.group,
      orbit: place.orbit,
      orbitIndex: place.orbitIndex,
      ...placeOf(psg, place),
      // Every node is linked: a tree is walked from its root.
      out: [...adjacency.get(place.skillId)!],
      in: [],
      stringId: row.Id!,
      ...(row.IsNotable ? { isNotable: true } : {}),
      ...(row.IsKeystone ? { isKeystone: true } : {}),
      ...(row.IsFree ? { isFreeAllocate: true } : {}),
      ...(options.length
        ? {
          isMultipleChoiceVariant: true,
          variantEffects: options.map((option) => {
            const { stats: lines, statsMarkup, statIds, statValues } = shown(option, optionText);

            return {
              effect: option.PassiveSkillGraphId!,
              stats: lines,
              ...(statsMarkup ? { statsMarkup } : {}),
              ...(statIds ? { statIds, statValues: statValues! } : {}),
            };
          }),
        }
        : {}),
      atlasTree: row.AtlasSubTree != null ? subTrees[row.AtlasSubTree]!.Id : ATLAS_TREE,
      ...(row.Requirement != null ? { requirement: clientStrings[row.Requirement]!.Text } : {}),
    };
  }

  /** A tree's root and points, from its nodes. */
  const treeOf = (id: string, art: AtlasSubTree['art']): AtlasSubTree => {
    const own = Object.values(nodes).filter((node) => node.atlasTree === id);
    const roots = own.filter((node) => rowOf.get(node.skill)!.IsRootOfAtlasTree);

    if (roots.length !== 1) {
      throw new Error(`the Atlas tree "${id}" has ${roots.length} roots, expected 1`);
    }

    return { id, root: roots[0]!.skill, maxPoints: own.filter((node) => !node.isFreeAllocate).length - 1, art };
  };

  return {
    tree: ATLAS_TREE,
    atlasTrees: [
      treeOf(ATLAS_TREE, { root: generalRoot, ...GENERAL_ART }),
      ...subTrees.map((row) => treeOf(row.Id, {
        root: row.UI_Image,
        background: row.UI_Background,
        backgroundSize: SUB_TREE_BACKGROUND_SIZE,
        backgroundOffset: { x: row.IllustrationX, y: row.IllustrationY },
        counterOffset: { x: row.CounterX, y: row.CounterY },
      })),
    ],
    classes: [],
    groups: groupsOf(psg, nodes),
    nodes,
    edges,
    roots: psg.roots.map(({ id, curvature }) => ({ id, curvature })),
    skillOverrides,
    jewelSlots: [],
    ...extentOf(Object.values(nodes)),
  };
}

/** What a row shows, as a node or as an option of one. Its columns are checked when the table is read. */
function shown(row: PassiveSkillRow, { renderStats, statFieldsOf }: PassiveText): ExportNode {
  return {
    skill: row.PassiveSkillGraphId!,
    ...markedName(row.Name!),
    icon: row.Icon_DDSFile!,
    ...markedStats(renderStats(row)),
    ...statFieldsOf(row),
    ...flavourOf(row),
  };
}
