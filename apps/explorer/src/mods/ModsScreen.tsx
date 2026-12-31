import { modLines as itemModLines } from '@poe2-toolkit/tooltip-core';
import { useMemo, useState } from 'react';
import type { ItemSource } from '../data/itemBundle';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { useDebounced } from '../ui/useDebounced';
import { fittingBases, modLines, modOnBase, rollOf } from './modBuild';
import { ModCard } from './ModCard';
import { ModList } from './ModList';
import { ModPanel } from './ModPanel';
import { findMods, generationTypes, modDomains, modEntries, modTags } from './modQuery';
import { ModSidebar } from './ModSidebar';
import { NO_MOD } from './urlState';
import type { ModsPick } from './urlState';

export interface ModsScreenProps {
  /** The items and the mods: the mods, the stat descriptions that write them, their ladders, and the bases they roll on. */
  source: ItemSource;
  /** tooltip-extractor's data, what the mods' lines are drawn with in the game's text; null until it loads. */
  tooltips: TooltipSource | null;
  /** Where the data is served from: the tooltip art under `tooltips/`. */
  base: string;
  initialPick: ModsPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: ModsPick) => void;
}

const SEARCH_DEBOUNCE_MS = 200;

/** Every mod mod-extractor reads, with its lines over its range and at a roll, and on a base its weight and tier. */
export function ModsScreen({ source, tooltips, base: root, initialPick, onPick }: ModsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [query, setQuery] = useState('');
  const [domains, setDomains] = useState<ReadonlySet<string>>(new Set());
  const [types, setTypes] = useState<ReadonlySet<string>>(new Set());
  const [tags, setTags] = useState<ReadonlySet<string>>(new Set());
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);

  const kit = useMemo(() => (tooltips === null ? null : { data: tooltips.data, artUrl: tooltipArtUrl(`${root}/tooltips`) }), [tooltips, root]);
  const entries = useMemo(() => modEntries(source.mods, source.descriptions, tooltips?.data ?? null), [source, tooltips]);
  const domainValues = useMemo(() => modDomains(entries), [entries]);
  const typeValues = useMemo(() => generationTypes(entries), [entries]);
  const tagValues = useMemo(() => modTags(entries), [entries]);
  const listed = useMemo(() => findMods(entries, { query: settledQuery, domains, types, tags }), [entries, settledQuery, domains, types, tags]);
  // Own keys only: "?mod=constructor" must not find the object's prototype.
  const mod = pick.mod !== null && Object.hasOwn(source.mods, pick.mod) ? source.mods[pick.mod]! : null;
  const values = useMemo(() => (mod === null ? [] : rollOf(mod, pick.roll)), [mod, pick.roll]);
  const lines = useMemo(() => (mod === null ? null : modLines(source.descriptions, mod, values)), [source, mod, values]);
  const itemLines = useMemo(
    () => (mod === null || kit === null ? null : itemModLines({ id: pick.mod!, values, mods: source.mods, descriptions: source.descriptions }, kit.data)),
    [source, mod, values, kit, pick.mod],
  );
  const bases = useMemo(() => (mod === null ? [] : fittingBases(source, mod)), [source, mod]);
  // The base picked where the mod rolls on it, else the first it rolls on.
  const base = pick.base !== null && bases.some(({ value }) => value === pick.base) ? pick.base : (bases[0]?.value ?? null);
  const onBase = useMemo(
    () => (mod === null || base === null ? null : modOnBase(base, source.items[base]!, source.ladders, pick.mod!, mod)),
    [source, mod, base, pick.mod],
  );

  const select = (next: ModsPick) => {
    setPick(next);
    onPick(next);
  };
  // Another mod opens at the top of its rolls, on the first base it rolls on.
  const choose = (id: string | null) => select(id === null ? NO_MOD : { mod: id, base: null, roll: [] });

  let stage;

  if (mod === null) {
    stage =
      pick.mod === null ? (
        <ModList mods={listed} kit={kit} onPick={choose} />
      ) : (
        <div className="item-stage">
          <p className="caption">The data has no mod {pick.mod}.</p>
        </div>
      );
  } else {
    stage = (
      <div className="item-stage">
        <ModCard id={pick.mod!} mod={mod} pick={pick} values={values} lines={lines!} itemLines={itemLines} bases={bases} onBase={onBase} onChange={select} kit={kit} />
      </div>
    );
  }

  return (
    <SheetScreen
      bar={<SheetBar sheet="mods" stats={`${entries.length} mods`}>{null}</SheetBar>}
      left={{
        label: 'mod list',
        content: (hide) => (
          <ModSidebar
            query={query}
            onQuery={setQuery}
            domains={domainValues}
            pickedDomains={domains}
            onDomains={setDomains}
            types={typeValues}
            pickedTypes={types}
            onTypes={setTypes}
            tags={tagValues}
            pickedTags={tags}
            onTags={setTags}
            mods={listed}
            picked={pick.mod}
            onPick={choose}
            onHide={hide}
          />
        ),
      }}
      canvas={stage}
      right={{
        label: 'detail panel',
        content: (hide) => <ModPanel patch={source.patch} id={pick.mod} mod={mod} values={values} lines={lines} itemLines={itemLines} onBase={onBase} onHide={hide} />,
      }}
    />
  );
}
