import { useId } from 'react';
import type { ReactNode } from 'react';
import { Label } from './Label';

/**
 * A label above a control. The control gets the label's id to point `aria-labelledby` at, which works for a select,
 * an input, a switch and a radio group alike.
 */
export function Field({ label, children }: { label: string; children: (labelId: string) => ReactNode }) {
  const id = useId();

  return (
    <div className="ui-field">
      <Label id={id}>{label}</Label>
      {children(id)}
    </div>
  );
}
