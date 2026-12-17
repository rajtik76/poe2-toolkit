import type { Rune } from '@poe2-toolkit/rune-extractor';

/** An augment's icon, as rune-extractor decoded it; an empty square for one without. Loaded once on screen. */
export function AugmentIcon({ augment, url }: { augment: Rune; url: (reference: string) => string }) {
  return augment.icon === null ? <span className="item-icon" aria-hidden /> : <img className="item-icon" src={url(augment.icon)} alt="" loading="lazy" />;
}
