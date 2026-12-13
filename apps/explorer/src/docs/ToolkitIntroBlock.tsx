import { STAGE_TABS } from '../inspector/StagePanel';
import { ExternalLink } from '../ui/ExternalLink';
import { Label } from '../ui/Label';
import { Numbered } from '../ui/Numbered';
import { INTRO_README, INTRO_TEXT, STAGE_INTRO, introReadmeUrl } from './toolkitIntro';

/** The tour of the toolkit, for the detail panel while nothing is picked. */
export function ToolkitIntroBlock() {
  return (
    <section className="toolkit-intro" aria-label="How the toolkit works">
      <Label>How the toolkit works</Label>
      <p>{INTRO_TEXT}</p>
      <ol>
        {STAGE_TABS.map((tab) => (
          <li key={tab.key}>
            <strong>
              <Numbered number={tab.number}>{tab.label}</Numbered>
            </strong>
            <span>{STAGE_INTRO[tab.key]}</span>
          </li>
        ))}
      </ol>
      <p className="how-links">
        <ExternalLink href={introReadmeUrl()}>{INTRO_README.label}</ExternalLink>
      </p>
    </section>
  );
}
