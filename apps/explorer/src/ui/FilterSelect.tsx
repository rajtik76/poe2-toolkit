import { useEffect, useRef, useState } from 'react';
import { Field } from './Field';

/**
 * One filter of many values as a dropdown under its label: a box that says what is picked ("Any slot", one value, or
 * the values picked), and opens a list of them, each checked on and off, with a search over them on top. None picked
 * keeps every value. Closes on Escape or a click outside it; the search starts empty each time it opens.
 */
export function FilterSelect({
  label,
  any,
  values,
  picked,
  onToggle,
}: {
  label: string;
  /** What the box says with none picked: "Any slot". */
  any: string;
  values: readonly string[];
  picked: ReadonlySet<string>;
  onToggle: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const outside = (event: MouseEvent) => !ref.current!.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);

    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);

    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  // In the values' order, so the box reads as the list does.
  const shown = values.filter((value) => picked.has(value));
  const needle = query.trim().toLowerCase();
  const listed = values.filter((value) => value.toLowerCase().includes(needle));
  const toggleOpen = () => {
    setQuery('');
    setOpen(!open);
  };

  return (
    <Field label={label}>
      {(id) => (
        <div ref={ref} className="ui-multi">
          <button type="button" className="ui-select ui-multi-box" aria-labelledby={id} aria-expanded={open} onClick={toggleOpen}>
            {shown.length === 0 ? any : shown.join(', ')}
          </button>
          {open && (
            <div className="ui-multi-list" role="group" aria-labelledby={id}>
              <input
                type="search"
                className="ui-search ui-multi-search"
                value={query}
                placeholder="Search"
                aria-label={`Search ${label.toLowerCase()}`}
                // Typing goes straight to it once the list opens.
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
              />
              {listed.length === 0 && <p className="ui-multi-empty">None matches.</p>}
              {listed.map((value) => (
                <label key={value} className="ui-multi-option">
                  <input type="checkbox" checked={picked.has(value)} onChange={() => onToggle(value)} />
                  {value}
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
