/** `TreeData` and the types it is made of: the source shape, normalised from GGG's skill-tree export (node x/y are baked into the export), and a build's allocation on it. */

// Input: source tree data

export interface TreeData {
  /** Tree/patch version, e.g. "0_5". */
  version: string;
  constants: TreeConstants;
  /** Keyed by group id. */
  groups: Record<number, Group>;
  /** Keyed by skill id. */
  nodes: Record<number, TreeNode>;
  classes: ClassDef[];
  /** Skill ids that are jewel sockets. */
  jewelSlots: number[];
  /** The circles jewels draw on the tree, present only when tree-extractor gives them. Read them with {@link jewelRadius}. */
  jewelRadii?: JewelRadii;
  /**
   * The passives quests grant, present only when tree-extractor gives them. The game draws them on the ring around the
   * ascendancy; they are not among {@link TreeData.nodes}. Read what a build has of them with {@link questPassives}.
   */
  questRewards?: QuestReward[];
  /**
   * The passives a jewel puts in place of the tree's (Undying Hate's "One Conquered Notable Passive Skill becomes Ephemeral
   * Contact"), by skill id: not on the tree. Present only when tree-extractor gives them.
   */
  jewelPassives?: Record<number, JewelPassive>;
  bounds: WorldRect;
  /** Passive-point budget at the level cap, when the source carries it. Compare {@link pointUsage} against it. */
  points?: PointBudget;
  /** The trees the Atlas' passive tree is made of, in the game's order. Absent on the character's tree. */
  atlasTrees?: AtlasTree[];
}

/** One of the trees the Atlas Skills are made of. No edge leads from one to another, and each has points of its own. */
export interface AtlasTree {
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
    backgroundOffset: Point;
    /** The centre of the points counter, from the root. */
    counterOffset: Point;
  };
}

/** A passive a jewel puts in place of one of the tree's: a notable Undying Hate names. It is not on the tree. */
export interface JewelPassive {
  /** The skill id (PassiveSkillGraphId), which the jewel's mod has for a value. */
  skill: number;
  name: string;
  /** With the game's keyword links, only when it carries one. */
  nameMarkup?: string;
  /** The icon's DDS path; tree-extractor's `skills` atlas has it as a notable's. */
  icon: string;
  stats: string[];
  /** With the game's keyword links, only when a line carries one. */
  statsMarkup?: string[];
  /** The stats behind the lines, by the game's id, only when it has some. */
  statIds?: string[];
  /** What each of `statIds` is worth, raw, in the same order. Absent in data from before it. */
  statValues?: number[];
}

/**
 * A passive a quest grants, on the ring around the ascendancy. It has no connections and costs no point. A build lists
 * the ones it has among its allocated nodes, and the pick of a reward with a choice as that node's variant, as Path of
 * Building does.
 */
export interface QuestReward {
  /** The skill id (PassiveSkillGraphId), as Path of Building lists it. */
  skill: number;
  name: string;
  /** With the game's keyword links, only when it carries one. */
  nameMarkup?: string;
  /** Empty for a reward the player picks the effect of: its choices have the lines. */
  stats: string[];
  /** With the game's keyword links, only when a line carries one. */
  statsMarkup?: string[];
  /** The stats behind the lines, by the game's id, only when it has some. */
  statIds?: string[];
  /** What each of `statIds` is worth, raw, in the same order. Absent in data from before it. */
  statValues?: number[];
  /** The reward this is one choice of, by skill id. Absent on the reward itself. */
  choiceOf?: number;
  /** Its place on the ring, in tree coordinates. A choice has none: it takes its reward's. Absent in data from before it. */
  x?: number;
  y?: number;
  /** The icon, a UI sprite name (`Art/2DArt/UIImages/InGame/PassiveTree/BonusIcons/A1WolfHead`). Absent in data from before it. */
  icon?: string;
  /** Where it unlocks, the game's text: "Unlocked in Act 1". Absent in data from before it. */
  unlockText?: string;
  /** How to get it, the game's text: "Find Beira in Clearfell". Absent in data from before it. */
  description?: string;
}

/** A quest reward as a build has it, see {@link questPassives}. */
export interface QuestPassive {
  /** The reward's skill id, also where a choice of it is picked. */
  skill: number;
  reward: QuestReward;
  /** What the player picks one of, in the order the game numbers them: the first is 1. Empty for a reward without a choice. */
  choices: QuestReward[];
  taken: boolean;
  /** The picked one of `choices`. Absent on a reward not taken, without a choice, or taken with no pick known. */
  picked?: QuestReward;
}

