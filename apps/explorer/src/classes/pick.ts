/** What the classes sheet shows: the hub itself, a class, or one of its ascendancies. */
export type ClassPick =
  | { kind: 'hub' }
  | { kind: 'class'; classId: number }
  | { kind: 'ascendancy'; classId: number; ascendancy: string };

export const HUB: ClassPick = { kind: 'hub' };

const CLASS_PARAM = 'class';
const ASCENDANCY_PARAM = 'ascendancy';

/** The pick in a query string (`?class=1&ascendancy=Lich`); the hub when it names no class. */
export function readPick(search: string): ClassPick {
  const params = new URLSearchParams(search);
  const classValue = params.get(CLASS_PARAM);

  if (classValue === null || !/^\d+$/.test(classValue)) {
    return HUB;
  }

  const classId = Number(classValue);
  const ascendancy = params.get(ASCENDANCY_PARAM);

  return ascendancy ? { kind: 'ascendancy', classId, ascendancy } : { kind: 'class', classId };
}

/** The URL with the pick set; the hub drops both parameters. Other parameters stay. */
export function withPick(href: string, pick: ClassPick): string {
  const url = new URL(href);

  url.searchParams.delete(CLASS_PARAM);
  url.searchParams.delete(ASCENDANCY_PARAM);

  if (pick.kind !== 'hub') {
    url.searchParams.set(CLASS_PARAM, String(pick.classId));
  }

  if (pick.kind === 'ascendancy') {
    url.searchParams.set(ASCENDANCY_PARAM, pick.ascendancy);
  }

  return url.toString();
}

export function samePick(a: ClassPick, b: ClassPick): boolean {
  return withPick('http://x/', a) === withPick('http://x/', b);
}
