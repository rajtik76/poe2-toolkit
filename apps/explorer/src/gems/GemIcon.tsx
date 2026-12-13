import type { Gem } from '@poe2-toolkit/gem-extractor';

/**
 * A gem's picture: its skill icon, or its item art for a gem with no icon (the README's `icon ?? itemArt`), or an empty
 * square of the same size when the data has neither. Which one shows is the only choice made here; both stay as they
 * are in the Gem tab.
 */
export function GemIcon({ gem, url }: { gem: Gem; url: (reference: string) => string }) {
  const reference = gem.icon ?? gem.itemArt;

  return reference === null ? (
    <span className="gem-icon" aria-hidden="true" />
  ) : (
    <img className="gem-icon" src={url(reference)} alt="" loading="lazy" />
  );
}
