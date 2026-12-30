import { characterAttributes, characterResistances } from '@poe2-toolkit/paperdoll-core';
import { treeStats } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, TreeData, TreeStat } from '@poe2-toolkit/tree-core';
import { useMemo } from 'react';
import { TREE_STATS_HOW_IT_WORKS } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { CodeView } from '../inspector/JsonView';
import { StatBreakdown } from '../inspector/StatBreakdown';
import { treeStatsCode } from './codeSample';
import { treeSourceName } from './treeSourceName';

export interface TreeStatsProps {
  data: TreeData;
  allocation: BuildAllocation;
  patch: string;
}

/** What the build's tree gives, each total with its sources, and the attributes of its class with them. */
export function TreeStats({ data, allocation, patch }: TreeStatsProps) {
  // Tree data from before statValues does not say what its stats are worth.
  const stats = useMemo((): TreeStat[] | null => {
    try {
      return treeStats(data, allocation);
    } catch {
      return null;
    }
  }, [data, allocation]);
  const cls = data.classes.find(({ id }) => id === allocation.classId);
  const totals = stats === null || cls === undefined ? null : characterAttributes({ str: cls.baseStr, dex: cls.baseDex, int: cls.baseInt }, stats);

  return (
    <section aria-label="What the build gives">
      <p className="caption">
        {stats === null ? 'treeStats · needs tree data with statValues: extract it again' : 'TreeStat[] · treeStats(data, allocation): what the passives and the quest rewards of the build give, each total with its sources'}
      </p>
      {stats !== null && (
        <>
          <StatBreakdown stats={stats} nameOf={treeSourceName} />
          <CaptionedJson
            caption="CharacterResistances · characterResistances(stats): what the tree gives with no area penalty; an app adds its equipmentStats and the area's { areaPenalty }"
            value={characterResistances(stats)}
          />
          {totals !== null && (
            <CaptionedJson
              caption="attributes, notApplied · characterAttributes(base, stats): the class's own with what the tree gives; an app adds its equipmentStats. With anything in notApplied they are not certain: it changes them and is not counted"
              value={{ attributes: totals.attributes, notApplied: totals.notApplied }}
            />
          )}
        </>
      )}
      <CodeView code={treeStatsCode(patch, allocation)} />
      <HowItWorksBlock note={TREE_STATS_HOW_IT_WORKS} />
    </section>
  );
}
