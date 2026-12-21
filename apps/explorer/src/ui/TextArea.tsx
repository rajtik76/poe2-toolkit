import { Textarea } from '@headlessui/react';

/** Text of several lines, pasted or typed, Headless UI's Textarea. */
export function TextArea({
  value,
  onChange,
  labelledBy,
  rows = 3,
}: {
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
  rows?: number;
}) {
  return <Textarea className="ui-textarea" rows={rows} value={value} aria-labelledby={labelledBy} onChange={(event) => onChange(event.target.value)} />;
}
