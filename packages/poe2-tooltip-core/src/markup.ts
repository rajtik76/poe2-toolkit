/**
 * Reads the game's text markup into styled runs: `[Key|Shown]` and `[Key]` link a keyword popup, `<tag>{text}` colours
 * or styles the text inside (tags nest), `<rgb(r,g,b)>{text}` spells the colour out. A font tag (`<font:'fontin'>{...}`)
 * leaves the text as it is, the font is the renderer's. An inline image (`<<support_context_spell>>`) becomes a run with
 * the image's sprite, or is left out when the data has no image for it.
 */

import type { KeywordItem, Line, Span, TooltipData } from './types.js';

type Style = Omit<Span, 'text' | 'keyword'>;

/** The tooltip data, and the items whose icon the text draws before their name: an Atlas passive's alone, where it was seen. */
export type MarkupData = TooltipData & { linkedItems?: Record<string, KeywordItem> | undefined };

const STYLE_TAGS: Readonly<Record<string, 'underline' | 'italic' | 'bold'>> = {
  underline: 'underline',
  italic: 'italic',
  i: 'italic',
  I: 'italic',
  bold: 'bold',
  b: 'bold',
};

/** `<name>{`, `<rgb(1,2,3)>{`, `<font:'fontin'>{`: the name, then whatever follows it up to the `>`. */
const OPEN_TAG = /^<([A-Za-z_]+)([^<>{}]*)>\{/;

const INLINE_ICON = /^<<([A-Za-z_]+)>>/;

/** The key of a link to a passive, which a line that names one is written with: see {@link passiveLink}. */
const PASSIVE_KEY = /^passive:(\d+)$/;

/** A passive's name as a link a line can hold, `[passive:57190|Doomsayer]`: no text of the game has such a key. */
export function passiveLink(skill: number, name: string): string {
  return `[passive:${skill}|${name}]`;
}

/** Splits on line breaks (a CRLF counts as one) and reads each line in `colour`, plus any `style` flags. */
export function markupLines(text: string, colour: string, data: MarkupData, style: Omit<Style, 'colour'> = {}): Line[] {
  return text.replace(/\r/g, '').split('\n').map((line) => markupLine(line, { ...style, colour }, data));
}

/** A whole text in one colour, its lines joined: a label, a value, a tag list. */
export function markupInline(text: string, colour: string, data: TooltipData): Line {
  return markupLines(text, colour, data).flat();
}

function markupLine(text: string, style: Style, data: MarkupData): Line {
  return merge(read(text, 0, style, data, false).spans);
}

function read(text: string, start: number, style: Style, data: MarkupData, inTag: boolean): { spans: Span[]; end: number } {
  const spans: Span[] = [];
  let i = start;
  let plain = '';
  const flush = (): void => {
    if (plain) {
      spans.push({ ...style, text: plain });
      plain = '';
    }
  };

  while (i < text.length) {
    const char = text[i]!;

    if (inTag && char === '}') {
      flush();

      return { spans, end: i + 1 };
    }

    const link = char === '[' ? text.indexOf(']', i) : -1;

    if (link > i) {
      flush();
      spans.push(linkSpan(text.slice(i + 1, link), style, data));
      i = link + 1;
      continue;
    }

    const icon = char === '<' ? INLINE_ICON.exec(text.slice(i)) : null;

    if (icon) {
      flush();
      // Own keys only; tooltip data from before inline images has none, and the mark is left out.
      const images = data.images ?? {};

      if (Object.hasOwn(images, icon[1]!)) {
        spans.push({ ...style, text: '', image: images[icon[1]!]! });
      }

      i += icon[0].length;
      continue;
    }

    const tag = char === '<' ? OPEN_TAG.exec(text.slice(i)) : null;

    if (tag) {
      flush();
      const inner = read(text, i + tag[0].length, tagStyle(style, tag[1]!, tag[2]!, data), data, true);
      spans.push(...inner.spans);
      i = inner.end;
      continue;
    }

    plain += char;
    i += 1;
  }

  flush();

  return { spans, end: i };
}

function linkSpan(inner: string, style: Style, data: MarkupData): Span {
  const pipe = inner.indexOf('|');
  const key = pipe === -1 ? inner : inner.slice(0, pipe);
  const shown = pipe === -1 ? inner : inner.slice(pipe + 1);
  const passive = PASSIVE_KEY.exec(key);

  if (passive) {
    return { ...style, text: shown, underline: true, passive: Number(passive[1]) };
  }

  const items = data.linkedItems ?? {};

  if (Object.hasOwn(items, key)) {
    return { ...style, text: shown, underline: true, item: items[key]! };
  }

  // A link the data has no popup for reads as plain text: nothing would open.
  return Object.hasOwn(data.keywords, key) ? { ...style, text: shown, keyword: key } : { ...style, text: shown };
}

function tagStyle(style: Style, tag: string, args: string, data: TooltipData): Style {
  const flag = Object.hasOwn(STYLE_TAGS, tag) ? STYLE_TAGS[tag] : undefined;

  if (flag) {
    return { ...style, [flag]: true };
  }

  const rgb = tag === 'rgb' ? /^\(([^)]*)\)$/.exec(args) : null;

  if (rgb) {
    return { ...style, colour: `rgb(${rgb[1]})` };
  }

  // A tag that is neither a style nor a colour the data knows leaves the text as it was.
  return Object.hasOwn(data.colours, tag) ? { ...style, colour: tag } : style;
}

/** Joins neighbouring runs of one style, which a tag around plain text leaves split. */
function merge(spans: Span[]): Span[] {
  const merged: Span[] = [];

  for (const span of spans) {
    const last = merged.at(-1);

    if (last && !isLink(last) && !isLink(span) && !last.image && !span.image && sameStyle(last, span)) {
      last.text += span.text;
    } else {
      merged.push({ ...span });
    }
  }

  return merged;
}

const isLink = (span: Span): boolean => span.keyword !== undefined || span.passive !== undefined || span.item !== undefined;

function sameStyle(a: Span, b: Span): boolean {
  return a.colour === b.colour && a.underline === b.underline && a.italic === b.italic && a.bold === b.bold;
}
