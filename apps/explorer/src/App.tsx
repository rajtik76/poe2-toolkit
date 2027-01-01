import { useCallback, useMemo, useState } from 'react';
import { AtlasScreen } from './atlas/AtlasScreen';
import { readAtlasPick, withAtlasPick } from './atlas/urlState';
import type { AtlasPick } from './atlas/urlState';
import { AugmentsScreen } from './augments/AugmentsScreen';
import { readAugmentsPick, withAugmentsPick } from './augments/urlState';
import type { AugmentsPick } from './augments/urlState';
import { ClassesScreen } from './classes/ClassesScreen';
import { readPick, withPick } from './classes/pick';
import type { ClassPick } from './classes/pick';
import { loadAtlasResources, loadAtlasSource } from './data/atlasBundle';
import type { Fetchers } from './data/fetchers';
import { gemTooltipArtUrl } from './data/gemTooltip';
import type { GemArtInput } from './data/gemTooltip';
import { tooltipArtUrl } from './data/tooltipBundle';
import { useGems } from './data/useGems';
import { useItems } from './data/useItems';
import { usePaperdoll } from './data/usePaperdoll';
import { usePassives } from './data/usePassives';
import { usePatch } from './data/usePatch';
import { useRunes } from './data/useRunes';
import { useSkillpanel } from './data/useSkillpanel';
import { useSource } from './data/useSource';
import { useTooltips } from './data/useTooltips';
import { useTree } from './data/useTree';
import { GemsScreen } from './gems/GemsScreen';
import { readGemPick, withGemPick } from './gems/urlState';
import type { GemPick } from './gems/urlState';
import { ItemsScreen } from './items/ItemsScreen';
import type { ItemsPick } from './items/urlState';
import { readItemsPick, withItemsPick } from './items/urlState';
import { modEntries } from './mods/modQuery';
import { ModsScreen } from './mods/ModsScreen';
import { readModsPick, withModsPick } from './mods/urlState';
import type { ModsPick } from './mods/urlState';
import { PaperdollScreen } from './paperdoll/PaperdollScreen';
import { readPaperdollPick, withPaperdollPick } from './paperdoll/urlState';
import type { PaperdollPick } from './paperdoll/urlState';
import type { HitKind, SearchSources } from './search/searchQuery';
import { SearchScreen } from './search/SearchScreen';
import { readSearchPick, withSearchPick } from './search/urlState';
import type { SearchPick } from './search/urlState';
import { LegalScreen } from './shell/LegalScreen';
import { OverviewScreen } from './shell/OverviewScreen';
import { LoadNotice, Page } from './shell/Page';
import { isLegal, readSheet } from './shell/sheets';
import type { SheetKey } from './shell/sheets';
import { SkillpanelScreen } from './skillpanel/SkillpanelScreen';
import { readSkillPick, withSkillPick } from './skillpanel/urlState';
import type { SkillPick } from './skillpanel/urlState';
import { TooltipsScreen } from './tooltips/TooltipsScreen';
import { readTooltipPick, withTooltipPick } from './tooltips/urlState';
import type { TooltipPick } from './tooltips/urlState';
import { TreeScreen } from './tree/TreeScreen';
import { readSelectedNode, withSelectedNode } from './tree/urlState';

/** Keeps a pick in the URL without a new history entry, so a pick can be linked. */
function useUrlKeeper<T>(withValue: (href: string, value: T) => string): (value: T) => void {
  return useCallback((value: T) => window.history.replaceState(null, '', withValue(window.location.href, value)), [withValue]);
}

/** The sheets drawn from the passive tree: the tree itself and the classes. */
function TreeSheets({
  sheet,
  root,
  fetchers,
}: {
  sheet: Extract<SheetKey, 'tree' | 'classes'>;
  /** Where every sheet's data is served from: the tree under `tree/`, the tooltip data under `tooltips/`. */
  root: string;
  fetchers: Fetchers;
}) {
  const base = `${root}/tree`;
  const { source, resources, error } = useTree(base, fetchers);
  const tooltips = useTooltips(`${root}/tooltips`, fetchers);
  const kit = useMemo(
    () => (tooltips.source === null ? null : { data: tooltips.source.data, artUrl: tooltipArtUrl(`${root}/tooltips`) }),
    [tooltips.source, root],
  );
  const keepNode = useUrlKeeper(withSelectedNode);
  const keepPick = useUrlKeeper<ClassPick>(withPick);

  let content;

  if (source === null) {
    content = <LoadNotice what="tree" error={error} />;
  } else if (sheet === 'classes') {
    content = <ClassesScreen source={source} base={base} initialPick={readPick(window.location.search)} onPick={keepPick} />;
  } else {
    content = (
      <TreeScreen
        source={source}
        base={base}
        resources={resources}
        initialNode={readSelectedNode(window.location.search)}
        onSelect={keepNode}
        tooltips={kit}
      />
    );
  }

  return (
    <Page sheet={sheet} patch={source?.patch ?? null}>
      {content}
    </Page>
  );
}