/** The sizes a jewel's circle has, the jewel bases that have one by themselves, and the art it is drawn with. */
export interface JewelRadii {
  sizes: JewelRadiusSize[];
  /** The base's id -> {@link JewelRadiusSize.id}: a Time-Lost Ruby's `Metadata/Items/Jewels/JewelRadiusStr` is `Small`. */
  bases: Record<string, string>;
  /** Art sets by the game's id: `Default`, and one per conqueror of a timeless jewel (`Kalguuran`, `Abyss`, ...). */
  art: Record<string, JewelRadiusArt>;
}

/** One size, its radii in tree coordinates: the full circle's, and the two edges of the ring of that size. */
export interface JewelRadiusSize {
  id: string;
  /** As an item shows it: "Very Large". */
  name: string;
  radius: number;
  ringInner: number;
  ringOuter: number;
}

/** UI sprite names of one art set. The two of a pair lie over each other, turned apart. */
export interface JewelRadiusArt {
  /** The circle, its line at the sprite's edge and the haze inside it. */
  circles: [string, string];
  /** A ring's inner edge, the haze outside its line. */
  inverse: [string, string];
}

/** The circle a jewel draws, see {@link jewelRadius}. In tree coordinates. */
export interface JewelRadius {
  /** The outer edge. A node is inside up to and including this distance. */
  radius: number;
  /** A ring's inner edge (Controlled Metamorphosis); absent on a full circle. */
  innerRadius?: number;
  /** The keystone the circle is around instead of the socket (From Nothing), by skill id. */
  keystone?: number;
  art: JewelRadiusArt;
}

export interface PointBudget {
  /** Points spendable on the main tree, weapon-set points included. */
  basic: number;
  /** Points each weapon set can diverge by. */
  weaponSet: number;
}

export interface TreeConstants {
  /** Radius of the central opening. Missing in GGG's export, normalisation supplies it. */
  centreInnerRadius: number;
}

export interface Group {
  x: number;
  y: number;
  orbits: number[];
  /** Member skill ids. */
  nodes: number[];
}

export interface TreeNode {
  /** Canonical skill id (GGG `PassiveSkills.id`). */
  skill: number;
  /** Owning group id. */
  group: number;
  orbit: number;
  orbitIndex: number;
  x: number;
  y: number;
  /** GGG `in` + `out`, merged. */
  connections: NodeConnection[];
  /** The name as the player reads it: "Jewel Socket". */
  name: string;
  /** The name with the game's keyword links kept (`[Jewel] Socket`), present only when it carries one. */
  nameMarkup?: string;
  /** Atlas key, as tree-scene's `SpriteManifest` maps it. */
  icon: string;
  /** The stat lines as the player reads them. */
  stats: string[];
  /**
   * The same lines with the game's keyword links kept (`[Hit|Hits]`, `[Armour]`), for a tooltip that underlines the
   * word and opens its popup. Present only when a line carries one.
   */
  statsMarkup?: string[];
  /** The stats behind the lines by id (`"keystone_giants_blood"`), present only when tree-extractor gives them. */
  statIds?: string[];
  /** What each of `statIds` is worth, raw, in the same order: a stat that comes twice adds up. Present only when tree-extractor gives them. */
  statValues?: number[];
  /** The skill the node grants, by its gem's key in gem-extractor's data (`"Metadata/Items/Gems/SkillGemExsanguinate"`), present only when tree-extractor gives it. */
  grantedSkill?: string;

  // Kind flags; absence = plain small node.
  isNotable?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  /** Anointment-only sockets (Sinister ones), not part of the base tree and hidden from the render. */
  noRadius?: boolean;
  /** Mastery hub: a background pattern, not a connectable node. */
  isMastery?: boolean;
  /** Root node of an ascendancy panel. */
  isAscendancyStart?: boolean;
  /** GGG: `isGenericAttribute`. */
  isAttribute?: boolean;
  /** Parent of a pick-one set: at most one linked {@link TreeNode.isMultipleChoiceOption} is allocated. */
  isMultipleChoice?: boolean;
  /** One pick of a {@link TreeNode.isMultipleChoice} parent; costs no ascendancy point. */
  isMultipleChoiceOption?: boolean;
  /** 1.0: one node whose effect is picked among its {@link TreeNode.options} (Infernal Covenant). */
  isMultipleChoiceVariant?: boolean;
  /** Costs no passive point. */
  isFreeAllocate?: boolean;
  /** Holds a jewel socket, so it is always basic (shared by every weapon set). */
  containJewelSocket?: boolean;
  /** The game draws no line to it (the Smith of Kitava notables, the Duelist's weapon masteries): the scene has none. */
  hideConnection?: boolean;
  /**
   * @deprecated Misnamed: tree-extractor's name for {@link TreeNode.hideConnection}, set on the same nodes; it says
   * nothing of armour. Read `hideConnection`.
   */
  applyToArmour?: boolean;

