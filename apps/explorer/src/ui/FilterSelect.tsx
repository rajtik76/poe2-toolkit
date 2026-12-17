import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { useState } from 'react';
import { Field } from './Field';

/**
 * One filter of many values as a dropdown under its label, Headless UI's multiple Combobox: the box says what is picked
 * ("Any slot", or the values picked) and takes a search over the values; the list checks each on and off, by the
 * pointer or the keys (the arrows, Enter, Escape). None picked keeps every value. The values picked when it opens head
 * the list, and stay where they are while it is open, so nothing moves under the pointer. A cross unchecks them all.
 */
export function FilterSelect({
  label,
  any,
  values,
  picked,
  onChange,
}: {
  label: string;
  /** What the box says with none picked: "Any slot". */
  any: string;
  values: readonly string[];
  picked: ReadonlySet<string>;
  onChange: (picked: ReadonlySet<string>) => void;
}) {
  const [query, setQuery] = useState('');
  // The values picked when the list last closed: they head it the next time it opens.
  const [top, setTop] = useState<ReadonlySet<string>>(picked);
  const needle = query.trim().toLowerCase();
  const listed = [...values.filter((value) => top.has(value)), ...values.filter((value) => !top.has(value))].filter((value) =>
    value.toLowerCase().includes(needle),
  );
  // In the values' order, so the box reads as the list does.
  const shown = values.filter((value) => picked.has(value));

  return (
    <Field label={label}>
      {(id) => (
        <Combobox
          multiple
          immediate
          value={shown}
          onChange={(next: string[]) => onChange(new Set(next))}
          onClose={() => {
            setQuery('');
            setTop(picked);
          }}
        >
          <div className="ui-multi">
            <ComboboxInput
              className="ui-select ui-multi-box"
              aria-labelledby={id}
              placeholder={shown.length === 0 ? any : shown.join(', ')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {shown.length > 0 && (
              // Unchecks every value at once: the filter keeps every value again.
              <button type="button" className="ui-multi-clear" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange(new Set())}>
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M1 1 L9 9 M9 1 L1 9" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            )}
            <ComboboxButton className="ui-multi-toggle" aria-label={`Open ${label.toLowerCase()}`} />
            <ComboboxOptions className="ui-multi-list" modal={false}>
              {listed.length === 0 && <p className="ui-multi-empty">None matches.</p>}
              {listed.map((value) => (
                <ComboboxOption key={value} value={value} className="ui-multi-option">
                  <span className="ui-multi-check" aria-hidden />
                  {value}
                </ComboboxOption>
              ))}
            </ComboboxOptions>
          </div>
        </Combobox>
      )}
    </Field>
  );
}
