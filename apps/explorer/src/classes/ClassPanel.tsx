import { ascendancySkills, hubArt } from '@poe2-toolkit/tree-core';
import { ascendancyDiscOwner, ascendancyOffset } from '@poe2-toolkit/tree-scene';
import type { Scene } from '@poe2-toolkit/tree-scene';
import type { TreeSource } from '../data/treeBundle';
import { ASCENDANCY_HOW_IT_WORKS, CLASS_HOW_IT_WORKS, HUB_HOW_IT_WORKS } from '../docs/howItWorks';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { DetailHead, DetailPanel, STAGE_TABS, StageTabs } from '../inspector/StagePanel';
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
  stages: Stages;
} {
  const { raw, data, patch, classes } = source;
  const cls = data.classes.find((candidate) => candidate.id === classId)!;
  const code = classCode(pick, classId, patch);

  if (pick.kind === 'hub') {
    return {
      badges: ['hub'],
      title: 'Hub',
      stages: {
        extractor: {
          caption: "CatalogClass[] · tree-extractor's classes.json, one entry per playable class",
          value: classes,
          extra: <ArtStrip art={hubArt(data, classId)!} url={artUrl} />,
        },
        core: { caption: `CentreArt · ${cls.name}'s centre: the hub's layers at native size`, value: cls.centre },
        scene: { caption: 'CentreLayout · scene.centre: ring layer radii, the visible frame (rim) and each class anchor', value: scene.centre },
        code,
        docs: [HUB_HOW_IT_WORKS],
      },
    };
  }

  const art = hubArt(data, classId, pick.kind === 'ascendancy' ? pick.ascendancy : undefined)!;
  const artStrip = <ArtStrip art={art} url={artUrl} />;

  if (pick.kind === 'class') {
    return {
      badges: ['class', String(classId)],
      title: cls.name,
      stages: {
        extractor: { caption: "ExportClass · tree-extractor's data.json classes[]", value: raw.classes[classId], extra: artStrip },
        core: { caption: 'ClassDef · after normalizeGggTree', value: cls },
        scene: {
          caption: 'ClassAnchor · scene.centre.classes: where the class starts on the rim and how its ring turns',
          value: scene.centre.classes.find((anchor) => anchor.classId === classId),
          extra: <CaptionedJson caption="HubArt · hubArt(data, classId): its portrait and both rings" value={art} />,
        },
        code,
        docs: [CLASS_HOW_IT_WORKS],
      },
    };
  }

  const asc = cls.ascendancies.find((candidate) => candidate.id === pick.ascendancy)!;

  return {
    badges: ['ascendancy', asc.internalId],
    title: asc.name,
    stages: {
      extractor: {
        caption: "ExportClass ascendancy · tree-extractor's data.json classes[].ascendancies[]",
        // The catalog lists only ascendancies the export has, under the same class index.
        value: raw.classes[classId]!.ascendancies!.find((candidate) => candidate.id === asc.internalId),
        extra: artStrip,
      },
      core: {
        caption: 'AscendancyDef · after normalizeGggTree',
        value: asc,
        extra: (
          <CaptionedJson
            caption="AscendancySkill[] · ascendancySkills(data): its nodes that grant a skill, as ascendancy-skills.json has them"
            value={ascendancySkills(data).filter((skill) => skill.ascendancy === asc.id)}
          />
        ),
      },
      scene: {
        caption: 'Disc placement · ascendancyDiscOwner and ascendancyOffset for this build',
        value: { discOwner: ascendancyDiscOwner(scene, asc.id), offset: ascendancyOffset(scene, asc.id) },
        extra: <CaptionedJson caption="HubArt · hubArt(data, classId, ascendancy): its portrait and both rings" value={art} />,
      },
      code,
      docs: [ASCENDANCY_HOW_IT_WORKS],
    },
  };
}

/** The detail of the hub, a class or an ascendancy, at each stage. */
export function ClassPanel(props: ClassPanelProps) {
  const { badges, title, stages } = stagesFor(props);

  return (
    <DetailPanel drawing="classes" patch={props.source.patch}>
      <DetailHead badges={badges} title={title} onHide={props.onHide} />
      <StageTabs tabs={STAGE_TABS} stages={stages} />
    </DetailPanel>
  );
}
