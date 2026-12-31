import type { GemLink } from '@poe2-toolkit/tooltip-core';
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import type { GemPopup, TooltipPin } from '@poe2-toolkit/tooltip-react';
import type { NodeKind, TreeData } from '@poe2-toolkit/tree-core';
import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { gemPopupOf, gemTooltipArtUrl } from '../data/gemTooltip';
import { itemTooltipArtUrl, skillIcons } from '../data/itemBundle';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import type { GemsState } from '../data/useGems';
import type { ItemsState } from '../data/useItems';
import type { RunesState } from '../data/useRunes';
import { levelsOf, shownLevel } from '../gems/gemQuery';
import { BarCell, SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { Field } from '../ui/Field';
import { ProblemsChip } from '../ui/ProblemsChip';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Select } from '../ui/Select';
import { ToggleChip } from '../ui/ToggleChip';
import { useDebounced } from '../ui/useDebounced';
import { corruptionsOf, fittedGem, globalLevelsOf, mostQuality } from './gemPick';
import type { GemPick } from './gemPick';
import { PanArea } from './PanArea';
import { TooltipPanel } from './TooltipPanel';
import { augmentChips, augmentRows, gemChips, gemRows, itemChips, itemRows, keywordRows, nodeRows, ofKinds, rowKinds } from './tooltipQuery';
import type { TooltipRow } from './tooltipQuery';
import { TOOLTIP_LISTS, TooltipSidebar } from './TooltipSidebar';
import type { TooltipList } from './TooltipSidebar';
import { tooltipStages } from './tooltipStages';
import type { TooltipStages } from './tooltipStages';
import { pickId } from './urlState';
import type { Corruption, GemOptions, TooltipPick } from './urlState';

export interface TooltipsScreenProps {
  tree: TreeData;
  tooltips: TooltipSource;
  /** Where the data is served from: the tooltip bundle under `tooltips/`, the gems under `gems/`, each with its `icons/`. */
  base: string;
  /** The gems, loaded once the gem list is asked for. */
  gems: GemsState;
  /** Asks for the gems: the gem list opened. */
  onWantGems: () => void;
  /** The augments, loaded once the augment list is asked for. */
  runes: RunesState;
  /** Asks for the augments: the augment list opened. */
  onWantRunes: () => void;
  /** The items and the mods they name, loaded once the item list is asked for. */
  items: ItemsState;
  /** Asks for the items: the item list opened. */
  onWantItems: () => void;
  initialPick: TooltipPick | null;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: TooltipPick) => void;
}

const SEARCH_DEBOUNCE_MS = 200;

/** The sizes of the tooltip: tooltip-react's `--poe2-tooltip-scale`. */
const SCALES = ['1', '1.5', '2'].map((value) => ({ value, label: `${Number(value) * 100}%` }));

function rowKey(pick: TooltipPick | null): string | null {
  if (pick === null) {
    return null;
  }

  return `${pick.kind}-${pickId(pick)}`;
}

/** Every tooltip the toolkit draws, one at a time: the list, the tooltip as an app shows it, and its packages' stages. */
const INITIAL_LIST: Record<TooltipPick['kind'], TooltipList> = { node: 'tree', keyword: 'keywords', gem: 'gems', augment: 'augments', item: 'items' };

/** Each list's picked chips: the tree's node kinds, the gems' kinds, the augments' types, the items' rarities; the keywords have none. */
const NO_CHIPS: Record<TooltipList, ReadonlySet<string>> = {
  tree: new Set(),
  keywords: new Set(),
  gems: new Set(),
  augments: new Set(),
  items: new Set(),
};

/** The level select's value for the whole range. */
const RANGE = 'range';

/** The quality select's value for no quality given: the bonus from 0 to 20. */
const ANY_QUALITY = 'any';

/** The corruption select's value for a gem that is not corrupted. */
const UNCORRUPTED = 'none';

/** The select's value for no levels from the character's modifiers. */
const NO_LEVELS = 'none';

const CORRUPTION_LABELS: Readonly<Record<Corruption, string>> = { 0: 'Corrupted', 1: '+1 level', [-1]: '-1 level' };

/** The slot select's value for no slot: every line of a socketed augment. */
const ANY_SLOT = '';

/** The quality the item's quality chip sets, the most an item's quality is raised to by currency. */
const QUALITY = 20;

