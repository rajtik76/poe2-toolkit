import { Field } from '../ui/Field';
import { SearchInput } from '../ui/SearchInput';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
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

/** A row of chips for one filter, under its label. */
function Chips({ label, values, picked, onToggle }: { label: string; values: readonly string[]; picked: ReadonlySet<string>; onToggle: (value: string) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="kinds" role="group" aria-labelledby={id}>
          {values.map((value) => (
            <ToggleChip key={value} pressed={picked.has(value)} onClick={() => onToggle(value)}>
              {value}
            </ToggleChip>
          ))}
        </div>
      )}
    </Field>
  );
}

/** The grid, then every item the search and the filters keep, by name, with its class. */
export function ItemSidebar(props: ItemSidebarProps) {
  return (
    <Sidebar title={`Items · ${props.items.length}`} label="item list" onHide={props.onHide}>
      <div className="filters item-filters">
        <Field label="Search name / class">{(id) => <SearchInput value={props.query} onChange={props.onQuery} labelledBy={id} />}</Field>
        <Field label="Show">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              <ToggleChip pressed={props.gear} onClick={props.onToggleGear}>
                gear only
              </ToggleChip>
            </div>
          )}
        </Field>
        <Chips label="Slot" values={props.categories} picked={props.pickedCategories} onToggle={props.onToggleCategory} />
        <Chips label="Rarity" values={props.rarities} picked={props.pickedRarities} onToggle={props.onToggleRarity} />
      </div>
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
