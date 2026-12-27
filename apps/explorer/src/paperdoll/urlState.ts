/**
 * The paper doll sheet's pick in the URL: `?sheet=paperdoll&slot=Helm1&socket=0&set=2&sets=3&ring3=1&charm=1&rules=giantsBlood`: the slot
 * or the socket picked, the weapon set shown, and what the example character has of what only some have.
 */

import type { OffHandRule } from '@poe2-toolkit/paperdoll-scene';

export interface PaperdollPick {
  /** The slot picked, `Helm1`; null for none. */
  slot: string | null;
  /** The socket of the slot's item picked, its index; null for the item itself. */
  socket: number | null;
  /** The weapon set shown. */
  set: 1 | 2 | 3;
  /** How many weapon sets the character has: a third is Master at Arms' (Manifold Master). */
  sets: 2 | 3;
  /** The third ring, the Ritualist's. */
  ring3: boolean;
  /** One more charm slot from a passive, Hunter's Talisman. */
  charm: boolean;
  /** The passives that let an off hand beside a two-handed weapon. */
  rules: readonly OffHandRule[];
}

/** The passives, in the order the sheet lists them. */
export const OFF_HAND_RULES: readonly OffHandRule[] = ['giantsBlood', 'lordOfTheWilds', 'instrumentsOfPower', 'arcaneArchery'];

export const NO_PICK: PaperdollPick = { slot: null, socket: null, set: 1, sets: 2, ring3: false, charm: false, rules: [] };

const SLOT = 'slot';
const SOCKET = 'socket';
const SET = 'set';
const SETS = 'sets';
const RING3 = 'ring3';
const CHARM = 'charm';
const RULES = 'rules';

export function readPaperdollPick(search: string): PaperdollPick {
  const params = new URLSearchParams(search);
  const slot = params.get(SLOT) || null;
  const socket = Number.parseInt(params.get(SOCKET) ?? '', 10);
  const sets = params.get(SETS) === '3' ? 3 : 2;
  const set = params.get(SET);

  return {
    slot,
    socket: slot !== null && Number.isInteger(socket) && socket >= 0 ? socket : null,
    // A third set's pick on a character with two: the first.
    set: set === '2' ? 2 : set === '3' && sets === 3 ? 3 : 1,
    sets,
    ring3: params.get(RING3) === '1',
    charm: params.get(CHARM) === '1',
    // Known rules only, in the sheet's order.
    rules: OFF_HAND_RULES.filter((rule) => (params.get(RULES) ?? '').split(',').includes(rule)),
  };
}

export function withPaperdollPick(href: string, pick: PaperdollPick): string {
  const url = new URL(href);

  for (const [key, value] of [
    [SLOT, pick.slot],
    [SOCKET, pick.socket === null ? null : String(pick.socket)],
    [SET, pick.set === 1 ? null : String(pick.set)],
    [SETS, pick.sets === 3 ? '3' : null],
    [RING3, pick.ring3 ? '1' : null],
    [CHARM, pick.charm ? '1' : null],
    [RULES, pick.rules.length > 0 ? pick.rules.join(',') : null],
  ] as const) {
    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}
