import { Button, Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import type { ReactNode } from 'react';
import { CrossIcon, FilterIcon } from './icons';

/** A filter that is on: what it keeps, and what turns it off. */
export interface ActiveFilter {
  /** Unlike any other of its menu: a value two of the filters have (a mod's domain and generation) says which it is of. */
  label: string;
  onRemove: () => void;
}

/** The values picked of one filter, each as an active filter. */
export function activeOf<T extends string>(values: readonly T[], picked: ReadonlySet<T>, onToggle: (value: T) => void, name: (value: T) => string = String): ActiveFilter[] {
  return values.filter((value) => picked.has(value)).map((value) => ({ label: name(value), onRemove: () => onToggle(value) }));
}

/** A list's filters behind one button, Headless UI's Popover, so the list keeps its room; the ones that are on stay in sight, each with a cross. */
export function FilterMenu({ label = 'Filters', active, children }: { label?: string; active: readonly ActiveFilter[]; children: ReactNode }) {
  return (
    <>
      <Popover className="ui-filter-menu">
        <PopoverButton className="ui-button">
          <FilterIcon />
          {label}
        </PopoverButton>
        <PopoverPanel className="ui-filter-panel">{children}</PopoverPanel>
      </Popover>
      {active.length > 0 && (
        <div className="ui-active-filters" role="group" aria-label={`${label} that are on`}>
          {active.map(({ label: name, onRemove }) => (
            <Button key={name} className="ui-active-filter" aria-label={`Turn off ${name}`} onClick={onRemove}>
              {name}
              <CrossIcon />
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
