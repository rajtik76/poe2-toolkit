/** The paper doll sheet's pick in the URL: `?sheet=paperdoll&slot=Helm1&socket=0&set=2`. */
export interface PaperdollPick {
  /** The slot picked, `Helm1`; null for none. */
  slot: string | null;
  /** The socket of the slot's item picked, its index; null for the item itself. */
  socket: number | null;
  /** The weapon set shown. */
  set: 1 | 2;
}

export const NO_PICK: PaperdollPick = { slot: null, socket: null, set: 1 };

const SLOT = 'slot';
const SOCKET = 'socket';
const SET = 'set';

export function readPaperdollPick(search: string): PaperdollPick {
  const params = new URLSearchParams(search);
  const slot = params.get(SLOT) || null;
  const socket = Number.parseInt(params.get(SOCKET) ?? '', 10);

  return {
    slot,
    socket: slot !== null && Number.isInteger(socket) && socket >= 0 ? socket : null,
    set: params.get(SET) === '2' ? 2 : 1,
  };
}

export function withPaperdollPick(href: string, pick: PaperdollPick): string {
  const url = new URL(href);

  for (const [key, value] of [
    [SLOT, pick.slot],
    [SOCKET, pick.socket === null ? null : String(pick.socket)],
    [SET, pick.set === 2 ? '2' : null],
  ] as const) {
    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}
