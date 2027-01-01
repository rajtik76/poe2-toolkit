/** The entries whose code moved to another package: they still give it, by every name they had. */

import * as moved from '@poe2-toolkit/gem-core';
import { describe, expect, it } from 'vitest';

import * as quality from '../src/quality';
import * as skillTypes from '../src/skillTypes';
import * as supportRequirement from '../src/supportRequirement';

describe('the deprecated entries', () => {
  it('quality is gem-core, as far as it went', () => {
    expect(Object.keys(quality).sort()).toEqual(['RANGE_QUALITY', 'bonusLines', 'bonusRange', 'qualityLines']);
    expect(moved).toMatchObject(quality);
  });

  it('skill-types is gem-core, as far as it went', () => {
    expect(Object.keys(skillTypes).sort()).toEqual(['canSupport', 'panelSkill', 'supportPanel', 'typeExpressionMatches', 'withSupportTypes']);
    expect(moved).toMatchObject(skillTypes);
  });

  it('support-requirement is gem-core, as far as it went', () => {
    expect(Object.keys(supportRequirement).sort()).toEqual(['SUPPORT_ATTRIBUTE_POINTS', 'supportBrackets', 'supportRequirement']);
    expect(moved).toMatchObject(supportRequirement);
  });
});
