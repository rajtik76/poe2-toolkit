/**
 * The file a decoded icon is keyed by, kept apart from the rest of the package so a browser can import it: a consumer
 * that serves the PNGs finds the one for a reference in the game data (`Gem.icon`, an item's icon) through this.
 */

const DDS = /\.dds$/i;
const PNG = /\.png$/i;

/**
 * A DDS path with its extension swapped for `.png`; a UIImages sprite name, which has none, with `.png` added. A name
 * that already ends in `.png` comes back as it is, so applying it twice is safe.
 */
export function iconFile(reference: string): string {
  return PNG.test(reference) ? reference : `${reference.replace(DDS, '')}.png`;
}
