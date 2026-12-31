import { Chips } from '../ui/Chips';
import { activeOf, FilterMenu } from '../ui/FilterMenu';
import { Filters, SearchField } from '../ui/Filters';
import { Label } from '../ui/Label';
import type { Segment } from '../ui/SegmentedControl';
import { Sidebar } from '../ui/Sidebar';
import { VirtualList } from '../ui/VirtualList';
import type { TooltipRow } from './tooltipQuery';

/** Where the listed tooltips come from. */
export type TooltipList = 'tree' | 'keywords' | 'gems' | 'augments' | 'items';

export const TOOLTIP_LISTS: readonly Segment<TooltipList>[] = [
  { value: 'tree', label: 'Tree' },
  { value: 'keywords', label: 'Keywords' },
  { value: 'gems', label: 'Gems' },
  { value: 'augments', label: 'Augments' },
  { value: 'items', label: 'Items' },
];

export interface TooltipSidebarProps {
  /** The list shown, switched in the sheet's bar. */
  list: TooltipList;
  query: string;
  onQuery: (query: string) => void;
  /**
   * The chips to filter the list by: node kinds on the tree list (each draws its own header or none), a gem's kind and
   * lineage on the gem list, an augment's type on the augment list, an item's rarity on the item list.
   */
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
  tree: 'Name, stat or id',
  keywords: 'Keyword',
  gems: 'Name or key',
  augments: 'Name',
  items: 'Name or class',
};

/** The heading of a row's second column: the id, the key, an augment's type or an item's class. */
const COLUMN_LABELS: Record<TooltipList, string> = {
  tree: 'Id',
  keywords: 'Key',
  gems: 'Key',
  augments: 'Type',
  items: 'Class',
};

export function TooltipSidebar(props: TooltipSidebarProps) {
  return (
    <Sidebar title={`Tooltip list · ${props.rows.length} items`} label="tooltip list" onHide={props.onHide}>
      <Filters>
        <SearchField label={SEARCH_LABELS[props.list]} value={props.query} onChange={props.onQuery} />
        {props.chips.length > 0 && (
          <FilterMenu active={activeOf(props.chips, props.picked, props.onToggleChip)}>
            <Chips label="Show" values={props.chips} picked={props.picked} onToggle={props.onToggleChip} />
          </FilterMenu>
        )}
      </Filters>
      <VirtualList
        items={props.rows}
        rowHeight={ROW_HEIGHT}
        header={
          <div className="node-columns">
            <Label>Name</Label>
            <Label>{COLUMN_LABELS[props.list]}</Label>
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
            <span className="id">{row.detail ?? row.id}</span>
          </button>
        )}
      />
    </Sidebar>
  );
}
