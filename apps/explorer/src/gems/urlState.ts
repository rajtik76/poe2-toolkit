/** What the gems sheet shows: a gem by its key (none: the bundle itself) at a gem level. */
export interface GemPick {
  gem: string | null;
  level: number;
}

const GEM_PARAM = 'gem';
const LEVEL_PARAM = 'level';

/** The level a gem opens at: the first one every gem has. */
export const FIRST_LEVEL = 1;

/** The pick in a query string (`?gem=Metadata/Items/Gems/SkillGemIceNova&level=20`); no gem, or level 1, for anything else. */
export function readGemPick(search: string): GemPick {
  const params = new URLSearchParams(search);
  const level = params.get(LEVEL_PARAM);

  return {
    gem: params.get(GEM_PARAM) || null,
    level: level !== null && /^[1-9]\d*$/.test(level) ? Number(level) : FIRST_LEVEL,
  };
}

/** The URL with the pick set: no gem drops both parameters, level 1 drops the level. Other parameters stay. */
export function withGemPick(href: string, pick: GemPick): string {
  const url = new URL(href);

  url.searchParams.delete(GEM_PARAM);
  url.searchParams.delete(LEVEL_PARAM);

  if (pick.gem !== null) {
    url.searchParams.set(GEM_PARAM, pick.gem);

    if (pick.level !== FIRST_LEVEL) {
      url.searchParams.set(LEVEL_PARAM, String(pick.level));
    }
  }

  return url.toString();
}
