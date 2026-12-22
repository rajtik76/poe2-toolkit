import type { Fetchers } from './fetchers';
import { loadSkillpanelSource } from './skillpanelBundle';
import type { SkillpanelSource } from './skillpanelBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type SkillpanelState = SourceState<SkillpanelSource>;

/** Loads the skills window extractor's output once. */
export function useSkillpanel(base: string, fetchers: Fetchers): SkillpanelState {
  return useSource(loadSkillpanelSource, base, fetchers);
}
