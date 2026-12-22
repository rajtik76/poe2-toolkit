/** All of a character's skills together: the limits its supports share, and the capacity they take. */

import { SUPPORT_ATTRIBUTE_POINTS } from '@poe2-toolkit/gem-extractor/support-requirement';

import { gemOf, newSkill, socketSupport, supportProblem } from './skills.js';
import type { CapacityUse, CoreGem, GemCoreData, SkillMoveOptions, SkillMoveProblem, SkillInstance, SkillSlot, SocketedSkillProblem, SupportCapacity, SupportCharacter, SupportPlace, SupportProblem } from './types.js';

/** A Kalguuran support is one crafted from Remnants: no other column of the game's says so. */
const isKalguuran = (gem: CoreGem): boolean => gem.supportRule !== null && gem.origins.includes('remnant');

/** Every support socketed in the skills, one entry a socket; `except` leaves one socket out. A key the data lacks is left out. */
function socketed(data: GemCoreData, skills: readonly SkillSlot[], except?: { skill: number; index: number }): { key: string; gem: CoreGem }[] {
  return skills.flatMap((skill, at) =>
    (skill?.supports ?? []).flatMap((key, index) => {
      const gem = key === null || (at === except?.skill && index === except.index) ? undefined : gemOf(data, key);

      return gem === undefined ? [] : [{ key: key!, gem }];
    }),
  );
}

/** How many Kalguuran supports a character of the level may socket. */
export function kalguuranLimit(data: Pick<GemCoreData, 'kalguuranSupportLimits'>, level: number): number {
  return Math.max(0, ...data.kalguuranSupportLimits.filter((limit) => limit.level <= level).map((limit) => limit.count));
}

/**
 * Why the support does not go in the socket at `index` of the character's skill at `skill`, or `null` when it does: what
 * {@link supportProblem} says of the skill alone, then the character's own limits, the copies of a lineage support and
 * the number of Kalguuran supports. Too little of an attribute is no such problem: an attribute may drop under what is
 * socketed, so {@link supportCapacity} says it is over.
 */
export function characterSupportProblem(
  data: GemCoreData,
  character: Pick<SupportCharacter, 'level' | 'lineageLimit'>,
  skills: readonly SkillSlot[],
  skill: number,
  index: number,
  support: string,
): SupportProblem | null {
  const target = skills[skill];

  if (target === undefined || target === null) {
    return 'unknown';
  }

  const problem = supportProblem(data, target, index, support);

  if (problem !== null) {
    return problem;
  }

  // In the data: supportProblem found it.
  const gem = gemOf(data, support)!;
  const rest = socketed(data, skills, { skill, index });

  if (gem.lineage && rest.filter((other) => other.key === support).length >= (character.lineageLimit ?? 1)) {
    return 'lineage';
  }

  return isKalguuran(gem) && rest.filter((other) => isKalguuran(other.gem)).length >= kalguuranLimit(data, character.level) ? 'kalguuran' : null;
}

const at = (skills: readonly SkillSlot[], { skill, index }: SupportPlace): string | null | undefined => skills[skill]?.supports[index];

/** The skills with what the two sockets hold changed over. */
function swapped(skills: readonly SkillSlot[], from: SupportPlace, to: SupportPlace): SkillSlot[] {
  const [support, other] = [at(skills, from)!, at(skills, to)!];

  return skills.map((skill, place) =>
    skill === null || (place !== from.skill && place !== to.skill)
      ? skill
      : {
          ...skill,
          supports: skill.supports.map((content, index) =>
            place === to.skill && index === to.index ? support : place === from.skill && index === from.index ? other : content,
          ),
        },
  );
}

/**
 * Why the support in the socket at `from` cannot go to the one at `to`, or `null` when it can. A support already there
 * goes to `from` in its place, so it is asked too. Within one skill a move changes only the order, which any
 * socket its gem may have allows. What a support leaves behind is not asked: a skill it had made another support fit may have a problem then.
 */
export function moveProblem(
  data: GemCoreData,
  character: Pick<SupportCharacter, 'level' | 'lineageLimit'>,
  skills: readonly SkillSlot[],
  from: SupportPlace,
  to: SupportPlace,
): SupportProblem | null {
  const [support, other] = [at(skills, from), at(skills, to)];

  if (support === undefined || other === undefined) {
    return 'no-socket';
  }

  if (support === null) {
    return 'unknown';
  }

  if (from.skill === to.skill) {
    // Its gem may have fewer sockets than a skill read back from a store does.
    const sockets = gemOf(data, skills[to.skill]!.gem)?.maxSupportSockets ?? 0;

    return to.index < sockets && (other === null || from.index < sockets) ? null : 'no-socket';
  }

  const moved = swapped(skills, from, to);

  return (
    characterSupportProblem(data, character, moved, to.skill, to.index, support) ??
    (other === null ? null : characterSupportProblem(data, character, moved, from.skill, from.index, other))
  );
}

/**
 * The character's skills with the support at `from` moved to `to`, the one there, if any, to `from`.
 * @throws When it cannot go there ({@link moveProblem}), saying why.
 */
export function moveSupport(
  data: GemCoreData,
  character: Pick<SupportCharacter, 'level' | 'lineageLimit'>,
  skills: readonly SkillSlot[],
  from: SupportPlace,
  to: SupportPlace,
): SkillSlot[] {
  const problem = moveProblem(data, character, skills, from, to);

  if (problem !== null) {
    throw new Error(`the support in socket ${from.index} of skill ${from.skill} cannot go to socket ${to.index} of skill ${to.skill}: ${problem}`);
  }

  return swapped(skills, from, to);
}

