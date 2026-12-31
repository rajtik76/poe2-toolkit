import type { ReactNode } from 'react';
import { SheetNav } from './SheetNav';
import type { SheetKey } from './sheets';

/** The page around every sheet: the menu on the left and the sheet beside it. */
export function Page({ sheet, patch, children }: { sheet: SheetKey | null; patch: string | null; children: ReactNode }) {
  return (
    <div className="page">
      <SheetNav patch={patch} current={sheet} />
      <div className="sheet">{children}</div>
    </div>
  );
}

/** What a sheet shows until its data is there: a loading line, or the error with how to generate the data. */
export function LoadNotice({ what, error }: { what: string; error: string | null }) {
  if (error === null) {
    return <div className="notice">Loading the {what}…</div>;
  }

  return (
    <div className="notice">
      <p>
        The {what} data did not load: {error}
      </p>
      <p>
        Generate it with <code>npm run data -w @poe2-toolkit/explorer</code>.
      </p>
    </div>
  );
}
