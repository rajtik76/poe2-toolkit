import { Button, Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import type { ReactNode } from 'react';
import { CrossIcon, FilterIcon } from './icons';

/** A filter that is on: what it keeps, and what turns it off. */
export interface ActiveFilter {
  label: string;
  onRemove: () => void;
}

/** The values picked of one filter, each as an active filter. */
export function activeOf<T extends string>(values: readonly T[], picked: ReadonlySet<T>, onToggle: (value: T) => void): ActiveFilter[] {
  return values.filter((value) => picked.has(value)).map((value) => ({ label: value, onRemove: () => onToggle(value) }));
}

/** A list's filters behind one button, Headless UI's Popover, so the list keeps its room; the ones that are on stay in sight, each with a cross. */
export function FilterMenu({ active, children }: { active: readonly ActiveFilter[]; children: ReactNode }) {
  return (
    <>
      <Popover className="ui-filter-menu">
        <PopoverButton className="ui-button">
          <FilterIcon />
          Filters
        </PopoverButton>
        <PopoverPanel className="ui-filter-panel">{children}</PopoverPanel>
      </Popover>
      {active.length > 0 && (
        <div className="ui-active-filters" role="group" aria-label="Filters that are on">
          {active.map(({ label, onRemove }) => (
            <Button key={label} className="ui-active-filter" aria-label={`Remove the filter ${label}`} onClick={onRemove}>
              {label}
              <CrossIcon />
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
