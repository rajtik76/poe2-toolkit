import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import type { NodeKind, TreeData } from '@poe2-toolkit/tree-core';
import { useMemo, useState } from 'react';
import { gemTooltipArtUrl } from '../data/gemTooltip';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import type { GemsState } from '../data/useGems';
import { levelsOf, shownLevel } from '../gems/gemQuery';
import { BarCell, SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { useDebounced } from '../ui/useDebounced';
import { TooltipPanel } from './TooltipPanel';
import { gemChips, gemRows, keywordRows, nodeRows, ofKinds, rowKinds } from './tooltipQuery';
import type { TooltipRow } from './tooltipQuery';
import { TooltipSidebar } from './TooltipSidebar';
import type { TooltipList } from './TooltipSidebar';
import { tooltipStages } from './tooltipStages';
import type { TooltipStages } from './tooltipStages';
import { pickId } from './urlState';
import type { TooltipPick } from './urlState';

export interface TooltipsScreenProps {
  tree: TreeData;
  tooltips: TooltipSource;
  /** Where the data is served from: the tooltip bundle under `tooltips/`, the gems under `gems/`, each with its `icons/`. */
  base: string;
  /** The gems, loaded once the gem list is asked for. */
  gems: GemsState;
  /** Asks for the gems: the gem list opened. */
  onWantGems: () => void;
  initialPick: TooltipPick | null;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: TooltipPick) => void;
}

const SEARCH_DEBOUNCE_MS = 200;

function rowKey(pick: TooltipPick | null): string | null {
  if (pick === null) {
    return null;
  }

  return `${pick.kind}-${pickId(pick)}`;
}

/** Every tooltip the toolkit draws, one at a time: the list, the tooltip as an app shows it, and its packages' stages. */
const INITIAL_LIST: Record<TooltipPick['kind'], TooltipList> = { node: 'tree', keyword: 'keywords', gem: 'gems' };

/** The level select's value for the whole range. */
const RANGE = 'range';

