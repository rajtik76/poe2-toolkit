import type { ReactNode } from 'react';

/** A line icon in the text's colour, 16 units square. It says nothing on its own: what holds it has the words. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="ui-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Out of the site. */
export function OutArrow() {
  return (
    <Icon>
      <path d="M5 11 11 5M6 5h5v5" />
    </Icon>
  );
}

/** A panel at one side of the page: hides it, shows it. */
export function PanelIcon({ side }: { side: 'left' | 'right' }) {
  return (
    <Icon>
      <path d={side === 'left' ? 'M2.5 3h11v10h-11zM6 3v10' : 'M2.5 3h11v10h-11zM10 3v10'} />
    </Icon>
  );
}

export function SearchIcon() {
  return (
    <Icon>
      <path d="M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M10.5 10.5 14 14" />
    </Icon>
  );
}

/** Opens a choice under it. */
export function DownIcon() {
  return (
    <Icon>
      <path d="m4 6 4 4 4-4" />
    </Icon>
  );
}

export function FilterIcon() {
  return (
    <Icon>
      <path d="M2 4h12M4 8h8M6.5 12h3" />
    </Icon>
  );
}

export function CrossIcon() {
  return (
    <Icon>
      <path d="m4 4 8 8M12 4l-8 8" />
    </Icon>
  );
}
