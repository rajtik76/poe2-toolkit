import type { Item } from '@poe2-toolkit/item-extractor';

/** An item's icon, as item-extractor decoded it; an empty square for an item without one. Loaded once on screen. */
export function ItemIcon({ item, url }: { item: Item; url: (reference: string) => string }) {
  return item.icon === null ? <span className="item-icon" aria-hidden /> : <img className="item-icon" src={url(item.icon)} alt="" loading="lazy" />;
}
