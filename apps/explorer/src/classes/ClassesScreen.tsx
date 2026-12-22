import { hubArt } from '@poe2-toolkit/tree-core';
import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { centreSprites, TreeView } from '@poe2-toolkit/tree-react';
import { buildScene, hubBounds } from '@poe2-toolkit/tree-scene';
import { useMemo, useState } from 'react';
import { defaultClassId, findClass, hasAscendancy } from '../data/classes';
import { centreArtUrl } from '../data/treeBundle';
import type { TreeSource } from '../data/treeBundle';
import { RenderField, SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { ClassList } from './ClassList';
import { ClassPanel } from './ClassPanel';
import { hubScene } from './hubScene';
import { HUB } from './pick';
import type { ClassPick } from './pick';

export interface ClassesScreenProps {
  source: TreeSource;
  /** Where the tree bundle is served from; the hub art sits in its `centre/`. */
  base: string;
  /** The pick from the URL on first render. */
  initialPick: ClassPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: ClassPick) => void;
}

/** A pick the catalog can show: an unknown class falls back to the hub, an unknown ascendancy to its class. */
function knownPick(source: TreeSource, pick: ClassPick): ClassPick {
  if (pick.kind === 'hub' || !findClass(source.classes, pick.classId)) {
    return HUB;
  }

  if (pick.kind === 'ascendancy' && !hasAscendancy(source.classes, pick.classId, pick.ascendancy)) {
    return { kind: 'class', classId: pick.classId };
  }

  return pick;
}

/** The hub, the classes and their ascendancies: how the centre is put together and where each class starts. */
export function ClassesScreen({ source, base, initialPick, onPick }: ClassesScreenProps) {
  const { data, classes } = source;
  const [pick, setPick] = useState(() => knownPick(source, initialPick));
  // The hub shows the class picked last, so picking the hub keeps the view where it was.
  const [classId, setClassId] = useState(() => (pick.kind === 'hub' ? defaultClassId(classes) : pick.classId));
  const [art, setArt] = useState(true);
  const ascendancy = pick.kind === 'ascendancy' ? pick.ascendancy : undefined;

  const allocation = useMemo<BuildAllocation>(
    () => ({ classId, ...(ascendancy !== undefined && { ascendId: ascendancy }), allocated: [] }),
    [classId, ascendancy],
  );
  const scene = useMemo(() => buildScene(data, { allocation }), [data, allocation]);
  const drawn = useMemo(() => hubScene(scene, ascendancy), [scene, ascendancy]);
  // The hub never moves, so the view is framed on it once.
  const [focus] = useState(() => hubBounds(scene));
  const artUrl = useMemo(() => centreArtUrl(base), [base]);
  const hub = useMemo(() => {
    const names = hubArt(data, classId, ascendancy);

    return names && centreSprites(names, artUrl);
  }, [data, classId, ascendancy, artUrl]);

  const select = (next: ClassPick) => {
    setPick(next);

    if (next.kind !== 'hub') {
      setClassId(next.classId);
    }

    onPick(next);
  };

  return (
    <SheetScreen
      bar={
        <SheetBar sheet="classes" stats={`${classes.length} classes`}>
          <RenderField art={art} artReady onArt={setArt} />
        </SheetBar>
      }
      left={{
        label: 'class list',
        content: (hide) => <ClassList classes={classes} pick={pick} onPick={select} onHide={hide} />,
      }}
      canvas={
        <TreeView
          scene={drawn}
          // No atlases: a disc's nodes stay plain placeholders, so nothing here looks like it wants a click. The
          // render switch applies to the hub art alone.
          {...(art && hub && { centreSprites: hub })}
          activeClassId={classId}
          {...(ascendancy !== undefined && { activeAscendancy: ascendancy })}
          focus={focus}
        />
      }
      // The hub is a picture here: framed once, with no pan, zoom or hover.
      frozen
      right={{
        label: 'detail panel',
        content: (hide) => <ClassPanel pick={pick} classId={classId} source={source} scene={scene} artUrl={artUrl} onHide={hide} />,
      }}
    />
  );
}
