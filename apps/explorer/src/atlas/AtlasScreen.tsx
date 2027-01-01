import { Button } from '@headlessui/react';
import { useTooltipPin } from '@poe2-toolkit/tooltip-react';
import { atlasOutcome, atlasPoints, chooseAtlasOption, toggleAtlasNode } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation, WorldRect } from '@poe2-toolkit/tree-core';
import { TreeView } from '@poe2-toolkit/tree-react';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import { buildAtlasScene, nodeBounds } from '@poe2-toolkit/tree-scene';
import { useMemo, useRef, useState } from 'react';
import { atlasBackgroundUrl, atlasTreeAtlasUrl } from '../data/atlasBundle';
import type { AtlasSource } from '../data/atlasBundle';
import { RenderField } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { HoverTooltip } from '../tree/HoverTooltip';
import type { TooltipKit } from '../tree/HoverTooltip';
import { findNodes, listNodes, nodeKinds, sceneParts } from '../tree/nodeQuery';
import type { PartKind } from '../tree/nodeQuery';
import { NodeSidebar } from '../tree/NodeSidebar';
import { nodeSprites } from '../tree/nodeSprites';
import { RING_STYLE } from '../tree/ringStyle';
import { toggled } from '../ui/toggled';
import { AtlasPanel } from './AtlasPanel';
import { previewOf } from './atlasPreview';
import { atlasScreenImages } from './atlasSprites';
import { AtlasTrees } from './AtlasTrees';
import type { AtlasPick } from './urlState';

/** World units of margin around a node the view moves to. */
const FOCUS_PADDING = 600;

const NOTHING: AtlasAllocation = { allocated: [] };

/** The node under the pointer, where the pointer is and the size of the area it is in. */
interface Hover {
  skill: number;
  pointer: { x: number; y: number };
  area: { w: number; h: number };
}

export interface AtlasScreenProps {
  source: AtlasSource;
  /** The tree's folder, whose `atlas-tree/` has the art. */
  base: string;
  resources: RenderResources | null;
  /** The pick from the URL on first render. */
  initialPick: AtlasPick;
  onPick: (pick: AtlasPick) => void;
  /** The tooltip data, once loaded. */
  tooltips: TooltipKit | null;
}

