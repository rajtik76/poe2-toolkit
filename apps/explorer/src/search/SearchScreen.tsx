import { useMemo, useState } from 'react';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { DetailHead, DetailPanel } from '../inspector/StagePanel';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { Field } from '../ui/Field';
import { SearchInput } from '../ui/SearchInput';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { VirtualList } from '../ui/VirtualList';
import { HIT_KIND_LABELS, HIT_KINDS, hitHref, hitRecord, MIN_QUERY, search } from './searchQuery';
import type { HitKind, SearchHit, SearchSources } from './searchQuery';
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

/** The search sheet: a query across every sheet's data, the hits by kind, a hit's record and where it opens. */
export function SearchScreen({ sources, loading, patch, initialPick, onPick }: SearchScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const hits = useMemo(() => search(sources, pick.query), [sources, pick.query]);
  const counts = useMemo(() => Object.fromEntries(HIT_KINDS.map((kind) => [kind, hits.filter((hit) => hit.kind === kind).length])), [hits]);
  const shown = pick.kinds.length === 0 ? hits : hits.filter((hit) => pick.kinds.includes(hit.kind));
  const picked = pick.hit === null ? null : (hits.find((hit) => hit.kind === pick.hit!.kind && hit.id === pick.hit!.id) ?? null);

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
            <div className="filters">
              <Field label="Name, stat line or key">
                {(id) => <SearchInput value={pick.query} onChange={(query) => select({ ...pick, query, hit: null })} labelledBy={id} />}
              </Field>
              <Field label="Kind">
                {(id) => (
                  <div className="kinds" role="group" aria-labelledby={id}>
                    {HIT_KINDS.map((kind) => (
                      <ToggleChip key={kind} pressed={pick.kinds.includes(kind)} onClick={() => toggle(kind)}>
                        {`${HIT_KIND_LABELS[kind].label} · ${counts[kind]}`}
                      </ToggleChip>
                    ))}
                  </div>
                )}
              </Field>
            </div>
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
              <button
                type="button"
                className="node-row search-row"
                aria-current={picked === hit}
                onClick={() => select({ ...pick, hit: { kind: hit.kind, id: hit.id } })}
              >
                <span className="name">{hit.name}</span>
                <span className="id">{HIT_KIND_LABELS[hit.kind].label}</span>
                {hit.line !== null && <span className="line">{hit.line}</span>}
              </button>
            )}
          />
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => <SearchPanel sources={sources} hit={picked} patch={patch} onHide={hide} />,
      }}
    />
  );
}

function SearchPanel({ sources, hit, patch, onHide }: { sources: SearchSources; hit: SearchHit | null; patch: string; onHide: () => void }) {
  if (hit === null) {
    return (
      <DetailPanel drawing="search" patch={patch}>
        <DetailHead badges={['No selection']} title="Search everything" onHide={onHide}>
          <p>
            Every sheet's data in one search: the passives, the gems, the items, the mods, the augments and the tooltip keywords, by name, stat
            line or key. A hit shows its record as its extractor wrote it, and opens on its own sheet.
          </p>
        </DetailHead>
      </DetailPanel>
    );
  }

  const { label, file } = HIT_KIND_LABELS[hit.kind];
  const href = hitHref(window.location.origin, hit);

  return (
    <DetailPanel drawing="search" patch={patch}>
      <DetailHead badges={[label, hit.id]} title={hit.name} onHide={onHide}>
        {href === null ? <p>No sheet shows a mod alone: the items sheet shows the mods an item takes.</p> : <a href={href}>Open on its sheet</a>}
      </DetailHead>
      <CaptionedJson caption={file} value={hitRecord(sources, hit)} />
    </DetailPanel>
  );
}
