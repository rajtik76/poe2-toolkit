import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import type { HowItWorks } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { countTab } from '../shell/usage';
import { Badge } from '../ui/Badge';
import { HideButton } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import type { Tab } from '../ui/Tabs';
import { CodeView, JsonView } from './JsonView';

/** The two tabs every detail panel ends with, after its data tabs. */
type FixedKey = 'code' | 'docs';

/** The stages a tree object passes through, as the detail panel's tabs. */
export const STAGE_TABS = [
  { key: 'extractor', number: '01', label: 'Extractor' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'scene', number: '03', label: 'Scene' },
  { key: 'code', number: '04', label: 'Code' },
  { key: 'docs', number: '05', label: 'Docs' },
] as const;

export type StageKey = (typeof STAGE_TABS)[number]['key'];

/** One stage's tab: a caption saying what the value is, the value itself, and anything shown under it. */
export interface Stage {
  caption: string;
  value: unknown;
  extra?: ReactNode;
}

/** The data tabs' values by key, then the code and the docs. A tree object's keys are its three stages. */
export type Stages<K extends string = Exclude<StageKey, FixedKey>> = Record<K, Stage> & {
  /** The calls that produce the other stages. */
  code: string;
  /** How the toolkit gets the object, with the README sections and the source behind it; none for an object with no kind. */
  docs: readonly HowItWorks[];
};

/** What the detail shows on top: badges, a title and whatever describes the object in the game's words. */
export function DetailHead({
  badges,
  title,
  onHide,
  children,
}: {
  /** A plain string becomes a Badge; anything else, a badge of the screen's own, shows as it is. */
  badges: readonly ReactNode[];
  title: string;
  onHide: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="detail-head">
      <div className="detail-title">
        <div className="badges">
          {badges.map((badge, i) => (typeof badge === 'string' ? <Badge key={badge}>{badge}</Badge> : <Fragment key={i}>{badge}</Fragment>))}
        </div>
        <h2>{title}</h2>
        {children}
      </div>
      <HideButton side="right" label="detail panel" onClick={onHide} />
    </div>
  );
}

/** The detail's three views, the same on every sheet. */
const VIEWS = [
  { key: 'data', label: 'Data' },
  { key: 'code', label: 'Code' },
  { key: 'docs', label: 'Docs' },
] as const;

type ViewKey = (typeof VIEWS)[number]['key'];

/** The tabs over one object: Data, with the object's stages as tabs of their own, then Code and Docs. The tree and classes sheets pass STAGE_TABS. */
export function StageTabs<K extends string>({ tabs, stages }: { tabs: readonly Tab<K | FixedKey>[]; stages: Stages<K> }) {
  const data = tabs.filter((tab): tab is Tab<K> => tab.key !== 'code' && tab.key !== 'docs');
  const [view, setView] = useState<ViewKey>('data');
  const [stage, setStage] = useState<K>(data[0]!.key);

  const openView = (next: ViewKey): void => {
    setView(next);
    countTab(next === 'data' ? stage : next);
  };
  const openStage = (next: K): void => {
    setStage(next);
    countTab(next);
  };

  return (
    <Tabs tabs={VIEWS} active={view} onChange={openView}>
      {view === 'data' && (
        <Tabs tabs={data} active={stage} onChange={openStage} nested>
          <StageView stage={stages[stage]} />
        </Tabs>
      )}
      {view === 'code' && (
        <>
          <p className="caption">The calls that produce each stage</p>
          <CodeView code={stages.code} />
        </>
      )}
      {view === 'docs' && (
        <>
          <p className="caption">How it works, in short: the full story is behind the links</p>
          {stages.docs.length === 0 ? (
            <p className="caption">Nothing to explain: the toolkit does not know what this is.</p>
          ) : (
            stages.docs.map((note) => <HowItWorksBlock key={note.text} note={note} />)
          )}
        </>
      )}
    </Tabs>
  );
}

function StageView({ stage }: { stage: Stage }) {
  return (
    <>
      <p className="caption">{stage.caption}</p>
      <JsonView value={stage.value} />
      {stage.extra}
    </>
  );
}

/** The detail panel's frame, which scrolls on its own. */
export function DetailPanel({ children }: { children: ReactNode }) {
  return <div className="detail">{children}</div>;
}
