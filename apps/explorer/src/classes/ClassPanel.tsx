import { ascendancyDiscOwner, ascendancyOffset, hubArt } from '@poe2-toolkit/tree-core';
import type { Scene } from '@poe2-toolkit/tree-core';
import type { ReactNode } from 'react';
import type { TreeSource } from '../data/treeBundle';
import { ASCENDANCY_HOW_IT_WORKS, CLASS_HOW_IT_WORKS, HUB_HOW_IT_WORKS } from '../docs/howItWorks';
import type { HowItWorks } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { JsonView } from '../inspector/JsonView';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import type { Stages } from '../inspector/StagePanel';
import { ArtStrip } from './ArtStrip';
import { classCode } from './classCode';
import type { ClassPick } from './pick';

export interface ClassPanelProps {
  pick: ClassPick;
  /** The class the hub shows: the picked one, or the last one picked for the hub itself. */
  classId: number;
  source: TreeSource;
  scene: Scene;
  /** Where the hub images are served from. */
  artUrl: (name: string) => string;
  onHide: () => void;
}

function stagesFor({ pick, classId, source, scene, artUrl }: ClassPanelProps): {
  badges: string[];
  title: string;
  note: HowItWorks;
  stages: Stages;
} {
  const { raw, data, patch, classes } = source;
  const cls = data.classes.find((candidate) => candidate.id === classId)!;
  const code = classCode(pick, classId, patch);

  if (pick.kind === 'hub') {
    return {
      badges: ['hub'],
      title: 'Hub',
      note: HUB_HOW_IT_WORKS,
      stages: {
        extractor: {
          caption: "CatalogClass[] · tree-extractor's classes.json, one entry per playable class",
          value: classes,
          extra: <ArtStrip art={hubArt(data, classId)!} url={artUrl} />,
        },
        core: { caption: `CentreArt · ${cls.name}'s centre: the hub's layers at native size`, value: cls.centre },
        scene: { caption: 'CentreLayout · scene.centre: ring layer radii, the visible frame (rim) and each class anchor', value: scene.centre },
        code,
      },
    };
  }

  const art = hubArt(data, classId, pick.kind === 'ascendancy' ? pick.ascendancy : undefined)!;
  const artStrip = <ArtStrip art={art} url={artUrl} />;

  if (pick.kind === 'class') {
    return {
      badges: ['class', String(classId)],
      title: cls.name,
      note: CLASS_HOW_IT_WORKS,
      stages: {
        extractor: { caption: "ExportClass · tree-extractor's data.json classes[]", value: raw.classes[classId], extra: artStrip },
        core: { caption: 'ClassDef · after normalizeGggTree', value: cls },
        scene: {
          caption: 'ClassAnchor · scene.centre.classes: where the class starts on the rim and how its ring turns',
          value: scene.centre.classes.find((anchor) => anchor.classId === classId),
          extra: <Extra caption="HubArt · hubArt(data, classId): its portrait and both rings" value={art} />,
        },
        code,
      },
    };
  }

  const asc = cls.ascendancies.find((candidate) => candidate.id === pick.ascendancy)!;

  return {
    badges: ['ascendancy', asc.internalId],
    title: asc.name,
    note: ASCENDANCY_HOW_IT_WORKS,
    stages: {
      extractor: {
        caption: "ExportClass ascendancy · tree-extractor's data.json classes[].ascendancies[]",
        // The catalog lists only ascendancies the export has, under the same class index.
        value: raw.classes[classId]!.ascendancies!.find((candidate) => candidate.id === asc.internalId),
        extra: artStrip,
      },
      core: { caption: 'AscendancyDef · after normalizeGggTree', value: asc },
      scene: {
        caption: 'Disc placement · ascendancyDiscOwner and ascendancyOffset for this build',
        value: { discOwner: ascendancyDiscOwner(scene, asc.id), offset: ascendancyOffset(scene, asc.id) },
        extra: <Extra caption="HubArt · hubArt(data, classId, ascendancy): its portrait and both rings" value={art} />,
      },
      code,
    },
  };
}

function Extra({ caption, value }: { caption: string; value: unknown }): ReactNode {
  return (
    <>
      <p className="caption">{caption}</p>
      <JsonView value={value} />
    </>
  );
}

/** The detail of the hub, a class or an ascendancy, at each stage. */
export function ClassPanel(props: ClassPanelProps) {
  const { badges, title, note, stages } = stagesFor(props);

  return (
    <DetailPanel drawing="classes" patch={props.source.patch}>
      <DetailHead badges={badges} title={title} onHide={props.onHide}>
        <HowItWorksBlock note={note} />
      </DetailHead>
      <StageTabs stages={stages} />
    </DetailPanel>
  );
}
