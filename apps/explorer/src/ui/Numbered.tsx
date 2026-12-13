import type { ReactNode } from 'react';

/**
 * A label with its sequence number in front, as on the sheet tabs and the stage tabs. The number is grey, and orange
 * on the picked tab (see ui.css).
 */
export function Numbered({ number, children }: { number: string; children: ReactNode }) {
  return (
    <>
      <span className="ui-number">{number}</span> {children}
    </>
  );
}
