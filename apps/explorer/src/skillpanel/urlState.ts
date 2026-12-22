/** The skills sheet's pick in the URL: `?sheet=skills&skill=3&socket=0`: the skill picked, by its place, and its support socket. */

export interface SkillPick {
  /** The place of the skill picked; null for none. */
  skill: number | null;
  /** The support socket of it picked; null for the skill itself. */
  socket: number | null;
}

export const NO_SKILL: SkillPick = { skill: null, socket: null };

/** A place written in the URL: a whole number from 0; null for anything else. */
function place(value: string | null): number | null {
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

export function readSkillPick(search: string): SkillPick {
  const params = new URLSearchParams(search);
  const skill = place(params.get('skill'));

  return { skill, socket: skill === null ? null : place(params.get('socket')) };
}

export function withSkillPick(href: string, pick: SkillPick): string {
  const url = new URL(href);

  for (const key of ['skill', 'socket'] as const) {
    const value = pick[key];

    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}
