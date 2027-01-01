/** The entries whose code moved to another package: they still give it, by every name they had. */

import * as moved from '@poe2-toolkit/stat-descriptions';
import { describe, expect, it } from 'vitest';

import * as statDescriptions from '../../src/statDescriptions';

describe('the deprecated entries', () => {
  it('stat-descriptions is stat-descriptions, as far as it went', () => {
    expect(Object.keys(statDescriptions).sort()).toEqual(['blockStats', 'buildStatIndex', 'csdInclude', 'gameDecimals', 'inUnit', 'isPassiveStat', 'mergeRangeLine', 'mergeRolledLine', 'pickStatDescriptions', 'renderBlock', 'renderRange', 'renderRolled', 'shownRange', 'shownUnits', 'shownValues', 'statIndexOf', 'statOrder', 'statValueNames', 'unknownHandlers']);
    expect(moved).toMatchObject(statDescriptions);
  });
});
