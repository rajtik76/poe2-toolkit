/** A skill an item or an ascendancy grants: its level and its support sockets, which no currency raises. */

import { own } from './own.js';
import type { GrantedSkillData } from './types.js';

/**
 * The level an ascendancy's skill has for a character of the level: the highest whose required level the character has, with
 * no `+1 to Level of all Skills` counted in. `null` for a gem the data has no levels of. An item's skill has the level the
 * item says instead.
 */
export function grantedSkillLevel(data: Pick<GrantedSkillData, 'requirements'>, gem: string, characterLevel: number): number | null {
  let highest: { level: number; requiredLevel: number } | null = null;

  for (const [level, { requiredLevel }] of Object.entries(own(data.requirements, gem)?.levels ?? {})) {
    // The levels past the last a gem reaches by itself (20) repeat its required level: only bonuses give those.
    if (requiredLevel <= characterLevel && (highest === null || requiredLevel > highest.requiredLevel)) {
      highest = { level: Number(level), requiredLevel };
    }
  }

  return highest?.level ?? null;
}

/**
 * How many support sockets a skill an item or an ascendancy grants has. "Item and Ascendancy Skill socket number only
 * increases with item or player level": for an ascendancy's skill `skillLevel` is its level ({@link grantedSkillLevel}),
 * for an item's the highest the item allows, "Level 12 Unleash (Max Level 18)" its 18, whatever level the character has it
 * at. No bonus to the level of skills counts.
 */
export function grantedSocketCount(data: Pick<GrantedSkillData, 'grantedSkillSockets'>, skillLevel: number): number {
  return Math.max(0, ...data.grantedSkillSockets.filter(({ level }) => level <= skillLevel).map(({ count }) => count));
}
