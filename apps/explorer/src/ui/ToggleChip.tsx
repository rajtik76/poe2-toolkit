import { Button } from '@headlessui/react';
import type { ReactNode } from 'react';

/** A small toggle, as for filters: several can be on at once, Headless UI's Button. A screen can tint it through `className`. */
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
    <Button className={className === undefined ? 'ui-chip' : `ui-chip ${className}`} aria-pressed={pressed} onClick={onClick}>
      {children}
    </Button>
  );
}

/** A chip that does something once (rolls, clears), not a toggle. */
export function ChipButton({ onClick, label, children }: { onClick: () => void; label?: string; children: ReactNode }) {
  return (
    <Button className="ui-chip" aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}