  /** Background pattern key (masteries and notables). */
  activeEffectImage?: string;
  /** Display name (e.g. "Deadeye"), translated from GGG's internal `ascendancyId`. */
  ascendancyName?: string;
  flavourText?: string;
  /** The Liquid Emotions that instil it on an amulet, by short name, in order: what `instillableNodes` goes by. */
  recipe?: string[];
  /** Attribute nodes: the interchangeable choices. Variant nodes: the picks, in game order. */
  options?: NodeOption[];
  /**
   * Attribute nodes: the options open only while a passive is allocated, each with its {@link ConditionalOption.unlockNodes}
   * (the Pathfinder's Damage, Defences and Cost Efficiency). `attributeOptions` gives the ones a build may pick.
   */
  conditionalOptions?: ConditionalOption[];
  /** GGG `unlockConstraint`: hidden in the default tree, shown only when unlocked. */
  conditional?: boolean;
  unlockAscendancy?: string;
  /** Skill ids that must ALL be allocated for a conditional node to appear. */
  unlockNodes?: number[];
  /** Class-start nodes: names of the classes that start here. */
  classesStart?: string[];
  /** On the Atlas tree: the one of its trees the node is on, {@link AtlasTree.id}. */
  atlasTree?: string;
  /**
   * On the Atlas tree: what the game's data says the node requires ("Requires defeating Atziri in the Temple"). For
   * information: whether the game refuses the node without it is not known, so allocating ignores it.
   */
  requirement?: string;
}

/** One selectable variant of an attribute or variant node. */
export interface NodeOption {
  /** Skill id of the underlying node. */
  id: number;
  name: string;
  stats: string[];
  /** As {@link TreeNode.statsMarkup}. */
  statsMarkup?: string[];
  /** As {@link TreeNode.statIds}. */
  statIds?: string[];
  /** As {@link TreeNode.statValues}. */
  statValues?: number[];
  /** As {@link TreeNode.grantedSkill}, for this pick. */
  grantedSkill?: string;
  /** A variant pick's own flavour text, when it has one. */
  flavourText?: string;
  icon: string;
}

/** An option of an attribute node that is open only while its passives are allocated. */
export interface ConditionalOption extends NodeOption {
  /** Skill ids that must ALL be allocated. */
  unlockNodes: number[];
}

/** An edge to a neighbouring node. Edges without `arcCentre` draw as a straight line (tree-scene's `placeConnection`). */
export interface NodeConnection {
  id: number;
  /** World centre of the arc this edge follows (GGG `orbitX`/`orbitY`). */
  arcCentre?: Point;
  /** The orbit that arc follows (GGG `orbit`), with `arcCentre`; 0 for one along the ring both nodes sit on. */
  arcOrbit?: number;
}

/** Native pixel/world dimensions of a sprite or hub layer. */
export interface Size {
  width: number;
  height: number;
}

export interface ClassDef {
  name: string;
  /** Index in the tree file's `classes` (Witch is 0 in tree-extractor's), what `BuildAllocation.classId` takes. */
  id: number;
  /**
   * The game's number of the class, `Characters.IntegerId` (Witch 1, Warrior 6), which Path of Building uses too. Absent
   * when the tree file has none: GGG's own export, tree-extractor's before this field.
   */
  integerId?: number;
  baseStr: number;
  baseDex: number;
  baseInt: number;
  /** Skill id of the start node (derived from `classStartIndex`). */
  startNode: number;
  centre: CentreArt;
  ascendancies: AscendancyDef[];
  /**
   * Per-class display overrides: base node skill id -> skill id whose
   * name/stats/icon this class shows instead. Geometry is unchanged.
   */
  overridePairs?: Record<number, number>;
}

/**
 * The three concentric hub layers of a class, all centred on `x`/`y` (the origin).
 * GGG's export has no layer sizes, so normalisation fills them from the atlas
 * frames. World radius equals the native width.
 */
export interface CentreArt {
  /** Class portrait atlas key (e.g. `ClassesRanger`). */
  image: string;
  x: number;
  y: number;
  /** Class portrait (1500²). */
  art: Size;
  /** Rotating gold ring (2000²). */
  active: Size;
  /** Ornate frame (2000²). */
  frame: Size;
}

/**
 * An ascendancy disc as a relocatable block. GGG bakes its nodes at a far-flung
 * cluster (`worldAnchor`); the renderer either translates it into the hub or
 * leaves it there.
 */
export interface AscendancyDef {
  /** Display name, also the build's ascendancy key (e.g. "Deadeye"). */
  id: string;
  name: string;
  /** GGG internal id, e.g. `Ranger1`. */
  internalId: string;
  /** Disc background atlas key. */
  image: string;
  /** Centroid of the disc's nodes. */
  worldAnchor: Point;
  /** Disc native size (1500²). */
  size: Size;
  /**
   * Display id of the ascendancy whose disc and nodes this one plays on (GGG
   * `replaces`). See {@link ascendancyNodeOwner}.
   */
  replaces?: string;
  /**
   * Display overrides while this ascendancy is active: a node of the replaced
   * ascendancy -> the skill id whose name/stats/icon it shows. Geometry and
   * allocation stay on the base node.
   */
  overridePairs?: Record<number, number>;
}

