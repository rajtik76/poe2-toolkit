/** What gem-core reads of gem-extractor's data (a whole `GemData` fits, a test keeps it so), and a skill as a player has it. */

import type { SkillTypes, SupportRule } from './skillTypes.js';
import type { SupportRequirement } from './supportRequirement.js';

/** A gem, as gem-extractor gives it under its key. */
export interface CoreGem {
  /** `active`, `support` or `meta`: a meta gem's sockets take skill gems too. */
  type: string;
  /** A skill's types; `null` for a support. */
  skillTypes: SkillTypes | null;
  /** A support's rule over the skills it supports; `null` for a skill. */
  supportRule: SupportRule | null;
  /** A support's categories: two that share one do not go in one skill. */
  families: readonly { id: string }[];
  /** A lineage support: one copy over all the character's skills. */
  lineage: boolean;
  /** The attribute points a support takes; `null` for one that takes none. */
  supportRequirement: SupportRequirement | null;
  /** The ways a player gets it: a Kalguuran support is crafted from Remnants (`remnant`). */
  origins: readonly string[];
  /** The most support sockets a skill gem has; 0 for a support. */
  maxSupportSockets: number;
}

/** The data the functions read. */
export interface GemCoreData {
  gems: Readonly<Record<string, CoreGem>>;
  /**
   * The further skills a gem grants, which a support may support in the skill's place (Charged Mark's trigger). A meta gem
   * grants a support too, whose rule says which skills its sockets take.
   */
  scaling: Readonly<Record<string, { grantedSkills: readonly { name: string | null; skillTypes: SkillTypes | null; supportRule: SupportRule | null }[] } | undefined>>;
  /** How many Kalguuran supports a character may socket, `count` from each character `level` on. */
  kalguuranSupportLimits: readonly { level: number; count: number }[];
}

/** The data of the skills an item or an ascendancy grants. */
export interface GrantedSkillData {
  /** How many support sockets such a skill has, `count` from each `level` of the skill on. */
  grantedSkillSockets: readonly { level: number; count: number }[];
  /** What each level of a gem requires, under the gem's key. */
  requirements: Readonly<Record<string, { levels: Readonly<Record<number, { requiredLevel: number }>> } | undefined>>;
}

/** What gives a skill that is no gem of the character's own: an item, a passive (an ascendancy's), the weapon in hand (its default attack). */
export type SkillSource = 'item' | 'passive' | 'weapon';

/** A skill as a player has it: a skill gem, or one something grants, with its support sockets. */
export interface SkillInstance {
  /** The gem's key in gem-extractor's data: `Metadata/Items/Gems/SkillGemIceNova`. */
  gem: string;
  /** The gem's own level, what corruption adds left out. Unset where the app does not know it: no rule here reads it. */
  level?: number;
  /** In percent. {@link gemLimits} says how much a gem may have. */
  quality?: number;
  corrupted?: boolean;
  /** Corrupted a second time (Crystallised Corruption's), beside `corrupted`: its limits are a corrupted gem's. */
  twiceCorrupted?: boolean;
  /** The levels corruption added or took, 1 or -1: the skill works at `level` and these together, and requires what `level` does. */
  levelFromCorruption?: number;
  /**
   * The levels the character's modifiers add to the skill ("+3 to Level of all Spell Skills"), or take: the app sums them. The
   * skill works at them too, and what it requires and its sockets stay those of `level`. They change nothing of a skill of
   * one fixed level ({@link fixedLevel}).
   */
  levelFromGlobalModifiers?: number;
  /**
   * What gives the skill where it is no gem of the character's own. A support that takes only gems (`SupportRule.gemsOnly`)
   * does not support an item's.
   */
  source?: SkillSource;
  /** The support sockets, each empty or a support gem's key; a meta gem's, a skill gem's too. */
  supports: (string | null)[];
}

/** What a gem's limits are read from: gem-extractor's `Gem`. */
export interface LimitedGem {
  type: string;
  /** The highest level of the gem's own: 20 for a skill gem, 1 for a support. */
  maxLevel: number;
  /** The lowest, gem-extractor gives it where it is not 1: a gem of one fixed level (Pinnacle of Power, 20) has it as both. */
  minLevel?: number;
  /** The most quality it takes uncorrupted: 20 for a skill gem, 0 for a support. */
  maxQuality: number;
}

/** How far a gem goes. */
export interface GemLimits {
  /** The gem's own level. */
  level: number;
  /** The levels corruption adds at most, and takes at most: 0 for a gem that is not corrupted. */
  levelFromCorruption: number;
  quality: number;
}

/** A slot of the skills window: a skill, or none. */
export type SkillSlot = SkillInstance | null;

/** What a move of a skill allows beyond the game. */
export interface SkillMoveOptions {
  /** A skill an item, a passive or a weapon gives moves too, as the game does not let it: for an app where the order of the skills is the player's own. */
  moveGranted?: boolean;
}

/** Why a skill does not move to another slot. */
export type SkillMoveProblem = 'no-slot' | 'empty' | 'granted';

/** Why a skill in a socket and what a slot holds do not change over: as a support's, as a skill's, or `taken`, a support is in the socket. */
export type SocketedSkillProblem = SupportProblem | SkillMoveProblem | 'taken';

/** A character, as far as its supports go. */
export interface SupportCharacter {
  level: number;
  /** The character's attributes, gear and tree counted in. */
  attributes: { str: number; dex: number; int: number };
  /** How many copies of one lineage support it may have, each in another skill: 1, and what `lineage_support_gem_limit_+` adds. */
  lineageLimit?: number;
}

/** A support socket among the character's: the skill's place, and the socket's in it. */
export interface SupportPlace {
  skill: number;
  index: number;
}

/** Why a support does not go in a socket. */
export type SupportProblem =
  /** The data has no such skill or support. */
  | 'unknown'
  /** The gem is no support, and the skill no meta gem, which takes skills too. */
  | 'not-support'
  /** The skill has no such socket, or its gem may not have that many. */
  | 'no-socket'
  /** The support does not support the skill, nor a further skill it grants, nor a skill socketed in it; or the meta gem does not take the skill. */
  | 'unsupported'
  /** The skill has another support of one of its categories. */
  | 'category'
  /** The character has as many copies of the lineage support as it may. */
  | 'lineage'
  /** The character has as many Kalguuran supports as its level allows. */
  | 'kalguuran';

/** How many supports the character has of one limit, and the limit: "Int (4/8)". */
export interface CapacityUse {
  used: number;
  limit: number;
  /** More than it allows: the game shows the number in red. */
  over: boolean;
}

/** The skills window's "Support Gem Capacity" line. */
export interface SupportCapacity {
  /** The supports of each attribute, of one per 5 points of the character's. */
  str: CapacityUse;
  dex: CapacityUse;
  int: CapacityUse;
  /** The number of Kalguuran supports, of the limit at the character's level. */
  kalguuran: CapacityUse;
}
