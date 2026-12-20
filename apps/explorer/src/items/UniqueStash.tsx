import type { Item, ItemShowIfEmpty } from '@poe2-toolkit/item-extractor';

/** Where the stash tab hides a slot while it is empty, in words: "Standard", "the league", both or none. */
function hiddenIn({ standard, league }: ItemShowIfEmpty): string {
  const where = [...(standard ? [] : ['Standard']), ...(league ? [] : ['the league'])];

  return where.length === 0 ? 'shown in Standard and the league' : `hidden in ${where.join(' and ')}`;
}

/**
 * A unique's art variants and whether the unique stash tab shows its empty slot (item-extractor's `variants` and
 * `showIfEmpty`); nothing for a base.
 */
export function UniqueStash({ item, url }: { item: Item; url: (reference: string) => string }) {
  if (item.variants === null || item.showIfEmpty === null) {
    return null;
  }

  return (
    <>
      <p className="caption">{`Stash tab · its empty slot ${hiddenIn(item.showIfEmpty)} (showIfEmpty)`}</p>
      {item.variants.length > 1 && (
        <>
          <p className="caption">{`Variants · ${item.variants.length}, the first its icon (variants)`}</p>
          <div className="item-variants">
            {item.variants.map((variant, i) => {
              const label = `Variant ${i + 1} · ${hiddenIn(variant.showIfEmpty)}`;

              return variant.icon === null ? (
                <span key={i} className="item-icon" title={label} aria-label={label} />
              ) : (
                <img key={i} className="item-icon" src={url(variant.icon)} alt={label} title={label} />
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
