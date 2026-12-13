export function SearchInput({
  value,
  onChange,
  labelledBy,
}: {
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
}) {
  return (
    <input
      type="search"
      className="ui-search"
      value={value}
      aria-labelledby={labelledBy}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
