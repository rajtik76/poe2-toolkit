import type { ReactNode } from 'react';

/** A small toggle, as for filters: several can be on at once. A screen can tint it through `className`. */
export function ToggleChip({
  pressed,
  onClick,
  className,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button type="button" className={className === undefined ? 'ui-chip' : `ui-chip ${className}`} aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
