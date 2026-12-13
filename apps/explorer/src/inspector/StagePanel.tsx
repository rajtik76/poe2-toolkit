import { useState } from 'react';
import type { ReactNode } from 'react';
import type { HowItWorks } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { TOOLKIT_REPO } from '../shell/links';
import { Badge } from '../ui/Badge';
import { HideButton } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { TitleBlock } from '../ui/TitleBlock';
import { CodeView, JsonView } from './JsonView';

/** The stages an object passes through, as the detail panel's tabs. */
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

export interface Stages {
  extractor: Stage;
  core: Stage;
  scene: Stage;
  /** The calls that produce the other stages. */
  code: string;
  /** How the toolkit gets the object, with the README sections and the source behind it; none for an object with no kind. */
  docs: readonly HowItWorks[];
}

/** What the detail shows on top: badges, a title and whatever describes the object in the game's words. */
export function DetailHead({
  badges,
  title,
  onHide,
  children,
}: {
  badges: readonly string[];
  title: string;
  onHide: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="detail-head">
      <div className="detail-title">
        <div className="badges">
          {badges.map((badge) => (
            <Badge key={badge}>{badge}</Badge>
          ))}
        </div>
        <h2>{title}</h2>
        {children}
      </div>
      <HideButton side="right" label="detail panel" onClick={onHide} />
    </div>
  );
}

/** The stage tabs over one object. */
export function StageTabs({ stages }: { stages: Stages }) {
  const [tab, setTab] = useState<StageKey>('extractor');

  return (
    <Tabs tabs={STAGE_TABS} active={tab} onChange={setTab}>
      {tab === 'code' && (
        <>
          <p className="caption">The calls that produce each stage</p>
          <CodeView code={stages.code} />
        </>
      )}
      {tab === 'docs' && (
        <>
          <p className="caption">How it works · in short, the full story in tree-core&apos;s README</p>
          {stages.docs.length === 0 ? (
            <p className="caption">Nothing to explain: the toolkit does not know what this is.</p>
          ) : (
            stages.docs.map((note) => <HowItWorksBlock key={note.readme} note={note} />)
          )}
        </>
      )}
      {tab !== 'code' && tab !== 'docs' && (
        <>
          <p className="caption">{stages[tab].caption}</p>
          <JsonView value={stages[tab].value} />
          {stages[tab].extra}
        </>
      )}
    </Tabs>
  );
}

/** The detail panel's frame: its body, then the drawing's title block. */
export function DetailPanel({ drawing, patch, children }: { drawing: string; patch: string; children: ReactNode }) {
  return (
    <div className="detail">
      <div className="detail-body">{children}</div>
      <TitleBlock
        entries={[
          { term: 'Project', value: 'poe2-toolkit', href: TOOLKIT_REPO },
          { term: 'Drawing', value: `explorer / ${drawing}` },
          { term: 'Source', value: 'GGPK patch CDN' },
          { term: 'Rev', value: patch },
        ]}
      />
    </div>
  );
}
