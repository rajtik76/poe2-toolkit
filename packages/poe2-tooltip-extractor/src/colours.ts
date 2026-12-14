/**
 * The game's text colours: `<Props id="MarkupColours">` in `metadata/ui/uisettings.xml`, the colour each markup tag
 * (`<magic>{...}`) stands for.
 */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

export const UI_SETTINGS_PATH = 'metadata/ui/uisettings.xml';

const BLOCK = /<Props id="MarkupColours">([\s\S]*?)<\/Props>/;
const COLOUR = /<Colour id="([^"]+)"\s+value="([^"]+)"\s*\/>/g;

/**
 * Tag -> CSS colour. Three values are red, green, blue (`#rrggbb`); four put the alpha first, as the outline colours do
 * (`#rrggbbaa`). A tag listed twice keeps its last value, as a later setting overrides an earlier one.
 *
 * @throws when the file has no `MarkupColours` block.
 */
export function parseMarkupColours(xml: string): Record<string, string> {
  const block = BLOCK.exec(xml)?.[1];

  if (block === undefined) {
    throw new Error('uisettings.xml has no MarkupColours block');
  }

  const colours: Record<string, string> = {};

  for (const [, id, value] of block.matchAll(COLOUR)) {
    colours[id!] = toHex(value!.split(',').map((part) => Number(part.trim())));
  }

  return colours;
}

function toHex(values: number[]): string {
  const [first, ...rest] = values;
  const ordered = values.length === 4 ? [...rest, first!] : values;

  return `#${ordered.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** @throws when the patch has no `uisettings.xml`. */
export async function readMarkupColours(source: GgpkSource): Promise<Record<string, string>> {
  const bytes = await source.file(UI_SETTINGS_PATH);

  if (!bytes) {
    throw new Error(`${UI_SETTINGS_PATH} not found`);
  }

  return parseMarkupColours(Buffer.from(bytes).toString('utf16le'));
}
