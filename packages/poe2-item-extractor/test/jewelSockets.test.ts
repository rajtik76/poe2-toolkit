import { describe, expect, it } from 'vitest';

import { UNIQUE_JEWEL_SOCKETS, uniqueJewelSockets } from '../src/jewelSockets';

const ONLY_RUBY = 'local_can_socket_x_ruby_jewels_exclude_disallowed_types';
const JEWELS = ['Ruby', 'Emerald', 'Sapphire', 'Diamond'];

describe('uniqueJewelSockets', () => {
  it("gives a listed unique its count, and the jewels its mod's stats name", () => {
    const stats = (mod: string) => (mod === 'UniqueLoreweaveSekhemasResolveRuby1' ? ['some_other_stat', ONLY_RUBY] : undefined);

    expect(uniqueJewelSockets('Tabula Rasa', stats, JEWELS)).toEqual({ count: 6, only: null });
    expect(uniqueJewelSockets("Sekhema's Resolve Fire", stats, JEWELS)).toEqual({ count: 1, only: ['Ruby'] });
  });

  it('gives a unique not listed none, a name like an Object member too', () => {
    expect(uniqueJewelSockets('Behemoth', () => [], JEWELS)).toBeNull();
    expect(uniqueJewelSockets('constructor', () => [], JEWELS)).toBeNull();
  });

  it('throws where the data no longer has what the list names', () => {
    expect(() => uniqueJewelSockets("Sekhema's Resolve Fire", () => undefined, JEWELS)).toThrow(/no mod UniqueLoreweaveSekhemasResolveRuby1/);
    expect(() => uniqueJewelSockets("Sekhema's Resolve Fire", () => ['base_maximum_life'], JEWELS)).toThrow(/names no jewel$/);
    expect(() => uniqueJewelSockets("Sekhema's Resolve Fire", () => [ONLY_RUBY], ['Emerald'])).toThrow(/names no jewel base/);
  });

  it('lists a count of at least one for each unique', () => {
    expect(Object.values(UNIQUE_JEWEL_SOCKETS).every(({ count }) => count >= 1)).toBe(true);
  });
});
