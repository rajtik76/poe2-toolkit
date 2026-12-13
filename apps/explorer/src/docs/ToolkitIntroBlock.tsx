import { ExternalLink } from '../ui/ExternalLink';
import { Label } from '../ui/Label';
import { Numbered } from '../ui/Numbered';
import type { Intro } from './toolkitIntro';

/** A sheet's tour of the toolkit, for the detail panel while nothing is picked. */
export function ToolkitIntroBlock({ intro }: { intro: Intro }) {
  return (
    <section className="toolkit-intro" aria-label="How the toolkit works">
      <Label>How the toolkit works</Label>
      <p>{intro.text}</p>
      <ol>
        {intro.tabs.map((tab) => (
          <li key={tab.key}>
            <strong>
              <Numbered number={tab.number}>{tab.label}</Numbered>
            </strong>
            <span>{tab.line}</span>
          </li>
        ))}
      </ol>
      <p className="how-links">
        <ExternalLink href={intro.link.href}>{intro.link.label}</ExternalLink>
      </p>
    </section>
  );
}
