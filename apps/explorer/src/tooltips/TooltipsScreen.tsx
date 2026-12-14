import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import type { TreeData } from '@poe2-toolkit/tree-core';
import { useMemo, useState } from 'react';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { useDebounced } from '../ui/useDebounced';
import { TooltipPanel } from './TooltipPanel';
import { keywordRows, nodeRows } from './tooltipQuery';
import type { TooltipRow } from './tooltipQuery';
import { TooltipSidebar } from './TooltipSidebar';
import type { TooltipList } from './TooltipSidebar';
import { tooltipStages } from './tooltipStages';
import type { TooltipStages } from './tooltipStages';
import type { TooltipPick } from './urlState';

export interface TooltipsScreenProps {
  tree: TreeData;
  tooltips: TooltipSource;
  /** Where the tooltip bundle is served from; the PNGs sit in its `icons/`. */
  base: string;
  initialPick: TooltipPick | null;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: TooltipPick) => void;
}

const SEARCH_DEBOUNCE_MS = 200;

function rowKey(pick: TooltipPick | null): string | null {
  if (pick === null) {
    return null;
  }

  return pick.kind === 'node' ? `node-${pick.skill}` : `keyword-${pick.id}`;
}

/** Every tooltip the toolkit draws, one at a time: the list, the tooltip as an app shows it, and its packages' stages. */
export function TooltipsScreen({ tree, tooltips, base, initialPick, onPick }: TooltipsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [list, setList] = useState<TooltipList>(initialPick?.kind === 'keyword' ? 'keywords' : 'tree');
  const [query, setQuery] = useState('');
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const artUrl = useMemo(() => tooltipArtUrl(base), [base]);
  const rows = useMemo(
    () => (list === 'tree' ? nodeRows(tree, settledQuery) : keywordRows(tooltips.data, settledQuery)),
    [list, tree, tooltips, settledQuery],
  );
  const stages = useMemo(() => (pick === null ? null : tooltipStages(pick, tree, tooltips.data)), [pick, tree, tooltips]);

  const select = (row: TooltipRow) => {
    const next: TooltipPick = row.kind === 'keyword' ? { kind: 'keyword', id: row.id } : { kind: 'node', skill: Number(row.id) };

    setPick(next);
    onPick(next);
  };

  return (
    <SheetScreen
      bar={
        <SheetBar
          sheet="tooltips"
          stats={`${Object.keys(tree.nodes).length} nodes · ${Object.keys(tooltips.data.keywords).length} keywords`}
        >
          {null}
        </SheetBar>
      }
      left={{
        label: 'tooltip list',
        content: (hide) => (
          <TooltipSidebar
            list={list}
            onList={setList}
            query={query}
            onQuery={setQuery}
            rows={rows}
            selected={rowKey(pick)}
            onPick={select}
            onHide={hide}
          />
        ),
      }}
      canvas={<TooltipStage stages={stages} data={tooltips} artUrl={artUrl} />}
      right={{
        label: 'detail panel',
        content: (hide) => <TooltipPanel pick={pick} stages={stages} artUrl={artUrl} patch={tooltips.patch} onHide={hide} />,
      }}
    />
  );
}

/** The picked tooltip as an app draws it, with the pin a reader can try. */
function TooltipStage({ stages, data, artUrl }: { stages: TooltipStages | null; data: TooltipSource; artUrl: (reference: string) => string }) {
  const pin = useTooltipPin();

  return (
    <div className="tooltip-stage">
      {stages === null ? (
        <p className="caption">Pick a tooltip in the list.</p>
      ) : (
        <div className="tooltip-frame">
          <TooltipView tooltip={stages.tooltip} data={data.data} artUrl={artUrl} pin={{ pinned: pin.pinned, onToggle: pin.toggle }} />
        </div>
      )}
    </div>
  );
}