export function TooltipsScreen({ tree, tooltips, base, gems, onWantGems, initialPick, onPick }: TooltipsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [list, setListState] = useState<TooltipList>(initialPick === null ? 'tree' : INITIAL_LIST[initialPick.kind]);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<NodeKind>>(new Set());
  const [gemPicked, setGemPicked] = useState<ReadonlySet<string>>(new Set());
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const setList = (next: TooltipList) => {
    if (next === 'gems') {
      onWantGems();
    }

    setListState(next);
  };
  // Every kind the tree has, whatever the search: a chip never disappears under the pointer.
  const kindOptions = useMemo(() => rowKinds(nodeRows(tree, '')), [tree]);
  const rows = useMemo(() => {
    if (list === 'gems') {
      return gems.source === null ? [] : gemRows(gems.source.gems, settledQuery, gemPicked);
    }

    return list === 'tree' ? ofKinds(nodeRows(tree, settledQuery), kinds) : keywordRows(tooltips.data, settledQuery);
  }, [list, tree, tooltips, gems.source, settledQuery, kinds, gemPicked]);
  const gemChipOptions = useMemo(() => (gems.source === null ? [] : gemChips(gems.source.gems)), [gems.source]);

  const toggled = <T,>(set: ReadonlySet<T>, value: T): Set<T> => {
    const next = new Set(set);

    if (!next.delete(value)) {
      next.add(value);
    }

    return next;
  };
  const chips = list === 'tree' ? kindOptions : list === 'gems' ? gemChipOptions : [];
  const picked: ReadonlySet<string> = list === 'tree' ? kinds : gemPicked;
  const toggleChip = (chip: string) => {
    if (list === 'tree') {
      setKinds(toggled(kinds, chip as NodeKind));
    } else {
      setGemPicked(toggled(gemPicked, chip));
    }
  };
  // Tooltip data from before gem tooltips lacks the game texts a gem's tooltip reads: the error shows, the sheet stays.
  const built = useMemo((): { stages: TooltipStages | null; error: string | null } => {
    try {
      return { stages: pick === null ? null : tooltipStages(pick, tree, tooltips.data, gems.source), error: null };
    } catch (error) {
      return { stages: null, error: String(error) };
    }
  }, [pick, tree, tooltips, gems.source]);
  const { stages } = built;
  // A gem's own hover image is gem-extractor's; the rest of the art is tooltip-extractor's.
  const artUrl = useMemo(
    () =>
      stages?.input.kind === 'gem'
        ? gemTooltipArtUrl(`${base}/gems`, `${base}/tooltips`, stages.input.gem)
        : tooltipArtUrl(`${base}/tooltips`),
    [stages, base],
  );
  const waiting = pick?.kind === 'gem' && gems.source === null;

  const choose = (next: TooltipPick) => {
    setPick(next);
    onPick(next);
  };

  const select = (row: TooltipRow) => {
    if (row.kind === 'keyword') {
      choose({ kind: 'keyword', id: row.id });
    } else if (row.kind === 'gem') {
      // The level asked for, as near as the new gem has it (as the gems sheet keeps it); a gem row exists only with the gems.
      const wanted = pick?.kind === 'gem' ? pick.level : null;
      const source = gems.source!;
      const level = wanted === null ? undefined : shownLevel(levelsOf(source.scaling[row.id], source.requirements[row.id]), wanted);

      choose({ kind: 'gem', key: row.id, level: level ?? null });
    } else {
      choose({ kind: 'node', skill: Number(row.id) });
    }
  };
  const levels =
    pick?.kind === 'gem' && gems.source !== null ? levelsOf(gems.source.scaling[pick.key], gems.source.requirements[pick.key]) : [];

  return (
    <SheetScreen
      bar={
        <SheetBar
          sheet="tooltips"
          stats={`${Object.keys(tree.nodes).length} nodes · ${Object.keys(tooltips.data.keywords).length} keywords`}
        >
          {pick?.kind === 'gem' && levels.length > 0 && (
            <BarCell>
              <Field label="Gem level">
                {(id) => (
                  <Select
                    value={pick.level === null ? RANGE : String(pick.level)}
                    options={[{ value: RANGE, label: 'Range' }, ...levels.map((value) => ({ value: String(value), label: String(value) }))]}
                    onChange={(value) => choose({ ...pick, level: value === RANGE ? null : Number(value) })}
                    labelledBy={id}
                  />
                )}
              </Field>
            </BarCell>
          )}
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
            chips={chips}
            picked={picked}
            onToggleChip={toggleChip}
            rows={rows}
            selected={rowKey(pick)}
            onPick={select}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <TooltipStage
          stages={stages}
          data={tooltips}
          artUrl={artUrl}
          waiting={built.error === null ? (waiting ? gems.error ?? 'Loading the gems...' : null) : `The tooltip did not build: ${built.error}`}
        />
      }
      right={{
        label: 'detail panel',
        content: (hide) => (
          <TooltipPanel pick={waiting ? null : pick} stages={stages} error={built.error} artUrl={artUrl} patch={tooltips.patch} onHide={hide} />
        ),
      }}
    />
  );
}

/** The picked tooltip as an app draws it, with the pin a reader can try. */
function TooltipStage({
  stages,
  data,
  artUrl,
  waiting,
}: {
  stages: TooltipStages | null;
  data: TooltipSource;
  artUrl: (reference: string) => string;
  /** What the gems' load says while a gem's tooltip waits for it. */
  waiting: string | null;
}) {
  const pin = useTooltipPin();

  return (
    <div className="tooltip-stage">
      {stages === null ? (
        <p className="caption">{waiting ?? 'Pick a tooltip in the list.'}</p>
      ) : (
        <div className="tooltip-frame">
          <TooltipView tooltip={stages.tooltip} data={data.data} artUrl={artUrl} pin={{ pinned: pin.pinned, onToggle: pin.toggle }} />
        </div>
      )}
    </div>
  );
}