// Geometry primitives

export interface Point {
  x: number;
  y: number;
}

export interface WorldRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

// A node as a build has it

/**
 * The engine never applies a jewel's effect to the nodes in its radius: {@link jewelRadius} gives the circle to draw, and
 * {@link equipmentOptions} counts a keystone the jewel gives.
 */
export interface JewelInfo {
  name: string;
  /** Upper-case PoB form: NORMAL / MAGIC / RARE / UNIQUE. */
  rarity: string;
  /** The jewel's base, by the game's id: `Metadata/Items/Jewels/JewelRadiusStr`, a Time-Lost Ruby. */
  base: string;
  /** The base's name, for people (tooltip-core's `jewelInfo` gives it). */
  baseName?: string;
  /** The mod lines as the item shows them. */
  mods: string[];
  /**
   * What the item's "Radius:" line says: "Small", "Very Large", "Variable". The lines of a unique do not tell it, so give
   * it (tooltip-core's `jewelInfo` works it out from the item's mods); a Time-Lost jewel's is read off its base and lines
   * without it.
   */
  radius?: string;
  /** Item-icon URL, when resolved. */
  icon?: string;
}

export type NodeKind =
  | 'normal'
  | 'notable'
  | 'keystone'
  /** Drawn as a background pattern. */
  | 'mastery'
  | 'jewel'
  /** Generic +attribute node (Str/Dex/Int choice). */
  | 'attribute'
  | 'classStart'
  /** Root node of an ascendancy panel. */
  | 'ascendancyStart'
  | 'ascendancyNormal'
  | 'ascendancyNotable';

/** A passive node as a build has it: what it shows, and its state in the allocation. See {@link passiveNodes}. */
export interface PassiveNode {
  /** Skill id (matches {@link TreeNode.skill}). */
  skill: number;
  kind: NodeKind;
  /**
   * The node with the name, stats and icon the build shows: the class or ascendancy override, then the attribute or
   * variant pick. Its geometry, connections and flags are the base node's.
   */
  node: TreeNode;
  /** The active ascendancy's start node and the roots of the Atlas' trees count as allocated. */
  allocated: boolean;
  /**
   * The tree shows it to this build. False for a node without a group (nothing places it), a class start, a hidden
   * socket and a conditional node still locked.
   */
  visible: boolean;
  /** The set an allocated node is in. Absent = shared/basic, active in every weapon set. */
  weaponSet?: WeaponSet;
  /** The jewel socketed into it. Display-only. */
  jewel?: JewelInfo;
}

// Build allocation: the only build input the engine needs

/**
 * A character's tree state. Whatever produces it (PoB code decoder, GGG OAuth
 * API, editor) is not the engine's concern. Gems and items are deliberately absent.
 */
export interface BuildAllocation {
  /**
   * Matches `ClassDef.id`. Optional: a read-only allocation identifies its class
   * by name at the call site, only the editable planner needs the id (pathing).
   */
  classId?: number;
  /** Matches `AscendancyDef.id`. */
  ascendId?: string;
  /** Allocated skill ids (basic + every weapon set). */
  allocated: number[];
  /**
   * Node id -> weapon set 1, 2 or 3. Absent = shared/basic node. Keystones, jewel
   * sockets and ascendancy nodes are always basic and never appear here.
   */
  weaponSets?: Record<number, WeaponSet>;
  /** Node id -> chosen attribute of a generic +attribute node. */
  attributeChoices?: Record<number, AttributeChoice>;
  /**
   * Variant node id -> skill id of the picked effect (one of its `options`). An allocated variant node without an
   * entry takes its first option, as in PoB. An attribute node's pick among its `conditionalOptions` is here too, and
   * wins over its `attributeChoices` while it is open.
   */
  variantChoices?: Record<number, number>;
  /** Keyed by socket node id. Shown, and read by {@link equipmentOptions}: see {@link JewelInfo}. */
  jewels?: Record<number, JewelInfo>;
  /** Tree/patch version the allocation was made against, e.g. "0_5". */
  treeVersion?: string;
}

export type AttributeChoice = 'str' | 'dex' | 'int';

/**
 * A node tagged with a set is active only when that weapon set is equipped; untagged nodes are active in all of them.
 * Set III exists only while a node granting an additional weapon set is allocated (Master at Arms' Manifold Master).
 */
export type WeaponSet = 1 | 2 | 3;

/** Allocation paint mode: 0 = basic/shared, 1-3 = weapon set I-III. */
export type AllocMode = 0 | WeaponSet;