/** The passive tree of the Atlas, one of its seven trees at a time: a click allocates, as in the game. */
export function AtlasScreen({ source, base, resources, initialPick, onPick, tooltips }: AtlasScreenProps) {
  const { data } = source;
  // The data has its trees: the loader refuses a file without them.
  const trees = data.atlasTrees!;
  const [selected, setSelected] = useState(initialPick.node);
  // A picked node's tree, else the one asked for, else the general one.
  const [tree, setTree] = useState(() => (initialPick.node === null ? undefined : data.nodes[initialPick.node]?.atlasTree) ?? (trees.find(({ id }) => id === initialPick.tree) ?? trees[0]!).id);
  const [allocation, setAllocation] = useState(NOTHING);
  const [art, setArt] = useState(true);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<PartKind>>(new Set());
  const [hover, setHover] = useState<Hover | null>(null);
  // What the tooltip shows: the hovered node, except while the pin holds the last one.
  const [shown, setShown] = useState<Hover | null>(null);
  const pin = useTooltipPin();
  const area = useRef<HTMLDivElement>(null);
  const pointerType = useRef('mouse');

  if (!pin.held && shown !== hover) {
    setShown(hover);
  }

  const scene = useMemo(() => buildAtlasScene(data, tree, { allocation }), [data, tree, allocation]);
  const parts = useMemo(() => sceneParts(scene), [scene]);
  const points = useMemo(() => atlasPoints(data, allocation), [data, allocation]);
  const hits = useMemo(() => findNodes(data, allocation, query), [data, allocation, query]);
  const kindOptions = useMemo(() => nodeKinds(listNodes(findNodes(data, allocation, ''), parts, new Set())), [data, allocation, parts]);
  // A kind the tree shown has none of stops filtering: its chip is gone.
  const activeKinds = useMemo<ReadonlySet<PartKind>>(() => new Set(kindOptions.filter((kind) => kinds.has(kind))), [kindOptions, kinds]);
  const listed = useMemo(() => listNodes(hits, parts, activeKinds), [hits, parts, activeKinds]);
  const boundsOf = (skill: number) => nodeBounds(scene, [skill], { padding: FOCUS_PADDING });
  const [focus, setFocus] = useState<WorldRect | null>(() => (initialPick.node === null ? null : boundsOf(initialPick.node)));
  const rings = useMemo(() => {
    const ringed = new Set(query.trim() === '' ? [] : hits);

    return selected === null ? ringed : ringed.add(selected);
  }, [query, hits, selected]);
  const preview = useMemo(() => (hover === null ? null : previewOf(scene, atlasOutcome(data, allocation, hover.skill))), [scene, data, allocation, hover]);
  const drawn = art ? resources : null;
  const atlasUrl = useMemo(() => atlasTreeAtlasUrl(base), [base]);
  const background = atlasBackgroundUrl(base, tree);
  const images = useMemo(() => {
    const placed = scene.nodes.find(({ skill }) => skill === selected);

    if (resources === null) {
      return [];
    }

    return placed ? nodeSprites(placed, undefined, resources, atlasUrl) : selected === null ? atlasScreenImages(tree, resources, atlasUrl, background) : [];
  }, [scene, selected, resources, atlasUrl, tree, background]);

  const select = (skill: number | null, on = tree) => {
    setSelected(skill);
    onPick({ tree: on, node: skill });
  };
  const toggle = (skill: number) => setAllocation((current) => toggleAtlasNode(data, current, skill));
  const showTree = (next: string) => {
    setTree(next);
    setHover(null);
    setFocus(null);
    select(null, next);
  };
  // A touch reports no leave, so a tooltip opened by a tap would stay: on touch the panel shows the node instead.
  const hovered = (skill: number | null, screen?: { x: number; y: number }) =>
    setHover(
      skill === null || screen === undefined || pointerType.current === 'touch'
        ? null
        : { skill, pointer: screen, area: { w: area.current!.clientWidth, h: area.current!.clientHeight } },
    );
  const notePointer = (event: { pointerType: string }) => {
    pointerType.current = event.pointerType;
  };
  const { used, max } = points.find(({ id }) => id === tree)!;
  const pickedName = selected === null ? undefined : data.nodes[selected]?.name;

  return (
    <SheetScreen
      sheet="atlas"
      {...(pickedName !== undefined && { picked: pickedName })}
      stats={`${tree} · ${used}/${max} points`}
      controls={
        <>
          <RenderField art={art} artReady={resources !== null} onArt={setArt} />
          <Button className="ui-button" disabled={allocation.allocated.length === 0} onClick={() => setAllocation(NOTHING)}>
            Clear all trees
          </Button>
        </>
      }
      left={{
        label: 'parts list',
        content: (hide) => (
          <NodeSidebar
            query={query}
            onQuery={setQuery}
            kinds={kindOptions}
            picked={activeKinds}
            onToggleKind={(kind) => setKinds(toggled(activeKinds, kind))}
            nodes={listed}
            selected={selected}
            // Every listed id is a node of the tree shown.
            nameOf={(skill) => data.nodes[skill]!.name}
            onPick={(skill) => {
              select(skill);
              setFocus(boundsOf(skill));
            }}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div ref={area} className="tree-area" onPointerDown={notePointer} onPointerMove={notePointer}>
          <TreeView
            scene={scene}
            {...(drawn && { resources: drawn, atlasBackground: background, style: { background: `url("${atlasBackgroundUrl(base, 'tile')}")` } })}
            atlasFont="'Fontin SmallCaps', serif"
            highlight={rings}
            highlightStyle={RING_STYLE}
            preview={preview}
            focus={focus}
            wheelZoom
            onNodeClick={(skill) => {
              select(skill);
              toggle(skill);
            }}
            onNodeHover={hovered}
          />
          <AtlasTrees trees={points} current={tree} onPick={showTree} resources={drawn} atlasUrl={atlasUrl} />
          {shown !== null && tooltips !== null && (
            <HoverTooltip input={{ kind: 'node', id: shown.skill, tree: data, allocation }} pointer={shown.pointer} area={shown.area} kit={tooltips} pin={pin} />
          )}
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => (
          <AtlasPanel
            source={source}
            tree={tree}
            scene={scene}
            allocation={allocation}
            selected={selected}
            images={images}
            tooltips={tooltips}
            onToggle={toggle}
            onOption={(skill, option) => setAllocation((current) => chooseAtlasOption(data, current, skill, option))}
            onHide={hide}
          />
        ),
      }}
    />
  );
}
