/** The art of the Atlas tree: its icons, frames and the parts of its screen as sprite atlases, its backgrounds as pictures of their own. */

import { encodePng } from '@poe2-toolkit/ggpk';

import { packAtlas } from './atlas.js';
import type { PackedAtlas } from './atlas.js';
import type { AtlasTreeExport } from './buildAtlasTree.js';
import { connectionSprites } from './connectionSprites.js';
import { iconSprites, NODE_FRAMES, PICK_NUMBER, uiSprites, variantOf } from './sprites.js';
import type { GraphicsSource, NodeFrameArtRow, UIArtRow, WantedIcon, WantedSprite } from './sprites.js';

/** Row of `PassiveSkillTreeUIArt`. */
const ATLAS_UI_ART = 'Atlas';

const SCREEN = 'Art/2DArt/UIImages/InGame/AtlasScreen/';
const PANEL = 'Art/2DArt/UIImages/InGame/WorldMap/';

/** The stone behind every tree, laid side by side. */
const TILE = `${SCREEN}PrecursorTheme/AtlasBGTile`;
/** The trees whose button in the panel is not `MapButton<id>`. */
const PANEL_BUTTONS: Readonly<Record<string, string>> = { Atlas: 'AtlasButtonMain', Abyss: 'MapButtonAbyssHub' };
/** The parts of the screen no table names. */
const SCREEN_SPRITES: readonly WantedSprite[] = [
  { key: 'atlasCounter', path: `${SCREEN}AtlasPassivePointBackground` },
  { key: 'atlasAreaLevel', path: `${SCREEN}AtlasNodeRestrictionsBg` },
  { key: 'atlasPanelTop', path: `${PANEL}AtlasButtonsBgTop` },
  { key: 'atlasPanelMiddle', path: `${PANEL}AtlasButtonsBgMiddle` },
  { key: 'atlasPanelBottom', path: `${PANEL}AtlasButtonsBgBottom` },
];

export interface AtlasTreeGraphics {
  atlases: {
    /** Skill icons, `<variant>Active:<icon>` as on the character's tree. An option's is packed as its node's kind. */
    skills: PackedAtlas;
    /** Node frames under the keys of the character's tree, and the root of each tree, `atlasRoot:<tree id>`. */
    frame: PackedAtlas;
    /** The points counter, the strip behind a node's area level, the panel that switches the trees and its buttons, `atlasPanel:<tree id>`, and the number of a picked option, `atlasOption:1`. */
    ui: PackedAtlas;
    /** A cut across each line between nodes, unlit and lit: `LineConnectorNormal`, `Orbit3Active`. Four pixels long, as a line is the same all along. */
    lines: PackedAtlas;
  };
  /** PNG of each tree's background by the tree's id, and of the stone behind them all, `tile`. */
  backgrounds: Record<string, Buffer>;
  /** Icons packed, and those the source cannot serve. Everything else is a fixed set: a part of it missing throws. */
  report: { skills: { packed: number; missing: number } };
}

/** @throws when the source lacks a frame, a background or a part of the screen. */
export async function buildAtlasTreeGraphics(source: GraphicsSource, tree: AtlasTreeExport): Promise<AtlasTreeGraphics> {
  const uiArt = await atlasUiArt(source);
  const icons = await iconSprites(source, wantedIcons(tree));
  const frames = await allSprites(source, [
    ...await nodeFrames(source, uiArt),
    ...tree.atlasTrees.map(({ id, art }) => ({ key: `atlasRoot:${id}`, path: art.root })),
  ]);
  const ui = await allSprites(source, [
    ...SCREEN_SPRITES,
    ...tree.atlasTrees.map(({ id }) => ({ key: `atlasPanel:${id}`, path: `${PANEL}${PANEL_BUTTONS[id] ?? `MapButton${id}`}` })),
    ...optionNumbers(tree),
  ]);
  const lines = await connectionSprites(source, uiArt.Connection!);
  const backgrounds = await allSprites(source, [
    ...tree.atlasTrees.map(({ id, art }) => ({ key: id, path: art.background })),
    { key: 'tile', path: TILE },
  ]);

  return {
    atlases: { skills: packAtlas(icons.sprites), frame: packAtlas(frames), ui: packAtlas(ui), lines: packAtlas(lines) },
    backgrounds: Object.fromEntries(backgrounds.map(({ key, width, height, rgba }) => [key, encodePng(width, height, rgba)])),
    report: { skills: { packed: icons.sprites.length, missing: icons.missing } },
  };
}

/** Each icon once per kind of node it is drawn as: the nodes' own and their options'. A root is drawn by its own sprite. */
function wantedIcons(tree: AtlasTreeExport): WantedIcon[] {
  const roots = new Set(tree.atlasTrees.map(({ root }) => root));
  const wanted = new Map<string, WantedIcon>();

  for (const node of Object.values(tree.nodes).filter(({ skill }) => !roots.has(skill))) {
    // Null for a mastery or an ascendancy's start alone, which this tree has none of.
    const variant = variantOf(node)!;
    const options = (node.variantEffects ?? []).map(({ effect }) => tree.skillOverrides[effect]!['icon'] as string);

    for (const icon of [node.icon, ...options]) {
      wanted.set(`${variant}:${icon}`, { variant, icon });
    }
  }

  return [...wanted.values()];
}

/** The numbers up to the most options a node has. */
function optionNumbers(tree: AtlasTreeExport): WantedSprite[] {
  const most = Math.max(...Object.values(tree.nodes).map(({ variantEffects }) => variantEffects?.length ?? 0));

  return Array.from({ length: most }, (_, index) => ({ key: `atlasOption:${index + 1}`, path: `${PICK_NUMBER}${index + 1}` }));
}

/** The `Atlas` row of `PassiveSkillTreeUIArt`, which points at the art of the nodes and lines. */
async function atlasUiArt(source: GraphicsSource): Promise<UIArtRow> {
  const uiArt = (await source.table('PassiveSkillTreeUIArt')) as UIArtRow[];
  const row = uiArt.find(({ Id }) => Id === ATLAS_UI_ART);

  if (!row) {
    throw new Error(`PassiveSkillTreeUIArt has no "${ATLAS_UI_ART}" row`);
  }

  return row;
}

/** The node frames of `row`. It has none for a jewel socket. */
async function nodeFrames(source: GraphicsSource, row: UIArtRow): Promise<WantedSprite[]> {
  const frameArt = (await source.table('PassiveSkillTreeNodeFrameArt')) as NodeFrameArtRow[];

  return NODE_FRAMES.flatMap(({ column, keys }) => {
    const art = row[column];

    return art == null ? [] : keys.map(([state, key]) => ({ key, path: frameArt[art]![state]! }));
  });
}

async function allSprites(source: GraphicsSource, wanted: readonly WantedSprite[]): Promise<Awaited<ReturnType<typeof uiSprites>>['sprites']> {
  const { sprites, missing } = await uiSprites(source, wanted);

  if (missing > 0) {
    const got = new Set(sprites.map(({ key }) => key));

    throw new Error(`the Atlas tree's art is not all there: ${wanted.filter(({ key }) => !got.has(key)).map(({ path }) => path).join(', ')}`);
  }

  return sprites;
}
