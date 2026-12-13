import { ExternalLink } from '../ui/ExternalLink';
import { readmeUrl, repoUrl, sourceUrl } from './howItWorks';
import type { HowItWorks } from './howItWorks';

/** A few sentences on how the toolkit gets the object, with the README section and the source file behind them. */
export function HowItWorksBlock({ note }: { note: HowItWorks }) {
  return (
    <div className="how-it-works">
      <p>{note.text}</p>
      <p className="how-links">
        <ExternalLink href={readmeUrl(note)}>README</ExternalLink>
        <ExternalLink href={sourceUrl(note)}>{note.source}</ExternalLink>
        {note.also?.map((link) => (
          <ExternalLink key={link.path} href={repoUrl(link.path)}>
            {link.label}
          </ExternalLink>
        ))}
      </p>
    </div>
  );
}
