/** What the values some stats look up stand for: the texts the game's client writes in place of a number ("Legacy of Jade"). */

import { gemNameWithoutSlots } from '@poe2-toolkit/ggpk';
import type { GgpkSource } from '@poe2-toolkit/ggpk';
import type { StatValueNames } from '@poe2-toolkit/ggpk/stat-descriptions';

interface DisplayRow { DisplayText: string }
/** `AffinityTier` indexes `AffinityTiers`; `Key` is the affinity's number in its tier, `Id` its name. */
interface AffinityRow { AffinityTier: number; Key: number; Id: string }
interface AffinityTierRow { Id: string }
/** `SkillGems` index `SkillGems`: one for each number. */
interface UniqueStatGemRow { Index: number; SkillGems: number[] }
interface SkillGemRow { BaseItemType: number }
interface BaseItemTypeRow { Name: string }

/** The rows' texts by their place, the first 1. */
const byPlace = (rows: readonly DisplayRow[]): Record<number, string> => Object.fromEntries(rows.map(({ DisplayText }, at) => [at + 1, DisplayText]));

/**
 * The names by the lookup a line of the description file has for them, and the value: Mageblood's legacies, the keystone of a
 * Flesh Crucible, the affinities of Pale Sovereign's Demand, the skill of a Prism of Belief.
 */
export async function buildValueNames(source: GgpkSource): Promise<StatValueNames> {
  const table = async <Row>(name: string): Promise<Row[]> => (await source.table(name)) as Row[];
  const affinities = await table<AffinityRow>('Affinities');
  const tiers = await table<AffinityTierRow>('AffinityTiers');
  const gems = await table<SkillGemRow>('SkillGems');
  const bases = await table<BaseItemTypeRow>('BaseItemTypes');

  return {
    mages_legacy_index: byPlace(await table('UniqueMagesLegacy')),
    passive_keystone_index: byPlace(await table('PassiveKeystoneList')),
    // Every key of a row points at a row of its table.
    specific_skill: Object.fromEntries((await table<UniqueStatGemRow>('SkillGemsForUniqueStat')).map(({ Index, SkillGems }) => [Index, gemNameWithoutSlots(bases[gems[SkillGems[0]!]!.BaseItemType]!.Name)])),
    // The tiers are Lesser, Medium and Greater, as the lookups are named.
    ...Object.fromEntries(tiers.map(({ Id }, tier) => [`${Id.toLowerCase()}_affinity`, Object.fromEntries(affinities.filter(({ AffinityTier }) => AffinityTier === tier).map((affinity) => [affinity.Key, affinity.Id]))])),
  };
}
