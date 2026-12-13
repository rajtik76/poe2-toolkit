/**
 * The file a decoded icon is keyed by, kept apart from the rest of the package so a browser can import it: a consumer
 * that serves the PNGs finds the one for a reference in the game data (`Gem.icon`, an item's icon) through this.
 */

const DDS = /\.dds$/i;

/** A DDS path with its extension swapped for `.png`; a UIImages sprite name, which has none, with `.png` added. */
export function iconFile(reference: string): string {
  return `${reference.replace(DDS, '')}.png`;
}
