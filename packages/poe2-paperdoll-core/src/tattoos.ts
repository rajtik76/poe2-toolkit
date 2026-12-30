/**
 * The runes tattooed on the body, in the sockets the Martial Artist's Runic Meridians gives ("Tattooed Runes"): which rune
 * goes in which, and what those in them give. The passive gives the sockets: without it a character keeps the runes and
 * they do nothing.
 */

import { augmentSlots } from '@poe2-toolkit/item-core';

import type { PaperdollCoreData, TattooProblem, WornTattoo } from './types.js';

/** The slots of a rune that apply in a socket: those of its item class, of all armour and of all equipment. */
function slotsIn(data: PaperdollCoreData, itemClass: string, name: string): string[] {
  const augment = data.augments !== undefined && Object.hasOwn(data.augments, name) ? data.augments[name]! : null;

  return augment?.canSocketInMartialArtistSlots === true ? augmentSlots({ itemClass, classFlags: ['ARMOUR'] }, augment) : [];
}

/**
 * Why the rune of that name does not go in the socket on the body at `index`, or `null` when it does: the game lets it on
 * the body (`canSocketInMartialArtistSlots`) and it has a line for the socket's item class, for armour or for any
 * equipment. Whether the character has the sockets is not asked, nor a rune's limit: whether the game counts it over the
 * five was not seen.
 */
export function tattooProblem(data: PaperdollCoreData, index: number, name: string): TattooProblem | null {
  const socket = data.layout.tattoos?.sockets[index];

  if (socket === undefined) {
    return 'no-socket';
  }

  if (data.augments === undefined || !Object.hasOwn(data.augments, name)) {
    return 'unknown';
  }

  return slotsIn(data, socket.itemClass, name).length === 0 ? 'slot' : null;
}

/** The sockets on the body in the game's order, each with the rune given for it (`runes`, by socket) and why it does not go there. */
export function wornTattoos(data: PaperdollCoreData, runes: readonly (string | null)[]): WornTattoo[] {
  return (data.layout.tattoos?.sockets ?? []).map(({ itemClass }, index) => {
    const rune = runes[index] ?? null;

    return { itemClass, rune, slots: rune === null ? [] : slotsIn(data, itemClass, rune), problem: rune === null ? null : tattooProblem(data, index, rune) };
  });
}

/** {@link tattooStats} with the socket and the rune each value comes from. */
export function tattooSocketStats(data: PaperdollCoreData, runes: readonly (string | null)[]): { stat: string; value: number; socket: number; rune: string }[] {
  return wornTattoos(data, runes).flatMap(({ rune, slots }, socket) =>
    // A rune with slots is one the data has.
    slots.length === 0 ? [] : (data.augments![rune!]!.effectStats ?? []).flatMap((entry) => (slots.includes(entry.slot) ? entry.stats.map(({ stat, value }) => ({ stat, value, socket, rune: rune! })) : [])),
  );
}

/**
 * Each stat the runes on the body give the character, with its value, by socket; a stat two of them give comes twice. No
 * item raises them. Ask it only for a character that has the sockets: a rune left there without them does nothing.
 */
export function tattooStats(data: PaperdollCoreData, runes: readonly (string | null)[]): { stat: string; value: number }[] {
  return tattooSocketStats(data, runes).map(({ stat, value }) => ({ stat, value }));
}