/** The Atlas sheet: the Atlas tree and its art beside the character's under `tree/`, and the tooltip data. */
function AtlasSheet({ root, fetchers }: { root: string; fetchers: Fetchers }) {
  const base = `${root}/tree`;
  const { source, error } = useSource(loadAtlasSource, base, fetchers);
  const resources = useSource(loadAtlasResources, base, fetchers);
  const tooltips = useTooltips(`${root}/tooltips`, fetchers);
  const kit = useMemo(
    () => (tooltips.source === null ? null : { data: tooltips.source.data, artUrl: tooltipArtUrl(`${root}/tooltips`) }),
    [tooltips.source, root],
  );
  const keepPick = useUrlKeeper<AtlasPick>(withAtlasPick);

  return (
    <Page sheet="atlas" patch={source?.patch ?? null}>
      {source === null ? (
        <LoadNotice what="Atlas tree" error={error} />
      ) : (
        <AtlasScreen source={source} base={base} resources={resources.source} initialPick={readAtlasPick(window.location.search)} onPick={keepPick} tooltips={kit} />
      )}
    </Page>
  );
}

/** The gems sheet, which needs none of the tree: the gems under `gems/`, the tooltip data under `tooltips/`. */
function GemsSheet({ root, fetchers }: { root: string; fetchers: Fetchers }) {
  const base = `${root}/gems`;
  const { source, error } = useGems(base, fetchers);
  const tooltips = useTooltips(`${root}/tooltips`, fetchers);
  const kit = useMemo(
    () =>
      tooltips.source === null
        ? null
        : { data: tooltips.source.data, artUrl: (input: GemArtInput) => gemTooltipArtUrl(base, `${root}/tooltips`, input) },
    [tooltips.source, base, root],
  );
  const keepPick = useUrlKeeper<GemPick>(withGemPick);

  return (
    <Page sheet="gems" patch={source?.patch ?? null}>
      {source === null ? (
        <LoadNotice what="gems" error={error} />
      ) : (
        <GemsScreen source={source} base={base} initialPick={readGemPick(window.location.search)} onPick={keepPick} tooltips={kit} />
      )}
    </Page>
  );
}

/**
 * The tooltips sheet: the tree's nodes (no atlases, it draws no tree), the tooltip data, and the gems, the augments and
 * the items once asked for.
 */
function TooltipsSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const initialPick = useMemo(() => readTooltipPick(window.location.search), []);
  const [wantGems, setWantGems] = useState(initialPick?.kind === 'gem');
  const tree = useTree(`${base}/tree`, fetchers, { atlases: false });
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const gems = useGems(`${base}/gems`, fetchers, wantGems);
  const [wantRunes, setWantRunes] = useState(initialPick?.kind === 'augment');
  const runes = useRunes(`${base}/runes`, fetchers, wantRunes);
  const onWantRunes = useCallback(() => setWantRunes(true), []);
  const [wantItems, setWantItems] = useState(initialPick?.kind === 'item');
  const items = useItems(base, fetchers, wantItems);
  const onWantItems = useCallback(() => setWantItems(true), []);
  const keepPick = useUrlKeeper<TooltipPick>(withTooltipPick);
  const onWantGems = useCallback(() => setWantGems(true), []);

  return (
    <Page sheet="tooltips" patch={tooltips.source?.patch ?? null}>
      {tree.source === null || tooltips.source === null ? (
        <LoadNotice what="tooltips" error={tree.error ?? tooltips.error} />
      ) : (
        <TooltipsScreen
          tree={tree.source.data}
          tooltips={tooltips.source}
          base={base}
          gems={gems}
          onWantGems={onWantGems}
          runes={runes}
          onWantRunes={onWantRunes}
          items={items}
          onWantItems={onWantItems}
          initialPick={initialPick}
          onPick={keepPick}
        />
      )}
    </Page>
  );
}