/**
 * Why the skill in the slot at `from` cannot go to the one at `to`, or `null` when it can: `no-slot` for a place there is
 * not, `empty` for a slot with no skill in it, `granted` for a skill that is no gem of the character's own, moved or in
 * the way, unless `moveGranted` lets it.
 */
export function skillMoveProblem(skills: readonly SkillSlot[], from: number, to: number, { moveGranted = false }: SkillMoveOptions = {}): SkillMoveProblem | null {
  const [skill, other] = [skills[from], skills[to]];

  if (skill === undefined || other === undefined) {
    return 'no-slot';
  }

  if (skill === null) {
    return 'empty';
  }

  return !moveGranted && (skill.source !== undefined || other?.source !== undefined) ? 'granted' : null;
}

/**
 * The slots with what the two at `from` and `to` hold changed over, a skill with its supports: whatever the app keeps of a
 * slot, gem-core's skill or a record of its own round it. Ask {@link skillMoveProblem} first.
 */
export function moveSkill<T>(slots: readonly T[], from: number, to: number): T[] {
  return slots.map((slot, place) => (place === from && to in slots ? slots[to]! : place === to && from in slots ? slots[from]! : slot));
}

/**
 * Why the skill in a meta gem's socket and the one in a slot do not change over, or `null` when they do. Either may be
 * empty, not both: so a skill goes in a meta gem, or out of it. `granted` for a skill that is no gem of the character's own,
 * whatever moves in the window: there is no gem to socket.
 */
export function socketedSkillProblem(data: GemCoreData, skills: readonly SkillSlot[], socket: SupportPlace, slot: number): SocketedSkillProblem | null {
  const [holder, skill, content] = [skills[socket.skill], skills[slot], at(skills, socket)];

  if (skill === undefined) {
    return 'no-slot';
  }

  if (holder === undefined || holder === null || content === undefined) {
    return 'no-socket';
  }

  if (skill === null && content === null) {
    return 'empty';
  }

  if (skill?.source !== undefined) {
    return 'granted';
  }

  if (content !== null) {
    const gem = gemOf(data, content);

    if (gem?.type !== 'active') {
      return gem === undefined ? 'unknown' : 'taken';
    }
  }

  // One meta gem never goes in another, so none in itself.
  return skill === null ? null : supportProblem(data, holder, socket.index, skill.gem);
}

/**
 * The slots with the skill in a meta gem's socket and the one in a slot changed over. As in the game, the supports of the
 * one that goes in go with it, to the meta gem's free sockets in their order; those there is no room for, or that do not go
 * there, are given as `unsocketed` (the game puts them in the inventory). A socket holds a gem alone, so the skill leaves its
 * level, and the one that comes out has none, and empty sockets: whose the supports beside it are is not known.
 * @throws When they do not change over ({@link socketedSkillProblem}), saying why.
 */
export function swapSocketedSkill(data: GemCoreData, skills: readonly SkillSlot[], socket: SupportPlace, slot: number): { skills: SkillSlot[]; unsocketed: string[] } {
  const problem = socketedSkillProblem(data, skills, socket, slot);

  if (problem !== null) {
    throw new Error(`socket ${socket.index} of skill ${socket.skill} and slot ${slot} do not change over: ${problem}`);
  }

  // Both are there: they have no problem.
  const [holder, skill, content] = [skills[socket.skill]!, skills[slot]!, at(skills, socket)!];
  const out: SkillSlot = content === null ? null : { gem: content, supports: newSkill(data, content).supports };
  let held: SkillInstance = { ...holder, supports: holder.supports.map((key, index) => (index === socket.index ? (skill?.gem ?? null) : key)) };
  const unsocketed = (skill?.supports ?? []).filter((key) => key !== null);

  // The first that goes in the next free socket, till none does: one may go in only once another is there.
  for (;;) {
    const free = held.supports.indexOf(null);
    const next = free === -1 ? -1 : unsocketed.findIndex((key) => supportProblem(data, held, free, key) === null);

    if (next === -1) {
      return { skills: skills.map((each, place) => (place === slot ? out : place === socket.skill ? held : each)), unsocketed };
    }

    held = socketSupport(data, held, free, unsocketed.splice(next, 1)[0]!);
  }
}

function capacityUse(used: number, limit: number): CapacityUse {
  return { used, limit, over: used > limit };
}

/**
 * The skills window's "Support Gem Capacity" line, "Str (4/4), Dex (0/9), Int (4/8)": how many supports of each attribute
 * are in all the skills together, of how many the character's attribute allows, one per 5 points
 * (`SUPPORT_ATTRIBUTE_POINTS`), and the Kalguuran supports, of their own limit.
 */
export function supportCapacity(data: GemCoreData, character: Pick<SupportCharacter, 'level' | 'attributes'>, skills: readonly SkillSlot[]): SupportCapacity {
  const gems = socketed(data, skills).map(({ gem }) => gem);
  const count = (attribute: 'str' | 'dex' | 'int') => {
    const points = gems.reduce((sum, gem) => sum + (gem.supportRequirement?.[attribute] ?? 0), 0);

    return capacityUse(points / SUPPORT_ATTRIBUTE_POINTS, Math.floor(character.attributes[attribute] / SUPPORT_ATTRIBUTE_POINTS));
  };

  return {
    str: count('str'),
    dex: count('dex'),
    int: count('int'),
    kalguuran: capacityUse(gems.filter(isKalguuran).length, kalguuranLimit(data, character.level)),
  };
}
