/**
 * The game's text colours and inline images, from `metadata/ui/uisettings.xml`: `<Props id="MarkupColours">`, the colour
 * each markup tag (`<magic>{...}`) stands for, and `<Props id="MarkupImages">`, the image each inline mark
 * (`<<support_context_spell>>`) stands for.
 */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';

export const UI_SETTINGS_PATH = 'metadata/ui/uisettings.xml';

const BLOCK = /<Props id="MarkupColours">([\s\S]*?)<\/Props>/;
const COLOUR = /<Colour id="([^"]+)"\s+value="([^"]+)"\s*\/>/g;
const IMAGES_BLOCK = /<Props id="MarkupImages">([\s\S]*?)<\/Props>/;
const IMAGE = /<String id="([^"]+)"\s+value="([^"]+)"\s*\/>/g;

/** A controller's buttons and sticks (`Controller/Button4`): the console client's, never in a tooltip on PC. */
const CONTROLLER = /^Controller\//;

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
    colours[id!] = hexOf(value!);
  }

  return colours;
}

/** The colours a tooltip reads that no markup tag stands for: settings of the UI outside the `MarkupColours` block. */
const UI_COLOURS: readonly string[] = [TOOLTIP_COLOURS.itemDesecratedMark, TOOLTIP_COLOURS.itemBreachMark];

/** Those colours by their id, as {@link parseMarkupColours} gives a tag's; one the file lacks is left out. */
export function parseUiColours(xml: string): Record<string, string> {
  return Object.fromEntries(
    [...xml.matchAll(COLOUR)].flatMap(([, id, value]) => (UI_COLOURS.includes(id!) ? [[id!, hexOf(value!)]] : [])),
  );
}

/**
 * Inline mark -> image: a UI sprite name (`support_context_spell` -> `Art/2DArt/UIImages/InGame/SupportContextTriggerSpell`)
 * or a DDS path (`Art/2DArt/SkillIcons/GamepadActions/Take.dds`). A mark listed twice keeps its last value. A controller's
 * button is left out: the game draws it on a console only. Empty without the block.
 */
export function parseMarkupImages(xml: string): Record<string, string> {
  const images: Record<string, string> = {};

  for (const [, id, value] of (IMAGES_BLOCK.exec(xml)?.[1] ?? '').matchAll(IMAGE)) {
    if (!CONTROLLER.test(value!)) {
      images[id!] = value!;
    }
  }

  return images;
}

/** A setting's value, "167,216,86", as {@link toHex} writes it. */
const hexOf = (value: string): string => toHex(value.split(',').map((part) => Number(part.trim())));

/** Three values as `#rrggbb`; four, alpha first, as `#rrggbbaa`. */
export function toHex(values: number[]): string {
  const [first, ...rest] = values;
  const ordered = values.length === 4 ? [...rest, first!] : values;

  return `#${ordered.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** @throws when the patch has no `uisettings.xml`. */
export async function readUiSettings(source: GgpkSource): Promise<string> {
  const bytes = await source.file(UI_SETTINGS_PATH);

  if (!bytes) {
    throw new Error(`${UI_SETTINGS_PATH} not found`);
  }

  return Buffer.from(bytes).toString('utf16le');
}

/** @throws when the patch has no `uisettings.xml`. */
export async function readMarkupColours(source: GgpkSource): Promise<Record<string, string>> {
  return parseMarkupColours(await readUiSettings(source));
}
