import { Button } from '@headlessui/react';
import type { ReactNode } from 'react';

/** A square button holding only an icon, so it needs a label for screen readers; Headless UI's Button. */
export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button className="ui-icon-button" aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}
