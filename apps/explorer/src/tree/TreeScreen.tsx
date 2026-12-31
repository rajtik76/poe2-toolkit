import type { TooltipInput } from '@poe2-toolkit/tooltip-core';
import { useTooltipPin } from '@poe2-toolkit/tooltip-react';
import { classifyNode, hubArt, questPassives, shownNode, toggleQuestReward } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, WorldRect } from '@poe2-toolkit/tree-core';
import { centreSprites, TreeView } from '@poe2-toolkit/tree-react';
import type { HighlightStyle, RenderResources } from '@poe2-toolkit/tree-react';
import { buildScene, nodeBounds } from '@poe2-toolkit/tree-scene';
import { useCallback, useMemo, useRef, useState } from 'react';
import { defaultClassId } from '../data/classes';
import { atlasUrl, centreArtUrl } from '../data/treeBundle';
import type { TreeSource } from '../data/treeBundle';
import { SheetScreen } from '../shell/SheetScreen';
import { useDebounced } from '../ui/useDebounced';
import { attributePicksFor, withAttributePick } from './attributePick';
import { HoverTooltip } from './HoverTooltip';
import type { TooltipKit } from './HoverTooltip';
import { masteryKey, withLitMasteries } from './litMasteries';
import { NodePanel } from './NodePanel';
import type { NodeStages } from './NodePanel';
import { findNodes, listNodes, nodeKinds, sceneParts } from './nodeQuery';
import type { PartKind } from './nodeQuery';
import { NodeSidebar } from './NodeSidebar';
import { nodeSprites, questRewardSprites } from './nodeSprites';
import type { QuestRewardStages } from './QuestRewardDetail';
import { jewelsFor, withSampleJewel } from './sampleJewels';
import { TreeControls } from './TreeControls';

/** Rings in the page's light colour (--paper in tokens.css) over a blue glow: the orange is exile2exile's. */
const RING_STYLE: HighlightStyle = { glowColor: 0x9cc3ff, coreColor: 0xeef1f7 };

/** World units of margin around a node the view pans to. */
const FOCUS_PADDING = 1200;

/** How long the search box must sit still before the list and the tree follow it. */
const SEARCH_DEBOUNCE_MS = 200;

export interface TreeScreenProps {
  source: TreeSource;
  /** Where the tree bundle is served from; the hub art sits in its `centre/`. */
  base: string;
  resources: RenderResources | null;
  /** Selection from the URL on first render. */
  initialNode: number | null;
  /** Reports the selection, to keep it in the URL. */
  onSelect: (skill: number | null) => void;
  /** The tooltip data, once loaded: the hover tooltip and the panel's tooltip need it, and draw nothing without it. */
  tooltips: TooltipKit | null;
}

/** The node under the pointer, where the pointer is and the size of the area it is in. */
interface Hover {
  skill: number;
  pointer: { x: number; y: number };
  area: { w: number; h: number };
}

