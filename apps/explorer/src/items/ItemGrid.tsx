import { ItemIcon } from './ItemIcon';
import type { ItemEntry } from './itemQuery';

/** Every listed item by its icon, the PNGs item-extractor decoded. A click picks the item. */
export function ItemGrid({ items, artUrl, onPick }: { items: readonly ItemEntry[]; artUrl: (reference: string) => string; onPick: (name: string) => void }) {
  return (
    <ul className="item-grid">
      {items.map(({ name, item }) => (
        <li key={name}>
          <button type="button" title={name} aria-label={name} onClick={() => onPick(name)}>
            <ItemIcon item={item} url={artUrl} />
          </button>
        </li>
      ))}
    </ul>
  );
}
