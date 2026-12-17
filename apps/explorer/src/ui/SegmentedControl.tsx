import { Radio, RadioGroup } from '@headlessui/react';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Why the segment can't be picked; set it and the segment is disabled. */
  unavailable?: string;
}

/** One box split into segments, the picked one filled: a choice of exactly one, Headless UI's RadioGroup (the arrows move it). */
export function SegmentedControl<T extends string>({
  value,
  segments,
  onChange,
  labelledBy,
}: {
  value: T;
  segments: readonly Segment<T>[];
  onChange: (value: T) => void;
  labelledBy: string;
}) {
  return (
    <RadioGroup className="ui-segmented" value={value} onChange={onChange} aria-labelledby={labelledBy}>
      {segments.map((segment) => (
        <Radio key={segment.value} value={segment.value} disabled={segment.unavailable !== undefined} title={segment.unavailable}>
          {segment.label}
        </Radio>
      ))}
    </RadioGroup>
  );
}
