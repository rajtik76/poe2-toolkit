import { Field as HeadlessField, Label } from '@headlessui/react';
import { useId } from 'react';
import type { ReactNode } from 'react';

/**
 * A label above a control, Headless UI's Field and Label. The control gets the label's id to point `aria-labelledby`
 * at, which works for a select, an input, a switch and a group of chips alike.
 */
export function Field({ label, children }: { label: string; children: (labelId: string) => ReactNode }) {
  const id = useId();

  return (
    <HeadlessField className="ui-field">
      <Label id={id} className="ui-label">
        {label}
      </Label>
      {children(id)}
    </HeadlessField>
  );
}
