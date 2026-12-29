/**
 * The numbers of a gem tooltip's lines, picked out the way the game draws its values: each number in the value colour,
 * a range `(8-81)` with its dash drawn as an em dash in the muted colour. The text around them keeps its own colour.
 * Exported for an app that picks the numbers out of other lines the same way, a list of mods read at a glance.
 */

import type { Line, Span } from './types.js';

/** A range of two numbers, `(8-81)`, `(-49--35)`; or a lone number with its sign, `+2`, `0.75`. */
const NUMBER = /\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)|[+-]?\d+(?:\.\d+)?/g;

export interface NumberColours {
  value: string;
  dash: string;
}

/** The line with every number of its plain runs split out; a linked word, an inline image, a band and a label at the line's edge ("T1") stay as they are. */
export function pickNumbers(line: Line, colours: NumberColours): Line {
  return line.flatMap((span) => (span.keyword || span.image || span.band || span.edge ? [span] : splitSpan(span, colours)));
}

function splitSpan(span: Span, { value, dash }: NumberColours): Span[] {
  const spans: Span[] = [];
  let last = 0;
  const push = (text: string, colour: string): void => {
    spans.push({ ...span, text, colour });
  };

  for (const match of span.text.matchAll(NUMBER)) {
    if (match.index > last) {
      push(span.text.slice(last, match.index), span.colour);
    }

    if (match[1] === undefined) {
      push(match[0], value);
    } else {
      push(`(${match[1]}`, value);
      push('—', dash);
      push(`${match[2]})`, value);
    }

    last = match.index + match[0].length;
  }

  if (last < span.text.length) {
    push(span.text.slice(last), span.colour);
  }

  return spans;
}
