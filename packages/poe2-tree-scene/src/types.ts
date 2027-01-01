/** The computed output: `Scene` and what it is made of, positioned and sized in world space, and its projection to the screen. */

import type { AscendancyDef, BuildAllocation, JewelInfo, JewelRadiusArt, NodeKind, Point, WeaponSet, WorldRect } from '@poe2-toolkit/tree-core';

// Graphics manifest (supplied separately, never loaded here)

/** One sprite's location: atlas id and its native pixel sub-rect. */
export interface SpriteFrame {
  atlas: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Maps every atlas key a scene names to a frame. Supplied by the renderer. */
export interface SpriteManifest {
  frames: Record<string, SpriteFrame>;
}

// Scene: world space

/** World-space output: everything a renderer needs. Feed it to {@link project} to get pixels. */
export interface Scene {
  nodes: PlacedNode[];
  connections: PlacedConnection[];
  /** Background patterns behind notables/keystones/masteries. */
  masteryEffects: PlacedEffect[];
  /** The circles of the jewels in allocated sockets, for those that have one. */
  jewelRadii: PlacedJewelRadius[];
  /** The passives quests grant, on the ring around the ascendancy: every one, taken or not. None in data without their places. */
  questRewards: PlacedQuestReward[];
  centre: CentreLayout;
  /** Extent of the whole tree, including the far-flung ascendancy discs. */
  bounds: WorldRect;
  /** Extent of the main tree only. Fit the initial view to this, not `bounds`. */
  mainBounds: WorldRect;
  /** On a scene of `buildAtlasScene`: what the screen of that tree has besides its nodes. Such a scene has no hub to draw. */
  atlas?: PlacedAtlas;
}

/** The background and the points counter of one of the Atlas' trees. */
export interface PlacedAtlas {
  /** tree-core's `AtlasTree.id`. */
  id: string;
  /** The picture behind the tree: its centre, and the width and height it is drawn at. */
  background: { x: number; y: number; size: number };
  /** The points counter: its centre, its size, and the two numbers it shows, "0/75": the points spent, where the game has those earned. */
  counter: { x: number; y: number; width: number; height: number; used: number; max: number };
}

export interface PlacedNode {
  /** Skill id (matches {@link TreeNode.skill}). */
  skill: number;
  x: number;
  y: number;
  kind: NodeKind;
  /** Skill-icon atlas key. */
  icon: string;
  /** World diameter of the skill icon. */
  iconSize: number;
  /** World diameter of the overlay frame (0 = none, e.g. masteries). */
  frameSize: number;
  /** Hit-test radius: half the larger of icon/frame. */
  radius: number;
  allocated: boolean;
  /** Absent = shared/basic node, active in every weapon set. */
  weaponSet?: WeaponSet;
  /** Owning ascendancy id. */
  ascendancy?: string;
  /** Jewel socketed into this node (sockets only). */
  jewel?: JewelInfo;
  /**
   * On an allocated node of the Atlas with a choice: the number of its option, from 1, which the game draws over the
   * icon, and the world diameter of the number's sprite.
   */
  option?: { number: number; size: number };
  /** On the root of one of the Atlas' trees: the tree's id, by which it has a sprite of its own. {@link nodeAt} does not hit it. */
  atlasRoot?: string;
}

export interface PlacedConnection {
  /** Skill id of the first endpoint. */
  from: number;
  /** Skill id of the second endpoint. */
  to: number;
  kind: 'line' | 'arc';
  /** World position of `from`. */
  a: Point;
  /** World position of `to`. */
  b: Point;
  /** Both endpoints allocated. */
  active: boolean;
  /** Absent = basic/shared. */
  weaponSet?: WeaponSet;
  ascendancy?: string;
  /**
   * Arc only: centre, radius, the orbit it follows, and the sweep from `startAngle` to `endAngle`. Angles are
   * `atan2(y - cy, x - cx)` in radians, growing toward +y (down on screen). `clockwise` is true when the short way runs
   * toward smaller angles: clockwise with y up, counter-clockwise on screen, so it is the `anticlockwise` flag of a
   * canvas or Pixi `arc()` call as it stands.
   */
  arc?: { cx: number; cy: number; radius: number; startAngle: number; endAngle: number; clockwise: boolean; orbit: number };
}

/** A background pattern placed behind a notable/keystone/mastery. */
export interface PlacedEffect {
  /** Node the pattern belongs to. */
  skill: number;
  x: number;
  y: number;
  /** World diameter. */
  size: number;
  /** Atlas key of the pattern sprite. */
  patternKey: string;
  /** The mastery's group has an allocated node. */
  active: boolean;
}

/** The circle a socketed jewel draws. */
export interface PlacedJewelRadius {
  /** The socket the jewel is in. */
  skill: number;
  /** The centre: the socket, or the keystone the jewel names (From Nothing). */
  x: number;
  y: number;
  /** World radius of the outer edge. */
  radius: number;
  /** World radius of a ring's inner edge; absent on a full circle. */
  innerRadius?: number;
  /** The nodes inside, edges included: neither the one in the centre, nor masteries and ascendancy nodes. */
  nodes: number[];
  /** Names of the sprites it is drawn with. */
  art: JewelRadiusArt;
}

/** A quest's passive on the ring around the ascendancy. No node: a build takes it with tree-core's `toggleQuestReward`. */
export interface PlacedQuestReward {
  /** The reward's skill id, also where a choice of it is picked. */
  skill: number;
  x: number;
  y: number;
  /** The icon to draw, a UI sprite name: the picked choice's, else the reward's. */
  icon: string;
  /** World diameter of the icon. */
  iconSize: number;
  /** World diameter of the frame, which is a disc: it goes under the icon. */
  frameSize: number;
  /** Hit-test radius: half the frame. */
  radius: number;
  taken: boolean;
  /** The player picks one of its effects: it has a frame of its own. */
  hasChoices: boolean;
  /** Skill id of the picked choice. */
  picked?: number;
  /** The picked choice's number, where the icon does not tell which it is: the game draws it over the icon. */
  number?: number;
  /** World diameter of the number's sprite. */
  numberSize: number;
}

/** Hub layout, all derived from the data. */
export interface CentreLayout {
  centre: Point;
  /** Radius of the central opening. */
  innerRadius: number;
  /** World radii of the three hub layers (equal to native width, the 2x draw rule is folded in). */
  ring: { artRadius: number; activeRadius: number; frameRadius: number };
  /**
   * The ornate frame as it shows, for drawing the hub without its art. The `ring` radii are the half extent of the
   * layer sprites, transparent margin included, so no edge on screen sits there.
   */
  rim: HubRim;
  classes: ClassAnchor[];
  ascendancies: AscendancyDef[];
}

/** The visible ornate frame around the class portrait. */
export interface HubRim {
  /** Inner edge of the frame's band. */
  inner: number;
  /** Outer edge of the band. Between the class starts, the tree begins past it. */
  outer: number;
  /** How far the socket at each class start ({@link ClassAnchor.startAngle}) reaches out. */
  socketReach: number;
  /** Half the angle a socket covers, radians. */
  socketHalfAngle: number;
}

/** Where a class sits on the hub rim and how its gold ring rotates onto it. */
export interface ClassAnchor {
  /** Matches {@link ClassDef.id}. */
  classId: number;
  name: string;
  startNode: number;
  /** Radians, direction centre -> start node. */
  startAngle: number;
  /** Radians to rotate the active ring onto this class: `π/2 + atan2(dy, dx)`. */
  ringRotation: number;
}

// Input

export interface SceneOptions {
  /** Omit for an unallocated tree. */
  allocation?: BuildAllocation;
}

// Projection: world -> screen

/** `screen = world * scale + (tx, ty)`. */
export interface Viewport {
  tx: number;
  ty: number;
  scale: number;
}

/** A {@link Scene} projected to screen pixels and culled to the viewport. */
export interface ScreenScene {
  /** Viewport scale, for line widths / LOD. */
  scale: number;
  nodes: ScreenNode[];
  connections: ScreenConnection[];
  masteryEffects: ScreenEffect[];
  jewelRadii: ScreenJewelRadius[];
  questRewards: ScreenQuestReward[];
  /** {@link Scene.atlas} in screen pixels, never culled. */
  atlas?: PlacedAtlas;
}

/** A {@link PlacedNode} in screen pixels. */
export interface ScreenNode {
  skill: number;
  x: number;
  y: number;
  kind: NodeKind;
  icon: string;
  iconSize: number;
  frameSize: number;
  radius: number;
  allocated: boolean;
  weaponSet?: WeaponSet;
  jewel?: JewelInfo;
  option?: { number: number; size: number };
  atlasRoot?: string;
}

/** A {@link PlacedConnection} in screen pixels. */
export interface ScreenConnection {
  from: number;
  to: number;
  kind: 'line' | 'arc';
  a: Point;
  b: Point;
  active: boolean;
  weaponSet?: WeaponSet;
  /** Arc only; angles are unchanged by uniform scale. */
  arc?: { cx: number; cy: number; radius: number; startAngle: number; endAngle: number; clockwise: boolean; orbit: number };
}

/** A {@link PlacedEffect} in screen pixels. */
export interface ScreenEffect {
  skill: number;
  x: number;
  y: number;
  size: number;
  patternKey: string;
  active: boolean;
}

/** A {@link PlacedJewelRadius} in screen pixels. */
export type ScreenJewelRadius = PlacedJewelRadius;

/** A {@link PlacedQuestReward} in screen pixels. */
export type ScreenQuestReward = PlacedQuestReward;
