import type { ReactNode } from 'react';
import { Field } from '../ui/Field';
import { Label } from '../ui/Label';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SHEETS, sheetOf } from './sheets';
import type { SheetKey } from './sheets';

/** A sheet's header row: its number and title, its own controls, and a stat on the right. */
export function SheetBar({ sheet, stats, children }: { sheet: SheetKey; stats: string; children: ReactNode }) {
  const { number, title } = sheetOf(sheet);

  return (
    <header className="top-bar">
      <div className="cell">
        <Label>
          Sheet {number} / {String(SHEETS.length).padStart(2, '0')}
        </Label>
        <h1>{title}</h1>
      </div>
      {children}
      <div className="cell stats">
        <Label>{stats}</Label>
      </div>
    </header>
  );
}

export function BarCell({ children }: { children: ReactNode }) {
  return <div className="cell">{children}</div>;
}

/** Art or vector rendering; art stays off until the atlases have loaded. */
export function RenderField({ art, artReady, onArt }: { art: boolean; artReady: boolean; onArt: (art: boolean) => void }) {
  return (
    <BarCell>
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
    </BarCell>
  );
}
