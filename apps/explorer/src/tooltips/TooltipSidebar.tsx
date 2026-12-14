import type { NodeKind } from '@poe2-toolkit/tree-core';
import { Field } from '../ui/Field';
import { Label } from '../ui/Label';
import { SearchInput } from '../ui/SearchInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import type { Segment } from '../ui/SegmentedControl';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { VirtualList } from '../ui/VirtualList';
import type { TooltipRow } from './tooltipQuery';

/** Where the listed tooltips come from. Gems and items have no tooltips in the toolkit yet. */
export type TooltipList = 'tree' | 'keywords' | 'gems' | 'items';

const LATER = 'Coming later: the toolkit draws no tooltips for these yet';

export const TOOLTIP_LISTS: readonly Segment<TooltipList>[] = [
  { value: 'tree', label: 'Tree' },
  { value: 'keywords', label: 'Keywords' },
  { value: 'gems', label: 'Gems', unavailable: LATER },
  { value: 'items', label: 'Items', unavailable: LATER },
];

export interface TooltipSidebarProps {
  list: TooltipList;
  onList: (list: TooltipList) => void;
  query: string;
  onQuery: (query: string) => void;
  /** The node kinds to filter by, on the tree list: each draws its own tooltip header or none. */
  kinds: readonly NodeKind[];
  picked: ReadonlySet<NodeKind>;
  onToggleKind: (kind: NodeKind) => void;
  rows: readonly TooltipRow[];
  /** The picked row's key. */
  selected: string | null;
  onPick: (row: TooltipRow) => void;
  onHide: () => void;
}

const ROW_HEIGHT = 34;

export function TooltipSidebar(props: TooltipSidebarProps) {
  return (
    <Sidebar title={`Tooltip list · ${props.rows.length} items`} label="tooltip list" onHide={props.onHide}>
      <div className="filters">
        <Field label="Tooltips of">
          {(id) => <SegmentedControl value={props.list} segments={TOOLTIP_LISTS} onChange={props.onList} labelledBy={id} />}
        </Field>
        <p className="list-note">Gems and items: their tooltips come with the toolkit's next releases.</p>
        <Field label={props.list === 'tree' ? 'Search name / stat / id' : 'Search keyword'}>
          {(id) => <SearchInput value={props.query} onChange={props.onQuery} labelledBy={id} />}
        </Field>
        {props.list === 'tree' && (
          <div className="kinds">
            {props.kinds.map((kind) => (
              <ToggleChip key={kind} pressed={props.picked.has(kind)} onClick={() => props.onToggleKind(kind)}>
                {kind}
              </ToggleChip>
            ))}
          </div>
        )}
      </div>
      <VirtualList
        items={props.rows}
        rowHeight={ROW_HEIGHT}
        header={
          <div className="node-columns">
            <Label>Name</Label>
            <Label>{props.list === 'tree' ? 'Id' : 'Key'}</Label>
          </div>
        }
        renderRow={(row) => (
          <button
            type="button"
            className="node-row"
            aria-current={row.key === props.selected}
            title={row.kind}
            onClick={() => props.onPick(row)}
          >
            <span className="name">{row.name}</span>
            <span className="id">{row.id}</span>
          </button>
        )}
      />
    </Sidebar>
  );
}
