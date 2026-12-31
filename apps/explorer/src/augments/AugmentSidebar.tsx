import { Chips } from '../ui/Chips';
import { activeOf, FilterMenu } from '../ui/FilterMenu';
import { Filters, SearchField } from '../ui/Filters';
import { FilterSelect } from '../ui/FilterSelect';
import { Sidebar } from '../ui/Sidebar';
import { toggled } from '../ui/toggled';
import { VirtualList } from '../ui/VirtualList';
import { AugmentIcon } from './AugmentIcon';
import type { AugmentEntry } from './augmentQuery';

export interface AugmentSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  /** The augments' kinds, the kind chips. */
  kinds: readonly string[];
  pickedKinds: ReadonlySet<string>;
  onToggleKind: (kind: string) => void;
  /** The slots the augments' effects name, the slot select's options. */
  slots: readonly string[];
  pickedSlots: ReadonlySet<string>;
  onSlots: (slots: ReadonlySet<string>) => void;
  augments: readonly AugmentEntry[];
  /** The picked augment's id; null while the grid is shown. */
  picked: string | null;
  onPick: (id: string | null) => void;
  artUrl: (reference: string) => string;
  onHide: () => void;
}

const ROW_HEIGHT = 44;

/** The grid, then every augment the search and the filters keep, by name, with its kind. */
export function AugmentSidebar(props: AugmentSidebarProps) {
  return (
    <Sidebar title={`Augments · ${props.augments.length}`} label="augment list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Name or effect" value={props.query} onChange={props.onQuery} />
        <FilterMenu
          active={[
            ...activeOf(props.kinds, props.pickedKinds, props.onToggleKind),
            ...activeOf(props.slots, props.pickedSlots, (slot) => props.onSlots(toggled(props.pickedSlots, slot)), (slot) => `slot ${slot}`),
          ]}
        >
          <Chips label="Kind" values={props.kinds} picked={props.pickedKinds} onToggle={props.onToggleKind} />
          <FilterSelect label="Slot" any="Any slot" values={props.slots} picked={props.pickedSlots} onChange={props.onSlots} />
        </FilterMenu>
      </Filters>
      <button type="button" className="node-row bundle-row" aria-current={props.picked === null} onClick={() => props.onPick(null)}>
        <span className="name">All augments</span>
        <span className="id">grid</span>
      </button>
      <VirtualList
        items={props.augments}
        rowHeight={ROW_HEIGHT}
        renderRow={({ id, name, augment }) => (
          <button type="button" className="node-row item-row" aria-current={id === props.picked} onClick={() => props.onPick(id)}>
            <AugmentIcon augment={augment} url={props.artUrl} />
            <span className="gem-names">
              <span className="name">{name}</span>
              <span className="id">{augment.type ?? 'no kind'}</span>
            </span>
          </button>
        )}
      />
    </Sidebar>
  );
}
