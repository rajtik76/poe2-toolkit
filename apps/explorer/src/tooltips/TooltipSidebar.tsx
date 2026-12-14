import { Field } from '../ui/Field';
import { Label } from '../ui/Label';
import { SearchInput } from '../ui/SearchInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import type { Segment } from '../ui/SegmentedControl';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { VirtualList } from '../ui/VirtualList';
import type { TooltipRow } from './tooltipQuery';

/** Where the listed tooltips come from. Items have no tooltips in the toolkit yet. */
export type TooltipList = 'tree' | 'keywords' | 'gems' | 'items';

const LATER = 'Coming later: the toolkit draws no item tooltips yet';

export const TOOLTIP_LISTS: readonly Segment<TooltipList>[] = [
  { value: 'tree', label: 'Tree' },
  { value: 'keywords', label: 'Keywords' },
  { value: 'gems', label: 'Gems' },
  { value: 'items', label: 'Items', unavailable: LATER },
];

export interface TooltipSidebarProps {
  list: TooltipList;
  onList: (list: TooltipList) => void;
  query: string;
  onQuery: (query: string) => void;
  /** The chips to filter the list by: node kinds on the tree list (each draws its own header or none), a gem's kind and lineage on the gem list. */
  chips: readonly string[];
  picked: ReadonlySet<string>;
  onToggleChip: (chip: string) => void;
  rows: readonly TooltipRow[];
  /** The picked row's key. */
  selected: string | null;
  onPick: (row: TooltipRow) => void;
  onHide: () => void;
}

const ROW_HEIGHT = 34;

const SEARCH_LABELS: Record<TooltipList, string> = {
  tree: 'Search name / stat / id',
  keywords: 'Search keyword',
  gems: 'Search name / key',
  items: 'Search',
};

export function TooltipSidebar(props: TooltipSidebarProps) {
  return (
    <Sidebar title={`Tooltip list · ${props.rows.length} items`} label="tooltip list" onHide={props.onHide}>
      <div className="filters">
        <Field label="Tooltips of">
          {(id) => <SegmentedControl value={props.list} segments={TOOLTIP_LISTS} onChange={props.onList} labelledBy={id} />}
        </Field>
        <p className="list-note">Items: their tooltips come with the toolkit's next release.</p>
        <Field label={SEARCH_LABELS[props.list]}>
          {(id) => <SearchInput value={props.query} onChange={props.onQuery} labelledBy={id} />}
        </Field>
        {props.chips.length > 0 && (
          <div className="kinds">
            {props.chips.map((kind) => (
              <ToggleChip key={kind} pressed={props.picked.has(kind)} onClick={() => props.onToggleChip(kind)}>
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
