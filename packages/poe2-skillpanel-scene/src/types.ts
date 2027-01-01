/**
 * What skillpanel-scene reads of the extractors' data, spelled out here so the package depends on none of them:
 * skillpanel-extractor's `SkillPanelData` and gem-extractor's `GemData` fit these shapes (a test keeps them so). And the
 * scene it gives.
 */

import type { CoreGem, GemCoreData, LimitedGem, SkillInstance, SkillSource, SupportCapacity, SupportCharacter, SupportProblem } from '@poe2-toolkit/gem-core';

/** A place in the window's reference pixels. */
export interface PanelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanelPoint {
  x: number;
  y: number;
}

/** A piece of art in its box: a UIImages sprite name, or a DDS path (a gem's icon and item art). */
export interface PanelPiece extends PanelBox {
  image: string;
  /** The circle it shows through, where it is larger than its socket: draw nothing of it outside. */
  hole?: PanelBox;
}

/** A button's art, by its state. */
export interface PanelButton {
  normal: string;
  hover: string;
  pressed: string;
}

interface LayoutRing {
  image: string;
  width: number;
  height: number;
}

/** A row's sockets, every place a centre from the row's top left. */
export interface PanelLayoutSockets {
  skill: PanelPoint;
  ring: LayoutRing;
  gemArt: number;
  plate: number;
  supports: readonly PanelPoint[];
  supportRing: LayoutRing;
  supportRingTop: string;
  /** A meta gem's rings, in the others' places. */
  meta: { ring: string; supportRing: string; supportRingTop: string };
  supportArt: number;
  supportHole: number;
}

/** skillpanel-extractor's data: the window. */
export interface PanelLayout {
  width: number;
  height: number;
  background: PanelPiece;
  frame: PanelPiece;
  titleBar: PanelPiece;
  close: PanelPiece & { hover: string; pressed: string };
  title: PanelPoint;
  capacity: readonly PanelPoint[];
  viewport: PanelBox;
  rows: { x: number; y: number; gap: number };
  row: {
    width: number;
    expanded: { image: string; height: number };
    collapsed: { image: string; height: number };
    commands: { images: readonly string[]; height: number; sockets: { image: string; height: number } };
    toggle: PanelBox & { collapse: PanelButton; expand: PanelButton };
    icon: PanelBox & { frame: PanelPiece; active: PanelPiece; buff: PanelPiece; warning: PanelPiece };
    name: PanelPoint;
    level: { label: PanelPoint; value: PanelPoint };
    stat: PanelPiece & { text: PanelPoint; arrow: PanelPiece; minus: PanelPiece; plus: PanelPiece; weaponSets: Readonly<Record<1 | 2 | 3, PanelPiece>> };
    effect: PanelPiece & { icon: PanelPiece };
  };
  command: { icon: PanelBox & { frame: PanelPiece }; crown: PanelPiece; name: PanelPoint; stat: PanelBox & { text: PanelPoint } };
  sockets: { expanded: PanelLayoutSockets; collapsed: PanelLayoutSockets };
  granted: Readonly<Record<SkillSource, string>>;
  carried: { size: number; supports: readonly PanelPoint[] };
  scrollbar: PanelBox & { track: string; thumb: string };
}

/** A gem, as gem-extractor gives it: gem-core's, with its name and its art. */
export interface PanelGem extends CoreGem, Partial<Pick<LimitedGem, 'minLevel' | 'maxLevel'>> {
  name: string;
  /** The skill's icon, a DDS path. */
  icon: string | null;
  /** The gem as an item, a DDS path: what a socket shows. */
  itemArt: string | null;
  /** What a lineage support shows in a socket in its item art's place: two sprite names. */
  socketArt: { backing: string; item: string } | null;
}

/** The data a scene is built from. */
export interface SkillPanelSceneData extends GemCoreData {
  layout: PanelLayout;
  gems: Readonly<Record<string, PanelGem>>;
}

/** A command of a minion skill ("Command: Gas Arrow"), a band of its row. */
export interface PanelCommand {
  name: string;
  /** Its icon, a DDS path. */
  icon: string | null;
  /** The text of its stat box; none shown where unset. */
  stat?: string;
}

/** A skill of the character as the window shows it: gem-core's, and what only the app knows of it. */
export interface PanelSkill {
  skill: SkillInstance;
  /** Its row is one line. */
  collapsed?: boolean;
  /** A persistent skill that is on. */
  active?: boolean;
  /** The weapon set it is used with. */
  weaponSet?: 1 | 2 | 3;
  /** A text of the app's own for its stat box, empty without one: the toolkit computes no damage. */
  stat?: string;
  /** The number of its minions, in the stat box between a minus and a plus, in the text's place. */
  minions?: number;
  commands?: readonly PanelCommand[];
  /** The red mark on its icon, whatever the app warns of. */
  warning?: boolean;
  /** The button of its skill effect at the row's end. */
  effect?: boolean;
}