export function TooltipsScreen({ tree, tooltips, base, gems, onWantGems, runes, onWantRunes, items, onWantItems, initialPick, onPick }: TooltipsScreenProps) {
  const [asked, setPick] = useState(initialPick);
  // A link may ask for what the gem cannot have, which only the gems tell.
  const pick = useMemo(() => (asked?.kind === 'gem' && gems.source !== null ? fittedGem(gems.source, asked) : asked), [asked, gems.source]);
  // Alt holds the tooltip, and turns an item's or a gem's to the game's advanced view while held, as the game does.
  const [scale, setScale] = useState('1');
  const pin = useTooltipPin();
  const shown = useMemo(() => ((pick?.kind === 'item' || pick?.kind === 'gem') && pin.frozen ? { ...pick, advanced: true as const } : pick), [pick, pin.frozen]);
  const [list, setListState] = useState<TooltipList>(initialPick === null ? 'tree' : INITIAL_LIST[initialPick.kind]);
  const [query, setQuery] = useState('');
  const [chipsPicked, setChipsPicked] = useState(NO_CHIPS);
  const kinds = chipsPicked.tree as ReadonlySet<NodeKind>;
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const setList = (next: TooltipList) => {
    if (next === 'gems') {
      onWantGems();
    }

    if (next === 'augments') {
      onWantRunes();
    }

    if (next === 'items') {
      onWantItems();
    }

    setListState(next);
  };
  // Every kind the tree has, whatever the search: a chip never disappears under the pointer.
  const kindOptions = useMemo(() => rowKinds(nodeRows(tree, '')), [tree]);
  const rows = useMemo(() => {
    if (list === 'gems') {
      return gems.source === null ? [] : gemRows(gems.source.gems, settledQuery, chipsPicked.gems);
    }

    if (list === 'augments') {
      return runes.source === null ? [] : augmentRows(runes.source.runes, settledQuery, chipsPicked.augments);
    }

    if (list === 'items') {
      return items.source === null ? [] : itemRows(items.source, settledQuery, chipsPicked.items);
    }

    return list === 'tree' ? ofKinds(nodeRows(tree, settledQuery), kinds) : keywordRows(tooltips.data, settledQuery);
  }, [list, tree, tooltips, gems.source, runes.source, items.source, settledQuery, kinds, chipsPicked]);
  const chipOptions = useMemo(
    (): Record<TooltipList, string[]> => ({
      tree: kindOptions,
      keywords: [],
      gems: gems.source === null ? [] : gemChips(gems.source.gems),
      augments: runes.source === null ? [] : augmentChips(runes.source.runes),
      items: items.source === null ? [] : itemChips(items.source.items),
    }),
    [kindOptions, gems.source, runes.source, items.source],
  );

  const toggled = <T,>(set: ReadonlySet<T>, value: T): Set<T> => {
    const next = new Set(set);

    if (!next.delete(value)) {
      next.add(value);
    }

    return next;
  };
  const toggleChip = (chip: string) => setChipsPicked({ ...chipsPicked, [list]: toggled(chipsPicked[list], chip) });
  // Tooltip data from before gem tooltips lacks the game texts a gem's tooltip reads: the error shows, the sheet stays.
  const built = useMemo((): { stages: TooltipStages | null; error: string | null } => {
    try {
      return { stages: shown === null ? null : tooltipStages(shown, tree, tooltips.data, gems.source, runes.source, items.source), error: null };
    } catch (error) {
      return { stages: null, error: String(error) };
    }
  }, [shown, tree, tooltips, gems.source, runes.source, items.source]);
  const { stages } = built;
  // An item's skill opens its gem's tooltip, from gem-extractor's data: the gems load once such an item is shown.
  const item = stages !== null && pick?.kind === 'item' ? items.source!.items[pick.id]! : null;
  const grantsSkill = item !== null && item.grantedSkills.length > 0;

  useEffect(() => {
    if (grantsSkill) {
      onWantGems();
    }
  }, [grantsSkill, onWantGems]);
  const gemTooltip = useMemo(() => gemPopupOf(gems.source, tooltips.data, `${base}/gems`, `${base}/tooltips`), [gems.source, tooltips, base]);
  // A gem's own hover image is gem-extractor's, an item's granted skills' icons item-extractor's (its base's) and
  // mod-extractor's (its mods'); the rest of the art is tooltip-extractor's.
  const artUrl = useMemo(() => {
    if (stages?.input.kind === 'gem') {
      return gemTooltipArtUrl(`${base}/gems`, `${base}/tooltips`, stages.input);
    }

    if (stages?.input.kind === 'item') {
      return itemTooltipArtUrl(`${base}/tooltips`, [
        { base: `${base}/items`, icons: item!.grantedSkills.map((skill) => skill.icon) },
        { base: `${base}/mods`, icons: skillIcons(stages.input).mods },
      ]);
    }

    return tooltipArtUrl(`${base}/tooltips`);
  }, [stages, base, item]);
  // What a gem's or an augment's tooltip waits for, while its list's data loads.
  let waiting: string | null = null;

  if (pick?.kind === 'gem' && gems.source === null) {
    waiting = gems.error ?? 'Loading the gems...';
  } else if (pick?.kind === 'augment' && runes.source === null) {
    waiting = runes.error ?? 'Loading the augments...';
  } else if (pick?.kind === 'item' && items.source === null) {
    waiting = items.error ?? 'Loading the items...';
  }

  const choose = (next: TooltipPick) => {
    setPick(next);
    onPick(next);
  };

  const select = (row: TooltipRow) => {
    if (row.kind === 'keyword') {
      choose({ kind: 'keyword', id: row.id });
    } else if (row.kind === 'item') {
      // Another item keeps the view and the quality picked.
      const was = pick?.kind === 'item' ? pick : null;

      choose({ kind: 'item', id: row.id, advanced: was?.advanced ?? false, quality: was?.quality ?? 0, ...(was?.showProblems && { showProblems: true }) });
    } else if (row.kind === 'augment') {
      // Another augment keeps the options picked, and the slot where it has lines for it.
      const was = pick?.kind === 'augment' ? pick : null;
      const slot = was?.slot != null && Object.hasOwn(runes.source!.runes[row.id]!.slotClasses, was.slot) ? was.slot : null;

      choose({ kind: 'augment', id: row.id, socketed: was?.socketed ?? false, bonded: was?.bonded ?? false, slot });
    } else if (row.kind === 'gem') {
      // The level asked for, as near as the new gem has it (as the gems sheet keeps it); a gem row exists only with the gems.
      const wanted = pick?.kind === 'gem' ? pick.level : null;
      const source = gems.source!;
      const level = wanted === null ? undefined : shownLevel(levelsOf(source.scaling[row.id], source.requirements[row.id]), wanted);

      // The quality and the corruption are the gem's own: another gem starts without.
      choose({ kind: 'gem', key: row.id, level: level ?? null });
    } else {
      choose({ kind: 'node', skill: Number(row.id) });
    }
  };
  const augment = pick?.kind === 'augment' && runes.source !== null && Object.hasOwn(runes.source.runes, pick.id) ? runes.source.runes[pick.id] : undefined;
  // The slots the augment's lines name, as the player reads them: what tooltip-core's socketed.slots takes.
  const slots = augment ? Object.keys(augment.slotClasses) : [];
  const levels =
    pick?.kind === 'gem' && gems.source !== null ? levelsOf(gems.source.scaling[pick.key], gems.source.requirements[pick.key]) : [];

  // What changes the shown tooltip, in the stage above it: an augment's options, a gem's level. A pick with none has none.
  let options: ReactNode = null;

  if (pick?.kind === 'augment') {
    options = (
      <>
        <Field label="Augment">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              <ToggleChip pressed={pick.socketed} onClick={() => choose({ ...pick, socketed: !pick.socketed, slot: null })}>
                socketed
              </ToggleChip>
              <ToggleChip pressed={pick.bonded} onClick={() => choose({ ...pick, bonded: !pick.bonded })}>
                bonded
              </ToggleChip>
            </div>
          )}
        </Field>
        {pick.socketed && slots.length > 0 && (
          <Field label="In a slot">
            {(id) => (
              <Select
                value={pick.slot ?? ANY_SLOT}
                options={[{ value: ANY_SLOT, label: 'Every line' }, ...slots.map((value) => ({ value, label: value }))]}
                onChange={(value) => choose({ ...pick, slot: value === ANY_SLOT ? null : value })}
                labelledBy={id}
              />
            )}
          </Field>
        )}
      </>
    );
  } else if (pick?.kind === 'item') {
    options = (
      <Field label="Item">
        {(id) => (
          <div className="kinds" role="group" aria-labelledby={id}>
            <ToggleChip pressed={pick.advanced} onClick={() => choose({ ...pick, advanced: !pick.advanced })}>
              advanced (Alt)
            </ToggleChip>
            <ToggleChip pressed={pick.quality > 0} onClick={() => choose({ ...pick, quality: pick.quality > 0 ? 0 : QUALITY })}>
              {QUALITY}% quality
            </ToggleChip>
            <ProblemsChip
              problems={stages?.tooltip.problems}
              pressed={pick.showProblems === true}
              onClick={() => choose({ kind: 'item', id: pick.id, advanced: pick.advanced, quality: pick.quality, ...(!pick.showProblems && { showProblems: true }) })}
            />
          </div>
        )}
      </Field>
    );
  } else if (pick?.kind === 'gem' && levels.length > 0) {
    options = (
      <GemControls
        pick={pick}
        levels={levels}
        quality={mostQuality(gems.source!, pick)}
        corruptions={corruptionsOf(gems.source!, pick)}
        globalLevels={globalLevelsOf(gems.source!, pick)}
        onChange={(next) => choose(fittedGem(gems.source!, next))}
      />
    );
  }

  return (
    <SheetScreen
      bar={
        <SheetBar
          sheet="tooltips"
          stats={`${Object.keys(tree.nodes).length} nodes · ${Object.keys(tooltips.data.keywords).length} keywords`}
        >
          <BarCell>
            <Field label="Tooltips of">
              {(id) => <SegmentedControl value={list} segments={TOOLTIP_LISTS} onChange={setList} labelledBy={id} />}
            </Field>
          </BarCell>
          <BarCell>
            <Field label="Size">{(id) => <SegmentedControl value={scale} segments={SCALES} onChange={setScale} labelledBy={id} />}</Field>
          </BarCell>
        </SheetBar>
      }
      left={{
        label: 'tooltip list',
        content: (hide) => (
          <TooltipSidebar
            list={list}
            query={query}
            onQuery={setQuery}
            chips={chipOptions[list]}
            picked={chipsPicked[list]}
            onToggleChip={toggleChip}
            rows={rows}
            selected={rowKey(pick)}
            onPick={select}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <TooltipStage
          pin={pin}
          scale={scale}
          gemTooltip={gemTooltip}
          pickKey={rowKey(pick)}
          options={options}
          stages={stages}
          data={tooltips}
          artUrl={artUrl}
          waiting={built.error === null ? waiting : `The tooltip did not build: ${built.error}`}
        />
      }
      right={{
        label: 'detail panel',
        content: (hide) => (
          <TooltipPanel pick={waiting === null ? pick : null} stages={stages} error={built.error} artUrl={artUrl} patch={tooltips.patch} onHide={hide} />
        ),
      }}
    />
  );
}

/** A gem's level, and for one that takes quality (a support does not) its quality, its corruption, the levels a character's modifiers add and the advanced view. */
function GemControls({
  pick,
  levels,
  quality,
  corruptions,
  globalLevels,
  onChange,
}: {
  pick: GemPick;
  levels: readonly number[];
  /** The most quality the gem has as picked, corrupted or not (gem-core's `gemLimits`). */
  quality: number;
  /** The corruptions it can have at the level picked. */
  corruptions: readonly Corruption[];
  /** The levels a character's modifiers can add to it as picked. */
  globalLevels: readonly number[];
  onChange: (pick: GemPick) => void;
}) {
  /** The pick with these options, an option set to undefined left out. */
  const picked = (level: number | null, options: { [K in keyof GemOptions]: GemOptions[K] | undefined }): GemPick => {
    const next = { quality: pick.quality, corruption: pick.corruption, twiceCorrupted: pick.twiceCorrupted, globalLevels: pick.globalLevels, advanced: pick.advanced, ...options };

    return {
      kind: 'gem',
      key: pick.key,
      level,
      ...(next.quality !== undefined && { quality: next.quality }),
      ...(next.corruption !== undefined && { corruption: next.corruption, ...(next.twiceCorrupted && { twiceCorrupted: next.twiceCorrupted }) }),
      ...(next.globalLevels !== undefined && { globalLevels: next.globalLevels }),
      ...(next.advanced && { advanced: next.advanced }),
    };
  };

  return (
    <>
      <Field label="Gem level">
        {(id) => (
          <Select
            value={pick.level === null ? RANGE : String(pick.level)}
            options={[{ value: RANGE, label: 'Range' }, ...levels.map((value) => ({ value: String(value), label: String(value) }))]}
            onChange={(value) => onChange(picked(value === RANGE ? null : Number(value), {}))}
            labelledBy={id}
          />
        )}
      </Field>
      {quality > 0 && (
        <>
          <Field label="Quality">
            {(id) => (
              <Select
                value={pick.quality === undefined ? ANY_QUALITY : String(pick.quality)}
                options={[{ value: ANY_QUALITY, label: '0 to 20' }, ...Array.from({ length: quality + 1 }, (_, value) => ({ value: String(value), label: `${value}%` }))]}
                onChange={(value) => onChange(picked(pick.level, { quality: value === ANY_QUALITY ? undefined : Number(value) }))}
                labelledBy={id}
              />
            )}
          </Field>
          <Field label="Corruption">
            {(id) => (
              <Select
                value={pick.corruption === undefined ? UNCORRUPTED : String(pick.corruption)}
                options={[
                  { value: UNCORRUPTED, label: 'None' },
                  ...corruptions.map((change) => ({ value: String(change), label: CORRUPTION_LABELS[change] })),
                ]}
                onChange={(value) => onChange(picked(pick.level, { corruption: value === UNCORRUPTED ? undefined : (Number(value) as Corruption) }))}
                labelledBy={id}
              />
            )}
          </Field>
          {pick.corruption !== undefined && (
            <Field label="Marks">
              {(id) => (
                <div className="kinds" role="group" aria-labelledby={id}>
                  <ToggleChip pressed={pick.twiceCorrupted === true} onClick={() => onChange(picked(pick.level, { twiceCorrupted: pick.twiceCorrupted ? undefined : true }))}>
                    twice corrupted
                  </ToggleChip>
                </div>
              )}
            </Field>
          )}
          {globalLevels.length > 0 && (
            <Field label="Global modifiers">
              {(id) => (
                <Select
                  value={pick.globalLevels === undefined ? NO_LEVELS : String(pick.globalLevels)}
                  options={[{ value: NO_LEVELS, label: 'None' }, ...globalLevels.map((value) => ({ value: String(value), label: `+${value} level${value === 1 ? '' : 's'}` }))]}
                  onChange={(value) => onChange(picked(pick.level, { globalLevels: value === NO_LEVELS ? undefined : Number(value) }))}
                  labelledBy={id}
                />
              )}
            </Field>
          )}
          <Field label="View">
            {(id) => (
              <div className="kinds" role="group" aria-labelledby={id}>
                <ToggleChip pressed={pick.advanced === true} onClick={() => onChange(picked(pick.level, { advanced: pick.advanced ? undefined : true }))}>
                  advanced (Alt)
                </ToggleChip>
              </div>
            )}
          </Field>
        </>
      )}
    </>
  );
}

/**
 * The picked tooltip as an app draws it, with the pin a reader can try, moved around by dragging or the wheel (a large
 * popup can outgrow the stage). The pick's options sit on top, over it.
 */
function TooltipStage({
  pin,
  scale,
  gemTooltip,
  pickKey,
  options,
  stages,
  data,
  artUrl,
  waiting,
}: {
  /** The sheet's pin: Alt holds the tooltip, the pin keeps it open. */
  pin: TooltipPin;
  /** The size of the tooltip, one of {@link SCALES}. */
  scale: string;
  /** The tooltip of a gem an item's skill links. */
  gemTooltip: (gem: GemLink) => GemPopup | null;
  /** The pick's row key: another pick starts centred. */
  pickKey: string | null;
  options: ReactNode;
  stages: TooltipStages | null;
  data: TooltipSource;
  artUrl: (reference: string) => string;
  /** What the gems' or the augments' load says while a tooltip waits for it. */
  waiting: string | null;
}) {
  return (
    <div className="tooltip-stage" style={{ '--poe2-tooltip-scale': scale } as CSSProperties}>
      {options !== null && <div className="stage-options">{options}</div>}
      {stages === null ? (
        <p className="caption">{waiting ?? 'Pick a tooltip in the list.'}</p>
      ) : (
        <PanArea key={pickKey}>
          <TooltipView tooltip={stages.tooltip} data={data.data} artUrl={artUrl} pin={{ pinned: pin.pinned, onToggle: pin.toggle }} gemTooltip={gemTooltip} />
        </PanArea>
      )}
    </div>
  );
}
