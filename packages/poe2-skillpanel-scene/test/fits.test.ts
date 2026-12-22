/** The extractors' data fits the shapes skillpanel-scene reads. */

import type { GemData } from '@poe2-toolkit/gem-extractor';
import type { SkillPanelData } from '@poe2-toolkit/skillpanel-extractor';
import { describe, expectTypeOf, it } from 'vitest';

import type { PanelLayout, SkillPanelSceneData } from '../src/index';

describe('the shapes skillpanel-scene reads', () => {
  it("takes skillpanel-extractor's window and gem-extractor's whole data", () => {
    expectTypeOf<SkillPanelData>().toMatchTypeOf<PanelLayout>();
    expectTypeOf<GemData & { layout: SkillPanelData }>().toMatchTypeOf<SkillPanelSceneData>();
  });
});
