import { useMemo, useState } from 'react';
import { DetailHead, DetailPanel } from '../inspector/StagePanel';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { Chips } from '../ui/Chips';
import { Filters, SearchField } from '../ui/Filters';
import { Sidebar } from '../ui/Sidebar';
import { VirtualList } from '../ui/VirtualList';
import { HIT_KIND_LABELS, HIT_KINDS, hitHref, MIN_QUERY, search } from './searchQuery';
import type { HitKind, SearchSources } from './searchQuery';
import type { SearchPick } from './urlState';

export interface SearchScreenProps {
  sources: SearchSources;
  /** The kinds whose data has not loaded yet: searched once it has. */
  loading: readonly HitKind[];
  /** The patch of the data searched, for the title block. */
  patch: string;
  initialPick: SearchPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: SearchPick) => void;
}

const ROW_HEIGHT = 52;

/** The search sheet: a query across every sheet's data, the hits by kind, each a link that opens it on its own sheet. */
export function SearchScreen({ sources, loading, patch, initialPick, onPick }: SearchScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const hits = useMemo(() => search(sources, pick.query), [sources, pick.query]);
  const counts = useMemo(() => Object.fromEntries(HIT_KINDS.map((kind) => [kind, hits.filter((hit) => hit.kind === kind).length])), [hits]);
  const shown = pick.kinds.length === 0 ? hits : hits.filter((hit) => pick.kinds.includes(hit.kind));

  const select = (next: SearchPick) => {
    setPick(next);
    onPick(next);
  };
  const toggle = (kind: HitKind) =>
    select({ ...pick, kinds: HIT_KINDS.filter((each) => (each === kind ? !pick.kinds.includes(kind) : pick.kinds.includes(each))) });

  return (
    <SheetScreen
      bar={<SheetBar sheet="search" stats={pick.query.trim().length < MIN_QUERY ? `type ${MIN_QUERY} letters or more` : `${hits.length} hits`}>{null}</SheetBar>}
      left={{
        label: 'search',
        content: (hide) => (
          <Sidebar title="Search" label="search" onHide={hide}>
            <Filters>
              <SearchField label="Name, stat line or key" value={pick.query} onChange={(query) => select({ ...pick, query })} />
              <Chips label="Kind" values={HIT_KINDS} picked={new Set(pick.kinds)} onToggle={toggle} name={(kind) => `${HIT_KIND_LABELS[kind].label} · ${counts[kind]}`} />
            </Filters>
            {loading.length > 0 && <p className="search-loading">Loading: {loading.map((kind) => HIT_KIND_LABELS[kind].label).join(', ')}</p>}
          </Sidebar>
        ),
      }}
      canvas={
        <div className="search-results">
          <VirtualList
            items={shown}
            rowHeight={ROW_HEIGHT}
            renderRow={(hit) => (
              <a className="node-row search-row" href={hitHref(window.location.origin, hit)} title={`Open on the ${HIT_KIND_LABELS[hit.kind].sheet} sheet`}>
                <span className="name">{hit.name}</span>
                <span className="id">{HIT_KIND_LABELS[hit.kind].label}</span>
                {hit.line !== null && <span className="line">{hit.line}</span>}
              </a>
            )}
          />
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => (
          <DetailPanel drawing="search" patch={patch}>
            <DetailHead badges={['Search']} title="Search everything" onHide={hide}>
              <p>
                Every sheet's data in one search: the passives, the gems, the items, the mods, the augments and the tooltip keywords, by name, stat
                line or key. A hit opens on its own sheet with it picked: a passive on the tree, a gem, an item, a mod, an augment, a keyword on
                the tooltips sheet.
              </p>
            </DetailHead>
          </DetailPanel>
        ),
      }}
    />
  );
}
