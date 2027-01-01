/** The entries whose code moved to another package: they still give it, by every name they had. */

import * as moved from '@poe2-toolkit/mod-core';
import { describe, expect, it } from 'vitest';

import * as rolls from '../src/rolls';
import * as values from '../src/values';

describe('the deprecated entries', () => {
  it('rolls is mod-core, as far as it went', () => {
    expect(Object.keys(rolls).sort()).toEqual(['AFFIX_LIMITS', 'MOD_COUNTS', 'addableMods', 'boneFits', 'canBloodforge', 'canCorrupt', 'canDesecrate', 'canRoll', 'checkModSources', 'countedMod', 'enchantmentKind', 'essenceSources', 'fitsItemLevel', 'gameTier', 'genesisTreeSources', 'goesOn', 'isBloodforged', 'isDesecrated', 'isVaalUnique', 'liquidEmotionSources', 'modLadders', 'rollMods', 'rollValues', 'rollWeight', 'sourceFits', 'spawnLevel', 'spawnWeight', 'stonefistSources']);
    expect(moved).toMatchObject(rolls);
  });

  it('values is mod-core, as far as it went', () => {
    expect(Object.keys(values).sort()).toEqual(['rawModValues']);
    expect(moved).toMatchObject(values);
  });
});