/** The items sheet: the items and the mods, and the tooltip data their tooltips are drawn with. */
function ItemsSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const items = useItems(base, fetchers);
  const [wantGems, setWantGems] = useState(false);
  const gems = useGems(`${base}/gems`, fetchers, wantGems);
  const onWantGems = useCallback(() => setWantGems(true), []);
  const [wantRunes, setWantRunes] = useState(false);
  const runes = useRunes(`${base}/runes`, fetchers, wantRunes);
  const onWantRunes = useCallback(() => setWantRunes(true), []);
  const [wantPassives, setWantPassives] = useState(false);
  const passives = usePassives(`${base}/tree`, fetchers, wantPassives);
  const onWantPassives = useCallback(() => setWantPassives(true), []);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<ItemsPick>(withItemsPick);
  const initialPick = useMemo(() => readItemsPick(window.location.search), []);

  return (
    <Page sheet="items" patch={items.source?.patch ?? null}>
      {items.source === null ? (
        <LoadNotice what="items" error={items.error} />
      ) : (
        <ItemsScreen
          source={items.source}
          tooltips={tooltips.source}
          base={base}
          initialPick={initialPick}
          onPick={keepPick}
          gems={gems}
          onWantGems={onWantGems}
          runes={runes}
          onWantRunes={onWantRunes}
          passives={passives}
          onWantPassives={onWantPassives}
        />
      )}
    </Page>
  );
}

/** The skills sheet: the window, the gems, and the tooltip data their tooltips are drawn with. */
function SkillpanelSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const skillpanel = useSkillpanel(base, fetchers);
  const gems = useGems(`${base}/gems`, fetchers);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<SkillPick>(withSkillPick);
  const initialPick = useMemo(() => readSkillPick(window.location.search), []);

  return (
    <Page sheet="skills" patch={skillpanel.source?.patch ?? null}>
      {skillpanel.source === null || gems.source === null ? (
        <LoadNotice what="skills window" error={skillpanel.error ?? gems.error} />
      ) : (
        <SkillpanelScreen source={skillpanel.source} gems={gems.source} tooltips={tooltips.source} base={base} initialPick={initialPick} onPick={keepPick} />
      )}
    </Page>
  );
}

/** The paper doll sheet: the panel, the items and the mods, the augments, and the tooltip data their tooltips are drawn with. */
function PaperdollSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const paperdoll = usePaperdoll(base, fetchers);
  // The gems, which name a skill a unique's definition gives: loaded once an item of the example has one.
  const [wantGems, setWantGems] = useState(false);
  const gems = useGems(`${base}/gems`, fetchers, wantGems);
  const onWantGems = useCallback(() => setWantGems(true), []);
  const items = useItems(base, fetchers);
  const runes = useRunes(`${base}/runes`, fetchers);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<PaperdollPick>(withPaperdollPick);
  const initialPick = useMemo(() => readPaperdollPick(window.location.search), []);
  const error = paperdoll.error ?? items.error ?? runes.error;

  return (
    <Page sheet="paperdoll" patch={paperdoll.source?.patch ?? null}>
      {paperdoll.source === null || items.source === null || runes.source === null ? (
        <LoadNotice what="paper doll" error={error} />
      ) : (
        <PaperdollScreen
          source={paperdoll.source}
          items={items.source}
          runes={runes.source}
          tooltips={tooltips.source}
          gems={gems.source}
          onWantGems={onWantGems}
          base={base}
          initialPick={initialPick}
          onPick={keepPick}
        />
      )}
    </Page>
  );
}

/** The augments sheet: the augments, the bases the Core tab asks of, and the tooltip data their tooltips are drawn with. */
function AugmentsSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const runes = useRunes(`${base}/runes`, fetchers);
  const items = useItems(base, fetchers);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<AugmentsPick>(withAugmentsPick);
  const initialPick = useMemo(() => readAugmentsPick(window.location.search), []);

  return (
    <Page sheet="augments" patch={runes.source?.patch ?? null}>
      {runes.source === null ? (
        <LoadNotice what="augments" error={runes.error} />
      ) : (
        <AugmentsScreen source={runes.source} items={items.source} tooltips={tooltips.source} base={base} initialPick={initialPick} onPick={keepPick} />
      )}
    </Page>
  );
}

