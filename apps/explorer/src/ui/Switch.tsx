import { Switch as HeadlessSwitch } from '@headlessui/react';

/** An on/off switch with its state written beside it, Headless UI's Switch. */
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
    <span className="ui-switch">
      <HeadlessSwitch className="ui-switch-track" checked={checked} onChange={onChange} aria-labelledby={labelledBy}>
        <span className="ui-switch-thumb" aria-hidden="true" />
      </HeadlessSwitch>
      <span className="ui-switch-state" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
    </span>
  );
}
