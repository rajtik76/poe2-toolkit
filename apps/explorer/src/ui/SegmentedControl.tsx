export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Why the segment can't be picked; set it and the segment is disabled. */
  unavailable?: string;
}

/** One box split into segments, the picked one filled: a choice of exactly one. */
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
    <div className="ui-segmented" role="radiogroup" aria-labelledby={labelledBy}>
      {segments.map((segment) => (
        <button
          key={segment.value}
          type="button"
          role="radio"
          aria-checked={segment.value === value}
          disabled={segment.unavailable !== undefined}
          title={segment.unavailable}
          onClick={() => onChange(segment.value)}
        >
          {segment.label}
        </button>
      ))}
    </div>
  );
}
