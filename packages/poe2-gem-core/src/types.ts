/** What gem-core reads of gem-extractor's data (a whole `GemData` fits, a test keeps it so), and a skill as a player has it. */

import type { SkillTypes, SupportRule } from '@poe2-toolkit/gem-extractor/skill-types';
import type { SupportRequirement } from '@poe2-toolkit/gem-extractor/support-requirement';

/** A gem, as gem-extractor gives it under its key. */
export interface CoreGem {
  /** `active`, `support` or `meta`. */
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
  /** The further skills a gem grants, which a support may support in the skill's place (Charged Mark's trigger). */
  scaling: Readonly<Record<string, { grantedSkills: readonly { name: string | null; skillTypes: SkillTypes | null }[] } | undefined>>;
  /** How many Kalguuran supports a character may socket, `count` from each character `level` on. */
  kalguuranSupportLimits: readonly { level: number; count: number }[];
}

/** A skill as a player has it: a skill gem, or a skill an item grants, with its support sockets. */
export interface SkillInstance {
  /** The gem's key in gem-extractor's data: `SkillGemIceNova`. */
  gem: string;
  level: number;
  quality?: number;
  /** An item grants the skill: a support that takes only gems (`SupportRule.gemsOnly`) does not support it. */
  fromItem?: true;
  /** The support sockets, each empty or a support gem's key. */
  supports: (string | null)[];
}

/** A character, as far as its supports go. */
export interface SupportCharacter {
  level: number;
  /** The character's attributes, gear and tree counted in. */
  attributes: { str: number; dex: number; int: number };
  /** How many copies of one lineage support it may have, each in another skill: 1, and what `lineage_support_gem_limit_+` adds. */
  lineageLimit?: number;
}

/** Why a support does not go in a socket. */
export type SupportProblem =
  /** The data has no such skill or support. */
  | 'unknown'
  /** The gem is no support. */
  | 'not-support'
  /** The skill has no such socket, or its gem may not have that many. */
  | 'no-socket'
  /** The support does not support the skill, nor a further skill it grants. */
  | 'unsupported'
  /** The skill has another support of one of its categories. */
  | 'category'
  /** The character has as many copies of the lineage support as it may. */
  | 'lineage'
  /** The character has as many Kalguuran supports as its level allows. */
  | 'kalguuran';

/** What the character's supports take of one limit, and the limit: "Int (15/13)". */
export interface CapacityUse {
  used: number;
  limit: number;
  /** More taken than there is: the game shows the number in red. */
  over: boolean;
}

/** The skills window's "Support Gem Capacity" line. */
export interface SupportCapacity {
  /** Points of each attribute taken, 5 a support, of the character's attribute. */
  str: CapacityUse;
  dex: CapacityUse;
  int: CapacityUse;
  /** The number of Kalguuran supports, of the limit at the character's level. */
  kalguuran: CapacityUse;
}
