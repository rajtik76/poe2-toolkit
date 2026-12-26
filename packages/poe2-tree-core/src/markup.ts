/**
 * GGG's text markup in names and stat lines: `[Key|Shown]` and `[Key]` link a keyword popup, `<tag>{text}` styles the
 * text. The player reads the text without it; a tooltip uses it to underline the word and open its popup.
 */

/** The text a player reads: `[ref|display]` -> `display`, `[ref]` -> `ref`, `<tag>{text}` -> `text`. */
export function plainText(text: string): string {
  return text.replace(/<[^>]+>\{([^}]+)\}/g, '$1').replace(/\[(?:[^|\]]*\|)?([^\]]+)\]/g, '$1');
}

/**
 * A name as the player reads it, and as written when it carries markup. `markup` is the marked-up form when the source
 * gives it apart (tree-extractor); without it the name itself may carry the markup (GGG's export). Trimmed: the game's data
 * ends some names in a space ("Shuriken ").
 */
export function markedName(name: string, markup?: string): { name: string; nameMarkup?: string } {
  const written = (markup ?? name).trim();
  const shown = plainText(written);

  return shown === written ? { name: shown } : { name: shown, nameMarkup: written };
}

/** As {@link markedName}, for stat lines: the shown lines, and the written ones when a line carries markup. */
export function markedStats(stats: string[] | undefined, markup?: string[]): { stats: string[]; statsMarkup?: string[] } {
  const written = markup ?? stats ?? [];
  const shown = written.map(plainText);

  return shown.some((line, i) => line !== written[i]) ? { stats: shown, statsMarkup: [...written] } : { stats: shown };
}