/** A slot with no skill in it: its row, with nothing but its button and the ring of its socket. */
export interface EmptySlot {
  skill: null;
  collapsed?: boolean;
}

/** A slot of the window. */
export type PanelSlot = PanelSkill | EmptySlot;

export interface SceneOptions {
  /** The character: its limits of supports are checked and its capacity counted. Without it only each skill's own rules are. */
  character?: SupportCharacter;
  /** The skills that are no gem of the character's own can be moved too (gem-core's `SkillMoveOptions`), so their rows have something to carry. */
  moveGranted?: boolean;
}

/** A text and where it goes: `at` is its left end or its middle, at its middle height. */
export interface SceneText {
  text: string;
  at: PanelPoint;
  align: 'left' | 'middle';
  /** On a skill's or a command's name: the width it has, before the place of the level. The game breaks a longer one into two lines. */
  width?: number;
}

/** A support socket as drawn. */
export interface SceneSupportSocket extends PanelBox {
  /** Its place among the skill's sockets: what gem-core's functions take. */
  index: number;
  /** The support's key (a skill gem's in a meta gem), or `null` for an empty socket. */
  support: string | null;
  /** It holds a skill gem, not a support: a meta gem's socket. */
  skill: boolean;
  /** Its name, the key where the data lacks it; `null` for an empty socket. */
  label: string | null;
  /** What to draw, in order: the ring, the support's art, the ring over it. */
  pieces: PanelPiece[];
  /** The support on the pointer while it is moved: its art round the point (0, 0). */
  carried: PanelPiece[];
  /** Why the support should not be there (gem-core's `characterSupportProblem`), or `null`. */
  problem: SupportProblem | null;
}

/** The box at a row's end: the skill's stat, or its minions. */
export interface SceneStat extends PanelPiece {
  text: SceneText | null;
  arrow: PanelPiece;
  weaponSet: PanelPiece | null;
  /** The buttons that change the number of minions, white art to tint; `null` where the box shows a text. */
  minions: { minus: PanelPiece; plus: PanelPiece } | null;
}

export interface SceneCommand extends PanelBox {
  icon: PanelPiece | null;
  frame: PanelPiece;
  crown: PanelPiece;
  name: SceneText;
  /** Its stat box, which has no art: a black box with a thin gold border. */
  stat: PanelBox & { text: SceneText | null };
}

/** A row of the window. Its places are the scrolled content's, from the viewport's top left before any scroll. */
export interface SceneRow extends PanelBox {
  /** Its place among the slots given. */
  index: number;
  /** The skill in it, or `null` for an empty slot. */
  skill: SkillInstance | null;
  /** The skill is a meta gem, whose sockets take skills too. */
  meta: boolean;
  /** The skill's name, on a collapsed row too; `null` for an empty slot. */
  label: string | null;
  collapsed: boolean;
  /** The row's own art, one piece, or three and more with commands. */
  bands: PanelPiece[];
  /** The button that collapses it, or expands it. */
  toggle: PanelBox & { art: PanelButton };
  /** The skill's icon, what goes over it with it; empty for a gem the data lacks but for its frame. */
  icon: PanelBox & { pieces: PanelPiece[] };
  /** The skill's name; `null` on a collapsed row, as its level. */
  name: SceneText | null;
  /** `null` too for a skill given without one. */
  level: {
    label: SceneText;
    value: SceneText;
    /** Whether something changes the skill's own level (corruption, the character's modifiers): the game draws the number in blue. */
    changed: boolean;
  } | null;
  /** `null` for an empty slot. */
  stat: SceneStat | null;
  effect: { pieces: PanelPiece[] } | null;
  /** The skill's own socket: what to draw, in order. */
  socket: PanelBox & { pieces: PanelPiece[] };
  /** The skill on the pointer while it is moved, its supports beside it: their art round the point (0, 0). Empty for a skill that is no gem of the character's own, which does not move but with `moveGranted`: then its plate. */
  carried: PanelPiece[];
  supports: SceneSupportSocket[];
  /** None on a collapsed row. */
  commands: SceneCommand[];
}

/** The skills window, every box in its reference pixels: draw it at any size by scaling every box alike. */
export interface SkillPanelScene {
  width: number;
  height: number;
  /** Drawn first, and wider than the window: cut it at the window's edges. */
  background: PanelPiece;
  /** Drawn over the rows, in this order. */
  frame: PanelPiece;
  titleBar: PanelPiece;
  close: PanelBox & { art: PanelButton };
  title: PanelPoint;
  /** Where the two lines of the "Support Gem Capacity" text go, and what they count; `counts` is `null` without a character. */
  capacity: { lines: readonly PanelPoint[]; counts: SupportCapacity | null };
  /** The part of the window the rows show through: cut them at its edges. */
  viewport: PanelBox;
  /** The height of all the rows, for a scroll. */
  contentHeight: number;
  rows: SceneRow[];
  scrollbar: PanelLayout['scrollbar'];
}
