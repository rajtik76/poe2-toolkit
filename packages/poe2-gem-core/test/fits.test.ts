/** gem-extractor's data fits the shapes gem-core reads. */

import type { GemData } from '@poe2-toolkit/gem-extractor';
import { describe, expectTypeOf, it } from 'vitest';

import type { GemCoreData, GrantedSkillData } from '../src/index';

describe('the shapes gem-core reads', () => {
  it("takes gem-extractor's whole data", () => {
    expectTypeOf<GemData>().toMatchTypeOf<GemCoreData>();
    expectTypeOf<GemData>().toMatchTypeOf<GrantedSkillData>();
  });
});
