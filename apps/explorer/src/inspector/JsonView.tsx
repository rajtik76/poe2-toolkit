import { useMemo } from 'react';
import { CopyButton } from '../ui/CopyButton';
import { JSON_GRAMMAR, tokenize, TS_GRAMMAR } from './tokens';
import type { Grammar } from './tokens';

/** Source text, coloured by a grammar, with a copy button. */
function SourceView({ text, grammar }: { text: string; grammar: Grammar }) {
  const tokens = useMemo(() => tokenize(text, grammar), [text, grammar]);

  return (
    <div className="ui-code">
      <CopyButton text={text} />
      <pre>
        {tokens.map((token, i) => (
          <span key={i} className={`tok-${token.kind}`}>
            {token.text}
          </span>
        ))}
      </pre>
    </div>
  );
}

/** The shared JSON inspector: any value, pretty-printed and coloured. */
export function JsonView({ value }: { value: unknown }) {
  const text = useMemo(() => JSON.stringify(value, null, 2) ?? 'undefined', [value]);

  return <SourceView text={text} grammar={JSON_GRAMMAR} />;
}

/** TypeScript source, coloured the same way. */
export function CodeView({ code }: { code: string }) {
  return <SourceView text={code} grammar={TS_GRAMMAR} />;
}
