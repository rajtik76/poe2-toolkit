export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  value,
  options,
  onChange,
  labelledBy,
}: {
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  labelledBy: string;
}) {
  return (
    <select className="ui-select" value={value} aria-labelledby={labelledBy} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
