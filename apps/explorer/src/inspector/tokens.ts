export type TokenKind = 'key' | 'string' | 'number' | 'literal' | 'keyword' | 'comment' | 'call' | 'plain';

export interface Token {
  kind: TokenKind;
  text: string;
}

/** A grammar is one global regex whose named groups are token kinds. Text between matches is plain. */
export type Grammar = RegExp;

const STRING = String.raw`"(?:[^"\\]|\\.)*"`;
const NUMBER = String.raw`-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b`;

export const JSON_GRAMMAR: Grammar = new RegExp(
  [
    `(?<key>${STRING}(?=\\s*:))`,
    `(?<string>${STRING})`,
    `(?<number>${NUMBER})`,
    String.raw`(?<literal>\b(?:true|false|null)\b)`,
  ].join('|'),
  'g',
);

export const TS_GRAMMAR: Grammar = new RegExp(
  [
    String.raw`(?<comment>\/\/[^\n]*)`,
    `(?<string>${STRING}|'(?:[^'\\\\]|\\\\.)*')`,
    String.raw`(?<keyword>\b(?:import|from|export|const|let|await|async|return|new)\b)`,
    String.raw`(?<literal>\b(?:true|false|null|undefined)\b)`,
    `(?<number>${NUMBER})`,
    String.raw`(?<call>\b[A-Za-z_$][\w$]*(?=\())`,
  ].join('|'),
  'g',
);

/** Splits source into coloured runs. Concatenating the texts gives the input back. */
export function tokenize(source: string, grammar: Grammar): Token[] {
  const tokens: Token[] = [];
  let at = 0;

  for (const match of source.matchAll(grammar)) {
    if (match.index > at) {
      tokens.push({ kind: 'plain', text: source.slice(at, match.index) });
    }

    const [kind] = Object.entries(match.groups!).find(([, text]) => text !== undefined)!;

    tokens.push({ kind: kind as TokenKind, text: match[0] });
    at = match.index + match[0].length;
  }

  if (at < source.length) {
    tokens.push({ kind: 'plain', text: source.slice(at) });
  }

  return tokens;
}
