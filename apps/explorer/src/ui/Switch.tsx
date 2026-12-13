/** An on/off switch with its state written beside it. */
export function Switch({
  checked,
  onChange,
  labelledBy,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labelledBy: string;
}) {
  return (
    <label className="ui-switch">
      <input type="checkbox" role="switch" checked={checked} aria-labelledby={labelledBy} onChange={(event) => onChange(event.target.checked)} />
      <span className="ui-switch-state" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
    </label>
  );
}
