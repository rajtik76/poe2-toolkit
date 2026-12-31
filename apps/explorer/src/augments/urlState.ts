/** The augments sheet's state in the URL: `?sheet=augments&augment=Metadata/Items/SoulCores/RuneFire`, the augment picked by its id. */

export interface AugmentsPick {
  /** The augment's id, a key of runes.json; null for none (the grid). */
  augment: string | null;
}

export const NO_AUGMENT: AugmentsPick = { augment: null };

const AUGMENT_PARAM = 'augment';

export function readAugmentsPick(search: string): AugmentsPick {
  return { augment: new URLSearchParams(search).get(AUGMENT_PARAM) || null };
}

/** The URL with the pick set, or without it for none. Other parameters stay. */
export function withAugmentsPick(href: string, pick: AugmentsPick): string {
  const url = new URL(href);

  if (pick.augment === null) {
    url.searchParams.delete(AUGMENT_PARAM);
  } else {
    url.searchParams.set(AUGMENT_PARAM, pick.augment);
  }

  return url.toString();
}