/** The mods sheet: the mods with their stat descriptions and ladders, the bases they roll on, and the tooltip data their lines are drawn with. */
function ModsSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const items = useItems(base, fetchers);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<ModsPick>(withModsPick);
  const initialPick = useMemo(() => readModsPick(window.location.search), []);

  return (
    <Page sheet="mods" patch={items.source?.patch ?? null}>
      {items.source === null ? <LoadNotice what="mods" error={items.error} /> : <ModsScreen source={items.source} tooltips={tooltips.source} base={base} initialPick={initialPick} onPick={keepPick} />}
    </Page>
  );
}

/** The search sheet: every sheet's data, each searched as it loads (the tree without its atlases: it draws no tree). */
function SearchSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const tree = useTree(`${base}/tree`, fetchers, { atlases: false });
  const gems = useGems(`${base}/gems`, fetchers);
  const items = useItems(base, fetchers);
  const runes = useRunes(`${base}/runes`, fetchers);
  const tooltips = useTooltips(`${base}/tooltips`, fetchers);
  const keepPick = useUrlKeeper<SearchPick>(withSearchPick);
  const initialPick = useMemo(() => readSearchPick(window.location.search), []);
  // On its own: it writes the lines of every mod, which the tree, the gems and the augments loading must not repeat.
  const mods = useMemo(
    () => (items.source === null ? null : modEntries(items.source.mods, items.source.descriptions, tooltips.source?.data ?? null)),
    [items.source, tooltips.source],
  );
  const sources = useMemo(
    (): SearchSources => ({
      tree: tree.source?.data ?? null,
      gems: gems.source?.gems ?? null,
      items: items.source?.items ?? null,
      mods,
      runes: runes.source?.runes ?? null,
      keywords: tooltips.source?.data.keywords ?? null,
    }),
    [tree.source, gems.source, items.source, mods, runes.source, tooltips.source],
  );
  const loading: HitKind[] = [
    ...(tree.source === null ? (['node'] as const) : []),
    ...(gems.source === null ? (['gem'] as const) : []),
    ...(items.source === null ? (['item', 'mod'] as const) : []),
    ...(runes.source === null ? (['augment'] as const) : []),
    ...(tooltips.source === null ? (['keyword'] as const) : []),
  ];
  const error = tree.error ?? gems.error ?? items.error ?? runes.error ?? tooltips.error;
  const patch = tree.source?.patch ?? items.source?.patch ?? null;

  return (
    <Page sheet="search" patch={patch}>
      {error !== null ? (
        <LoadNotice what="search" error={error} />
      ) : (
        <SearchScreen sources={sources} loading={loading} initialPick={initialPick} onPick={keepPick} />
      )}
    </Page>
  );
}

/** The overview, which shows no data of its own: only the patch, for the menu. */
function OverviewSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  return (
    <Page sheet="overview" patch={usePatch(`${base}/tree`, fetchers)}>
      <OverviewScreen />
    </Page>
  );
}

/** The explorer: each sheet loads only the data it shows, from its own folder under `base`. */
export function App({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  if (isLegal(window.location.search)) {
    return (
      <Page sheet={null} patch={null}>
        <LegalScreen />
      </Page>
    );
  }

  const sheet = readSheet(window.location.search);

  if (sheet === 'overview') {
    return <OverviewSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'atlas') {
    return <AtlasSheet root={base} fetchers={fetchers} />;
  }

  if (sheet === 'gems') {
    return <GemsSheet root={base} fetchers={fetchers} />;
  }

  if (sheet === 'tooltips') {
    return <TooltipsSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'items') {
    return <ItemsSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'paperdoll') {
    return <PaperdollSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'skills') {
    return <SkillpanelSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'augments') {
    return <AugmentsSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'mods') {
    return <ModsSheet base={base} fetchers={fetchers} />;
  }

  if (sheet === 'search') {
    return <SearchSheet base={base} fetchers={fetchers} />;
  }

  return <TreeSheets sheet={sheet} root={base} fetchers={fetchers} />;
}
