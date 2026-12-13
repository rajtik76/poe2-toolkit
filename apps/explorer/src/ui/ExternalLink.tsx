import type { ReactNode } from 'react';

/** A link that leaves the site, marked with an outward arrow, opening in a new tab so the explorer stays where it was. */
export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className={className === undefined ? 'ui-external' : `ui-external ${className}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M3 1 H9 V7 M9 1 L1 9" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </a>
  );
}
