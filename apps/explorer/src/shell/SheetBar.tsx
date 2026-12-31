import type { ReactNode } from 'react';
import { Field } from '../ui/Field';
import { SegmentedControl } from '../ui/SegmentedControl';
import { sheetOf } from './sheets';
import type { SheetKey } from './sheets';

/** A sheet's one header row: its title, what it holds, its own controls, and at the ends the buttons of hidden panels. */
export function SheetBar({ sheet, stats, before, after, children }: { sheet: SheetKey; stats: string; before: ReactNode; after: ReactNode; children: ReactNode }) {
  return (
    <header className="top-bar">
      {before}
      <h1>{sheetOf(sheet).title}</h1>
      <span className="stats">{stats}</span>
      <div className="controls">
        {children}
        {after}
      </div>
    </header>
  );
}

/** Art or vector rendering; art stays off until the atlases have loaded. */
export function RenderField({ art, artReady, onArt }: { art: boolean; artReady: boolean; onArt: (art: boolean) => void }) {
  return (
    <Field label="Render">
      {(id) => (
        <SegmentedControl
          value={art && artReady ? 'art' : 'vector'}
          segments={[
            { value: 'art', label: 'Art', ...(!artReady && { unavailable: 'Atlases not loaded' }) },
            { value: 'vector', label: 'Vector' },
          ]}
          onChange={(value) => onArt(value === 'art')}
          labelledBy={id}
        />
      )}
    </Field>
  );
}
