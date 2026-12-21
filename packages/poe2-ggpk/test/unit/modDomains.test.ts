/** The names of the mod domains, by the number a row holds. */

import { describe, expect, it } from 'vitest';

import { MOD_DOMAINS, modDomainName } from '../../src/index';

describe('modDomainName', () => {
  it('names a domain by its number from 1, null for one without a name', () => {
    expect([1, 2, 28, MOD_DOMAINS.length].map(modDomainName)).toEqual(['Item', 'Flask', 'Unveiled', 'Graft']);
    // A waystone's and a relic's, one past the list, and none.
    expect([6, 8, 39, 0, null, undefined].map(modDomainName)).toEqual([null, null, null, null, null, null]);
  });
});
