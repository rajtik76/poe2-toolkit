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

/** How many support sockets a skill an item or an ascendancy grants has at the skill's level. */
export function grantedSocketCount(data: Pick<GrantedSkillData, 'grantedSkillSockets'>, skillLevel: number): number {
  return Math.max(0, ...data.grantedSkillSockets.filter(({ level }) => level <= skillLevel).map(({ count }) => count));
}
