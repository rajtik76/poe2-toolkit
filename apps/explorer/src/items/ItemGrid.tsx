import { ItemIcon } from './ItemIcon';
import type { ItemEntry } from './itemQuery';

/** Every listed item by its icon, the PNGs item-extractor decoded. A click picks the item. */
export function ItemGrid({ items, artUrl, onPick }: { items: readonly ItemEntry[]; artUrl: (reference: string) => string; onPick: (id: string) => void }) {
  return (
    <ul className="item-grid">
      {items.map(({ id, name, item }) => (
        <li key={id}>
          <button type="button" title={`${name}\n${id}`} aria-label={name} onClick={() => onPick(id)}>
            <ItemIcon item={item} url={artUrl} />
          </button>
        </li>
      ))}
    </ul>
  );
}
