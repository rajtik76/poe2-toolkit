import { ExternalLink } from '../ui/ExternalLink';
import { Label } from '../ui/Label';
import { readmeUrl, sourceUrl } from './howItWorks';
import type { HowItWorks } from './howItWorks';

/** A few sentences on how the toolkit gets the object, with the README section and the source file behind them. */
export function HowItWorksBlock({ note }: { note: HowItWorks }) {
  return (
    <div className="how-it-works">
      <Label>How it works</Label>
      <p>{note.text}</p>
      <p className="how-links">
        <ExternalLink href={readmeUrl(note)}>README</ExternalLink>
        <ExternalLink href={sourceUrl(note)}>{note.source}</ExternalLink>
      </p>
    </div>
  );
}
