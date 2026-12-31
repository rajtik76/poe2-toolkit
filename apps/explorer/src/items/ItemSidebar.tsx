import { Chips } from '../ui/Chips';
import { activeOf, FilterMenu } from '../ui/FilterMenu';
import { Filters, SearchField } from '../ui/Filters';
import { Sidebar } from '../ui/Sidebar';
import { VirtualList } from '../ui/VirtualList';
import { ItemIcon } from './ItemIcon';
import type { ItemEntry } from './itemQuery';

export interface ItemSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  /** Gear only: what item-extractor gives a gear category. */
  gear: boolean;
  onToggleGear: () => void;
  /** The gear categories, the slot chips. */
  categories: readonly string[];
  pickedCategories: ReadonlySet<string>;
  onToggleCategory: (category: string) => void;
  rarities: readonly string[];
  pickedRarities: ReadonlySet<string>;
  onToggleRarity: (rarity: string) => void;
  items: readonly ItemEntry[];
  /** The picked item's id; null while the grid is shown. */
  picked: string | null;
  onPick: (id: string | null) => void;
  artUrl: (reference: string) => string;
  onHide: () => void;
}

const ROW_HEIGHT = 44;

/** The one chip of the gear filter. */
const GEAR_ONLY = ['gear only'];

/** The grid, then every item the search and the filters keep, by name, with its class, and of several bases of a name what tells them apart. */
export function ItemSidebar(props: ItemSidebarProps) {
  const gear = new Set(props.gear ? GEAR_ONLY : []);

  return (
    <Sidebar title={`${props.items.length} items`} label="item list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Name, id or class" value={props.query} onChange={props.onQuery} />
        <FilterMenu
          active={[
            ...activeOf(GEAR_ONLY, gear, props.onToggleGear),
            ...activeOf(props.categories, props.pickedCategories, props.onToggleCategory),
            ...activeOf(props.rarities, props.pickedRarities, props.onToggleRarity),
          ]}
        >
          <Chips label="Show" values={GEAR_ONLY} picked={gear} onToggle={props.onToggleGear} />
          <Chips label="Rarity" values={props.rarities} picked={props.pickedRarities} onToggle={props.onToggleRarity} />
          <Chips label="Slot" values={props.categories} picked={props.pickedCategories} onToggle={props.onToggleCategory} />
        </FilterMenu>
      </Filters>
      <button type="button" className="node-row bundle-row" aria-current={props.picked === null} onClick={() => props.onPick(null)}>
        <span className="name">All items</span>
        <span className="id">grid</span>
      </button>
      <VirtualList
        items={props.items}
        rowHeight={ROW_HEIGHT}
        renderRow={({ id, name, item, detail }) => (
          <button type="button" className="node-row item-row" title={id} aria-current={id === props.picked} onClick={() => props.onPick(id)}>
            <ItemIcon item={item} url={props.artUrl} />
            <span className="gem-names">
              <span className="name">{name}</span>
              <span className="id">{detail}</span>
            </span>
          </button>
        )}
      />
    </Sidebar>
  );
}
