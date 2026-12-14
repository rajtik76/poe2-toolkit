/** Game text helpers shared by the gem build. */

/** Strip PoE bbcode: `[Cold]` -> `Cold`, `[AoESkill|AoE]` -> `AoE`. */
export function stripBbcode(text: string): string {
  return text.replace(/\[([^\]]+)\]/g, (_, inner: string) => {
    const pipe = inner.lastIndexOf('|');

    return pipe === -1 ? inner : inner.slice(pipe + 1);
  });
}

/**
 * The game's inline image of a support's context (`<<support_context_spell>>`, a sprite from `MarkupImages` in
 * `uisettings.xml`): in plain text, the word it stands for.
 */
const SUPPORT_CONTEXT = /<<support_context_([a-z]+)>>/g;

/**
 * What the player reads: the links' shown text, and a support context's image as its word. "Accelerated Growth
 * (<<support_context_spell>>)" reads "Accelerated Growth (Spell)".
 */
export function plainText(written: string): string {
  return stripBbcode(written).replace(SUPPORT_CONTEXT, (_, word: string) => word.charAt(0).toUpperCase() + word.slice(1));
}

/** The game's text as written, kept only where it differs from what the player reads: undefined for a plain text. */
export function markupOf(written: string): string | undefined {
  return plainText(written) === written ? undefined : written;
}

/** As {@link markupOf}, for lines: all of them as written when any one carries a link, undefined otherwise. */
export function linesMarkupOf(written: readonly string[]): string[] | undefined {
  return written.some((line) => markupOf(line) !== undefined) ? [...written] : undefined;
}

/**
 * Lines as the game writes them, split into the field the player reads (`key`) and, when a line carries a link, the
 * same lines as written (`keyMarkup`).
 */
export function markedLines<K extends string>(key: K, written: readonly string[]): Record<K, string[]> & Partial<Record<`${K}Markup`, string[]>> {
  const markup = linesMarkupOf(written);

  return { [key]: written.map(plainText), ...(markup && { [`${key}Markup`]: markup }) } as Record<K, string[]> & Partial<Record<`${K}Markup`, string[]>>;
}
