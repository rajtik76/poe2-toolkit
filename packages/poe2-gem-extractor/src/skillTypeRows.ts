/** Reads skill types and support rules from the GGPK rows. Internal: not exported from the package. */

import type { SkillTypes, SupportRule } from '@poe2-toolkit/gem-core';
import type { ActiveSkillRow, ActiveSkillTypeRow, GrantedEffectRow } from './rows.js';

/** Builds the skill types and support rules of `GrantedEffects` rows, naming each type by its `ActiveSkillType.Id`. A missing row has neither. */
export function createSkillTypes(ActiveSkillType: readonly ActiveSkillTypeRow[]): {
  skillTypes: (granted: GrantedEffectRow | undefined, active: ActiveSkillRow | undefined) => SkillTypes | null;
  supportRule: (granted: GrantedEffectRow | undefined) => SupportRule | null;
} {
  // A type with no id keeps its place as `#<row>`: the lists are expressions, so dropping a value would hand an operator
  // another operand, and an emptied `requires` would read as any skill. The same row names the same way on both sides.
  const names = (indexes: readonly number[] | undefined): string[] =>
    (indexes ?? []).map((index) => ActiveSkillType[index]?.Id || `#${index}`);

  return {
    skillTypes: (granted, active) => !granted || granted.IsSupport ? null : {
      types: names(active?.ActiveSkillTypes),
      minionTypes: names(active?.MinionActiveSkillTypes),
      cannotBeSupported: Boolean(granted.CannotBeSupported),
    },
    supportRule: (granted) => !granted?.IsSupport ? null : {
      requires: names(granted.AllowedActiveSkillTypes),
      excludes: names(granted.ExcludedActiveSkillTypes),
      adds: names(granted.AddedActiveSkillTypes),
      addsMinion: names(granted.AddedMinionActiveSkillTypes),
      gemsOnly: Boolean(granted.SupportsGemsOnly),
      ignoreMinionTypes: Boolean(granted.IgnoreMinionTypes),
    },
  };
}
