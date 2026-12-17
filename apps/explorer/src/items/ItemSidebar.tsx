import { Chips } from '../ui/Chips';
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
  /** The picked item's name; null while the grid is shown. */
  picked: string | null;
  onPick: (name: string | null) => void;
  artUrl: (reference: string) => string;
  onHide: () => void;
}

const ROW_HEIGHT = 44;

/** The one chip of the gear filter. */
const GEAR_ONLY = ['gear only'];

/** The grid, then every item the search and the filters keep, by name, with its class. */
export function ItemSidebar(props: ItemSidebarProps) {
  return (
    <Sidebar title={`Items · ${props.items.length}`} label="item list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Search name / class" value={props.query} onChange={props.onQuery} />
        <Chips label="Show" values={GEAR_ONLY} picked={new Set(props.gear ? GEAR_ONLY : [])} onToggle={props.onToggleGear} />
        <Chips label="Slot" values={props.categories} picked={props.pickedCategories} onToggle={props.onToggleCategory} />
        <Chips label="Rarity" values={props.rarities} picked={props.pickedRarities} onToggle={props.onToggleRarity} />
      </Filters>
      <button type="button" className="node-row bundle-row" aria-current={props.picked === null} onClick={() => props.onPick(null)}>
        <span className="name">All items</span>
        <span className="id">grid</span>
      </button>
      <VirtualList
        items={props.items}
        rowHeight={ROW_HEIGHT}
        renderRow={({ name, item }) => (
          <button type="button" className="node-row item-row" aria-current={name === props.picked} onClick={() => props.onPick(name)}>
            <ItemIcon item={item} url={props.artUrl} />
            <span className="gem-names">
              <span className="name">{name}</span>
              <span className="id">{item.classLabel ?? item.itemClass ?? item.gearCategory}</span>
            </span>
          </button>
        )}
      />
    </Sidebar>
  );
}
