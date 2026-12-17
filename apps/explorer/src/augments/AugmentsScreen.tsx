import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';
import { useMemo, useState } from 'react';
import type { ItemSource } from '../data/itemBundle';
import type { RuneSource } from '../data/runeBundle';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { IconButton } from '../ui/IconButton';
import { toggled } from '../ui/toggled';
import { useDebounced } from '../ui/useDebounced';
import { augmentInputs } from './augmentBuild';
import { AugmentGrid } from './AugmentGrid';
import { AugmentPanel } from './AugmentPanel';
import { augmentEntries, augmentKinds, augmentSlotNames, baseKinds, findAugments } from './augmentQuery';
import { AugmentSidebar } from './AugmentSidebar';
import type { AugmentsPick } from './urlState';

export interface AugmentsScreenProps {
  source: RuneSource;
  /** item-extractor's data, the bases the Core tab asks augmentSlots of; null until it loads. */
  items: ItemSource | null;
  /** tooltip-extractor's data, what an augment's tooltip is drawn with; null until it loads. */
  tooltips: TooltipSource | null;
  /** Where the data is served from: the augments under `runes/` with their `icons/`, the tooltip art under `tooltips/`. */
  base: string;
  initialPick: AugmentsPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: AugmentsPick) => void;
}

const SEARCH_DEBOUNCE_MS = 200;

/** Every augment rune-extractor returns: runes, soul cores and idols, each with its icon, its tooltips and where it goes. */
export function AugmentsScreen({ source, items, tooltips, base, initialPick, onPick }: AugmentsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<string>>(new Set());
  const [slots, setSlots] = useState<ReadonlySet<string>>(new Set());
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);

  const entries = useMemo(() => augmentEntries(source.runes), [source]);
  const kindValues = useMemo(() => augmentKinds(entries), [entries]);
  const slotValues = useMemo(() => augmentSlotNames(entries), [entries]);
  const listed = useMemo(() => findAugments(entries, { query: settledQuery, kinds, slots }), [entries, settledQuery, kinds, slots]);
  const bases = useMemo(() => (items === null ? null : baseKinds(items.items)), [items]);
  const iconUrl = useMemo(() => tooltipArtUrl(`${base}/runes`), [base]);
  const artUrl = useMemo(() => tooltipArtUrl(`${base}/tooltips`), [base]);
  // Own keys only: "?augment=constructor" must not find the object's prototype.
  const augment = pick.augment !== null && Object.hasOwn(source.runes, pick.augment) ? source.runes[pick.augment]! : null;
  const built = useMemo((): { tooltips: { alone: Tooltip; socketed: Tooltip } | null; error: string | null } => {
    if (augment === null || tooltips === null) {
      return { tooltips: null, error: null };
    }

    const inputs = augmentInputs(pick.augment!, augment);

    // Tooltip data from before augment tooltips lacks the game texts one reads: the error shows, the sheet stays.
    try {
      return { tooltips: { alone: buildTooltip(inputs.alone, tooltips.data), socketed: buildTooltip(inputs.socketed, tooltips.data) }, error: null };
    } catch (error) {
      return { tooltips: null, error: String(error) };
    }
  }, [augment, pick.augment, tooltips]);

  const choose = (name: string | null) => {
    const next = { augment: name };

    setPick(next);
    onPick(next);
  };

  let stage;

  if (augment === null) {
    stage =
      pick.augment === null ? (
        <AugmentGrid augments={listed} artUrl={iconUrl} onPick={choose} />
      ) : (
        <p className="caption">The data has no augment {pick.augment}.</p>
      );
  } else {
    stage = (
      <>
        <header className="item-head">
          <h2>{pick.augment}</h2>
          <IconButton label="Close the augment, back to all augments" onClick={() => choose(null)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 2 L10 10 M10 2 L2 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </IconButton>
        </header>
        <div className="item-view">
          {/* Its icon as the inventory shows it, and what a socket holding it shows. */}
          {augment.icon !== null && <img className="item-art" src={iconUrl(augment.icon)} alt={pick.augment!} />}
          {augment.socketArtShown !== null && <img className="item-art augment-socket-art" src={iconUrl(augment.socketArtShown)} alt={`${pick.augment!} in a socket`} />}
        </div>
        {built.tooltips === null ? (
          <p className="caption">{built.error === null ? 'Loading the tooltip data...' : `The tooltip did not build: ${built.error}`}</p>
        ) : (
          <div className="item-view">
            <figure className="augment-tooltip">
              <figcaption className="caption">Alone</figcaption>
              <TooltipView tooltip={built.tooltips.alone} data={tooltips!.data} artUrl={artUrl} />
            </figure>
            <figure className="augment-tooltip">
              <figcaption className="caption">Socketed</figcaption>
              <TooltipView tooltip={built.tooltips.socketed} data={tooltips!.data} artUrl={artUrl} />
            </figure>
          </div>
        )}
      </>
    );
  }

  return (
    <SheetScreen
      bar={<SheetBar sheet="augments" stats={`${entries.length} augments`}>{null}</SheetBar>}
      left={{
        label: 'augment list',
        content: (hide) => (
          <AugmentSidebar
            query={query}
            onQuery={setQuery}
            kinds={kindValues}
            pickedKinds={kinds}
            onToggleKind={(kind) => setKinds(toggled(kinds, kind))}
            slots={slotValues}
            pickedSlots={slots}
            onToggleSlot={(slot) => setSlots(toggled(slots, slot))}
            augments={listed}
            picked={pick.augment}
            onPick={choose}
            artUrl={iconUrl}
            onHide={hide}
          />
        ),
      }}
      canvas={<div className="item-stage">{stage}</div>}
      right={{
        label: 'detail panel',
        content: (hide) => (
          <AugmentPanel
            patch={source.patch}
            name={pick.augment}
            augment={augment}
            kinds={bases}
            tooltips={built.tooltips}
            error={built.error}
            iconUrl={iconUrl}
            onHide={hide}
          />
        ),
      }}
    />
  );
}