export function TreeScreen({ source, base, resources, initialNode, onSelect, tooltips }: TreeScreenProps) {
  const { raw, data, patch, classes } = source;
  const [classId, setClassId] = useState(() => defaultClassId(classes));
  const [ascendId, setAscendId] = useState<string | undefined>(undefined);
  const [art, setArt] = useState(true);
  const [ids, setIds] = useState(false);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<PartKind>>(new Set());
  const [selected, setSelected] = useState(initialNode);
  // The sample jewel tried in the picked socket, by its label; it moves along to the next socket picked.
  const [jewel, setJewel] = useState('');
  // The option tried on the picked attribute node, by its skill id; it moves along to the next one picked.
  const [attribute, setAttribute] = useState<number | null>(null);
  // The quest rewards taken in the panel: all of the build there is, with the picked socket or attribute node.
  const [quests, setQuests] = useState<Pick<BuildAllocation, 'allocated' | 'variantChoices'>>({ allocated: [] });
  // The latest report from the tree, and what the tooltip shows: the same, except while the pin holds it.
  const [hover, setHover] = useState<Hover | null>(null);
  const [shown, setShown] = useState<Hover | null>(null);
  const pin = useTooltipPin();
  const area = useRef<HTMLDivElement>(null);
  const pointerType = useRef('mouse');

  // Not held, the tooltip follows the latest report, the one that came in while it was held too.
  if (!pin.held && shown !== hover) {
    setShown(hover);
  }

  const picked = selected === null ? undefined : data.nodes[selected];
  // A plain socket, or a notable that holds one (Crystalline Phylactery).
  const socket = picked && (classifyNode(picked) === 'jewel' || picked.containJewelSocket) ? picked.skill : null;
  const allocation = useMemo<BuildAllocation>(() => {
    const build = { classId, ...(ascendId !== undefined && { ascendId }), ...quests };

    if (socket !== null) {
      return withSampleJewel(data, build, socket, jewel);
    }

    return selected === null ? build : withAttributePick(data, build, selected, attribute);
  }, [data, classId, ascendId, socket, jewel, quests, selected, attribute]);
  const scene = useMemo(() => buildScene(data, { allocation }), [data, allocation]);
  const hub = useMemo(() => {
    const art = hubArt(data, classId, ascendId);

    return art && centreSprites(art, centreArtUrl(base));
  }, [data, classId, ascendId, base]);
  const placed = useMemo(() => new Map(scene.nodes.map((node) => [node.skill, node])), [scene]);
  const parts = useMemo(() => sceneParts(scene), [scene]);
  const passives = useMemo(() => new Map(questPassives(data, allocation).map((passive) => [passive.skill, passive])), [data, allocation]);
  const effects = useMemo(() => new Map(scene.masteryEffects.map((effect) => [effect.skill, effect])), [scene]);
  // A new set of found masteries rebuilds the whole tree scene, too costly to do on every keystroke.
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const hits = useMemo(() => findNodes(data, allocation, settledQuery), [data, allocation, settledQuery]);
  // Kinds of the nodes the list can show at all, so no chip filters down to nothing.
  const kindOptions = useMemo(
    () => nodeKinds(listNodes(findNodes(data, allocation, ''), parts, new Set())),
    [data, allocation, parts],
  );
  // A picked kind whose chip went away (its nodes left with the ascendancy) stops filtering, or the list could empty
  // with no chip left to turn it off.
  const activeKinds = useMemo<ReadonlySet<PartKind>>(
    () => new Set(kindOptions.filter((kind) => kinds.has(kind))),
    [kindOptions, kinds],
  );
  const listed = useMemo(() => listNodes(hits, parts, activeKinds), [hits, parts, activeKinds]);
  const boundsOf = (skill: number) =>
    nodeBounds(scene, [skill], { padding: FOCUS_PADDING, ...(ascendId !== undefined && { ascendancy: ascendId }) });
  // Set only by a pick (and the URL's node on load), so a class or ascendancy switch never moves the view.
  const [focus, setFocus] = useState<WorldRect | null>(() => (initialNode === null ? null : boundsOf(initialNode)));
  // The search hits get a ring, and so does the picked node, which also sits in the middle of the view after a pick.
  const rings = useMemo(() => {
    const ringed = new Set(settledQuery.trim() === '' ? [] : hits);

    if (selected !== null) {
      ringed.add(selected);
    }

    return ringed.size === 0 ? null : ringed;
  }, [settledQuery, hits, selected]);
  // A mastery gets no ring, so a marked one shows by its lit pattern instead (see withLitMasteries).
  const litKey = useMemo(() => masteryKey(rings, placed), [rings, placed]);
  const drawnScene = useMemo(() => withLitMasteries(scene, litKey), [scene, litKey]);
  // Every listed id is a quest reward's or comes from searchNodes over this tree, so it is always there.
  const nameOf = useCallback((skill: number) => (passives.get(skill)?.reward ?? shownNode(data, skill, allocation)!).name, [data, allocation, passives]);

  const questReward = useMemo<QuestRewardStages | null>(() => {
    const core = selected === null ? undefined : passives.get(selected);

    return core
      ? {
          // Data with rewards for the core has them in the export.
          exported: raw.questRewards!.filter(({ skill, choiceOf }) => skill === core.skill || choiceOf === core.skill),
          core,
          placed: scene.questRewards.find(({ skill }) => skill === core.skill),
        }
      : null;
  }, [selected, passives, raw, scene]);

  const stages = useMemo<NodeStages | null>(
    () =>
      selected === null
        ? null
        : {
            skill: selected,
            exported: raw.nodes[selected],
            core: data.nodes[selected],
            placed: placed.get(selected),
            effect: effects.get(selected),
            edges: (raw.edges ?? []).filter((edge) => Number(edge.from) === selected || Number(edge.to) === selected),
            connections: scene.connections.filter((conn) => conn.from === selected || conn.to === selected),
            shown: shownNode(data, selected, allocation),
            attributes: attributePicksFor(data, selected, ascendId),
            socket: socket === null ? null : { radii: raw.jewelRadii, placed: scene.jewelRadii.find((circle) => circle.skill === socket), takes: jewelsFor(data, socket).map(({ label }) => label) },
          },
    [selected, socket, raw, data, scene, placed, effects, allocation, ascendId],
  );

  const sprites = useMemo(() => {
    const node = selected === null ? undefined : placed.get(selected);

    if (questReward?.placed && resources) {
      return questRewardSprites(questReward.placed, resources, atlasUrl(base));
    }

    return node && resources ? nodeSprites(node, effects.get(node.skill), resources, atlasUrl(base)) : [];
  }, [selected, placed, effects, questReward, resources, base]);

  // A touch reports no leave, so a tooltip opened by a tap would stay: on touch the panel shows the node instead.
  const hovered = (skill: number | null, screen?: { x: number; y: number }) => {
    const next =
      skill === null || screen === undefined || pointerType.current === 'touch'
        ? null
        : { skill, pointer: screen, area: { w: area.current!.clientWidth, h: area.current!.clientHeight } };

    setHover(next);

    if (!pin.held) {
      setShown(next);
    }
  };
  const notePointer = (event: { pointerType: string }) => {
    pointerType.current = event.pointerType;
  };
  const tooltipOf = (skill: number): TooltipInput | undefined => {
    if (passives.has(skill)) {
      return { kind: 'questReward', id: skill, tree: data, allocation };
    }

    return data.nodes[skill] && { kind: 'node', id: skill, tree: data, allocation };
  };
  const hoveredInput = shown === null ? undefined : tooltipOf(shown.skill);

  const select = (skill: number) => {
    setSelected(skill);
    onSelect(skill);
  };

  const pick = (skill: number) => {
    select(skill);
    setFocus(boundsOf(skill));
  };

  const toggleKind = (kind: PartKind) => {
    const next = new Set(activeKinds);

    if (!next.delete(kind)) {
      next.add(kind);
    }

    setKinds(next);
  };

  const changeClass = (next: number) => {
    setClassId(next);
    setAscendId(undefined);
  };

  const pickedName = questReward?.core.reward.name ?? stages?.shown?.name;

  return (
    <SheetScreen
      sheet="tree"
      {...(pickedName !== undefined && { picked: pickedName })}
      stats={`${Object.keys(raw.nodes).length} nodes`}
      controls={
        <TreeControls
          classes={classes}
          classId={classId}
          ascendId={ascendId}
          art={art}
          artReady={resources !== null}
          ids={ids}
          onClass={changeClass}
          onAscendancy={setAscendId}
          onArt={setArt}
          onIds={setIds}
        />
      }
      left={{
        label: 'parts list',
        content: (hide) => (
          <NodeSidebar
            query={query}
            onQuery={setQuery}
            kinds={kindOptions}
            picked={activeKinds}
            onToggleKind={toggleKind}
            nodes={listed}
            selected={selected}
            nameOf={nameOf}
            onPick={pick}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div ref={area} className="tree-area" onPointerDown={notePointer} onPointerMove={notePointer}>
        <TreeView
          scene={drawnScene}
          {...(art && resources !== null && { resources })}
          {...(art && resources !== null && hub && { centreSprites: hub })}
          activeClassId={classId}
          {...(ascendId !== undefined && { activeAscendancy: ascendId })}
          highlight={rings}
          highlightStyle={RING_STYLE}
          activeJewel={socket}
          focus={focus}
          debugIds={ids}
          wheelZoom
          onNodeClick={select}
          onNodeHover={hovered}
          onQuestRewardClick={select}
          onQuestRewardHover={hovered}
        />
        {shown !== null && hoveredInput !== undefined && tooltips !== null && (
          <HoverTooltip input={hoveredInput} pointer={shown.pointer} area={shown.area} kit={tooltips} pin={pin} />
        )}
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => (
          <NodePanel
            stages={stages}
            sprites={sprites}
            patch={patch}
            data={data}
            allocation={allocation}
            tooltips={tooltips}
            jewel={jewel}
            onJewel={setJewel}
            attribute={attribute}
            onAttribute={setAttribute}
            questReward={questReward}
            onQuestReward={(skill) => setQuests((current) => toggleQuestReward(data, current, skill))}
            questRewards={data.questRewards}
            jewelPassives={data.jewelPassives}
            onHide={hide}
          />
        ),
      }}
    />
  );
}
