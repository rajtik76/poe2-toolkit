import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import type { StripImage } from './ImageStrip';

/** The images of the references, each file once, under the name iconFile gives it. */
export function stripOf(references: readonly (string | null)[], artUrl: (reference: string) => string): StripImage[] {
  return [...new Set(references)].flatMap((reference) => (reference === null ? [] : [{ name: iconFile(reference), src: artUrl(reference) }]));
}

/** Every art reference in a layout's JSON, in its order: the strings that are paths under the game's `Art/`. */
export function artIn(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.startsWith('Art/') ? [value] : [];
  }

  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(artIn) : [];
}
