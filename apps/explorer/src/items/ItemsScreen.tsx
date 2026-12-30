import { rollMods } from '@poe2-toolkit/mod-extractor/rolls';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';
import type { JewelInfo } from '@poe2-toolkit/tree-core';
import { useEffect, useMemo, useState } from 'react';
import { gemPopupOf } from '../data/gemTooltip';
import { itemTooltipArtUrl, skillIcons } from '../data/itemBundle';
import type { ItemSource } from '../data/itemBundle';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import type { GemsState } from '../data/useGems';
import type { PassivesState } from '../data/usePassives';
import type { RunesState } from '../data/useRunes';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { IconButton } from '../ui/IconButton';
import { toggled } from '../ui/toggled';
import { useDebounced } from '../ui/useDebounced';
import { artOf, builtBase, craftable, definitionOf, itemAssembly, itemInput, itemStatsOf, knownMods, marksDesecrated, pickLimits, qualityOf, raritiesOf, shownBase, takesNotable, treeJewel, withAugmentsPicked } from './itemBuild';
import { ItemCrafter } from './ItemCrafter';
import { ItemGrid } from './ItemGrid';
import { ItemPanel } from './ItemPanel';
import { findItems, gearCategories, itemEntries } from './itemQuery';
import { ItemSidebar } from './ItemSidebar';
import { RuneLines } from './RuneLines';
import { UniqueStash } from './UniqueStash';
import type { ItemsPick } from './urlState';

export interface ItemsScreenProps {
  source: ItemSource;
  /** tooltip-extractor's data, what an item's tooltip is drawn with; null until it loads. */
  tooltips: TooltipSource | null;
  /** Where the data is served from: the items under `items/` with their `icons/`, the tooltip art under `tooltips/`. */
  base: string;
  initialPick: ItemsPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: ItemsPick) => void;
  /** The gems, whose tooltip an item's skill opens; loaded once an item that grants one is shown. */
  gems: GemsState;
  /** Asks for the gems: an item that grants a skill is shown. */
  onWantGems: () => void;
  /** The augments, which go in an item's sockets; loaded once an item with sockets is shown. */
  runes: RunesState;
  /** Asks for the augments: an item with sockets is shown. */
  onWantRunes: () => void;
  /** The tree's nodes, which name an instilled notable; loaded once an item that can have one is shown. */
  passives: PassivesState;
  /** Asks for the tree's nodes: an item that can be instilled is shown. */
  onWantPassives: () => void;
  /** Where a roll's chance comes from; Math.random unless a test fixes it. */
  random?: () => number;
}

const SEARCH_DEBOUNCE_MS = 200;

/** Every item the extractor returns, gear by its slot, each with its tooltip, and a base made magic or rare. */
export function ItemsScreen({ source, tooltips, base, initialPick, onPick, gems, onWantGems, runes, onWantRunes, passives, onWantPassives, random = Math.random }: ItemsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [query, setQuery] = useState('');
  const [gear, setGear] = useState(true);
  const [categories, setCategories] = useState<ReadonlySet<string>>(new Set());
  const [rarities, setRarities] = useState<ReadonlySet<string>>(new Set());
  const settledQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  // Alt holds the tooltip, and turns it to the game's advanced view while held, as the game does.
  const pin = useTooltipPin();

  const entries = useMemo(() => itemEntries(source.items), [source]);
  const slots = useMemo(() => gearCategories(entries), [entries]);
  const rarityValues = useMemo(() => [...new Set(entries.map(({ item }) => item.rarity))], [entries]);
  const listed = useMemo(
    () => findItems(entries, { query: settledQuery, gear, categories, rarities }),
    [entries, settledQuery, gear, categories, rarities],
  );
  const iconUrl = useMemo(() => tooltipArtUrl(`${base}/items`), [base]);
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;
  const shown = useMemo(() => (pin.frozen ? { ...pick, advanced: true } : pick), [pick, pin.frozen]);
  const augments = runes.source?.runes ?? null;
  const assembly = useMemo(() => itemAssembly(source, pick, augments), [source, pick, augments]);
  const instance = assembly?.item ?? null;
  const stats = useMemo(() => itemStatsOf(source, instance, augments), [source, instance, augments]);
  const art = item === null ? null : artOf(source, item, instance);
  const input = useMemo(() => itemInput(source, shown, runes.source, gems.source, passives.source), [source, shown, runes.source, gems.source, passives.source]);
  // The skills of the base the item is put together on: a unique's row's too (Guiding Palm's Purity of Ice). The data's
  // own list, the same object while the base is.
  const granted = item === null ? null : builtBase(source, item, pick, instance).grantedSkills;
  // The skills its mods grant (The Coming Calamity's Heralds) and its definition names (Grasp of Undeath's Mana Drain).
  const others = useMemo(() => (input === null ? null : skillIcons(input)), [input]);
  const artUrl = useMemo(
    () =>
      itemTooltipArtUrl(`${base}/tooltips`, [
        { base: `${base}/items`, icons: (granted ?? []).map((skill) => skill.icon) },
        { base: `${base}/mods`, icons: others?.mods ?? [] },
        { base: `${base}/gems`, icons: others?.gems ?? [] },
      ]),
    [base, granted, others],
  );
  const grantsSkill = (granted !== null && granted.length > 0) || (others !== null && others.mods.length > 0) || (input?.grantedSkills ?? []).length > 0;
  const hasSockets = instance !== null && instance.sockets.length > 0;
  // Or a pick that names one: without it the item may be none (a helmet instilled by its Raven-Touched Shard).
  const wantsRunes = hasSockets || pick.sockets.some((name) => name !== null);
  // What the item's rune lines are read back against, once the augments load.
  const runeData = useMemo(
    () => (runes.source === null ? null : { items: source.items, augments: runes.source.runes, mods: source.mods, descriptions: [source.descriptions, runes.source.descriptions] }),
    [source, runes.source],
  );
  // The augments, what goes in a socket, from rune-extractor's data: loaded only for an item with sockets.
  useEffect(() => {
    if (wantsRunes) {
      onWantRunes();
    }
  }, [wantsRunes, onWantRunes]);
  // An instilled notable is named from the tree: loaded only for an item that can have one.
  const instillable = takesNotable(source, pick, instance, augments);

  useEffect(() => {
    if (instillable) {
      onWantPassives();
    }
  }, [instillable, onWantPassives]);
  // The skill an item grants opens its gem's tooltip, from gem-extractor's data: loaded only for such an item.
  useEffect(() => {
    if (grantsSkill) {
      onWantGems();
    }
  }, [grantsSkill, onWantGems]);
  const gemTooltip = useMemo(
    () => (tooltips === null ? undefined : gemPopupOf(gems.source, tooltips.data, `${base}/gems`, `${base}/tooltips`)),
    [gems.source, tooltips, base],
  );
  const built = useMemo((): { tooltip: Tooltip | null; jewel: JewelInfo | null; error: string | null } => {
    if (input === null || tooltips === null) {
      return { tooltip: null, jewel: null, error: null };
    }

    // Tooltip data from before item tooltips lacks the game texts an item's reads: the error shows, the sheet stays.
    try {
      return { tooltip: buildTooltip(input, tooltips.data), jewel: treeJewel(source, tooltips.data, instance), error: null };
    } catch (error) {
      return { tooltip: null, jewel: null, error: String(error) };
    }
  }, [source, input, instance, tooltips]);

  const select = (next: ItemsPick) => {
    setPick(next);
    onPick(next);
  };
  // Another item keeps the rarity it can have, the item level, the view and the quality it takes (a unique the explorer
  // defines its base's); the mods are the old base's.
  const choose = (name: string | null) => {
    const next = name === null ? null : source.items[name]!;
    const rarity = next !== null && raritiesOf(next).includes(pick.rarity) ? pick.rarity : 'normal';
    const definition = definitionOf(source, name);
    const takes = next === null ? 0 : qualityOf(definition === null ? next : source.items[definition.base]!);

    select({ ...pick, item: name, baseVariant: null, rarity, quality: Math.min(pick.quality, takes), qualityType: null, enchant: null, twiceCorrupted: false, notable: null, foil: false, mods: [], sockets: [], jewels: [], picks: {}, vaal: {} });
  };

  let stage;

  if (item === null) {
    stage =
      pick.item === null ? (
        <ItemGrid items={listed} artUrl={iconUrl} onPick={choose} />
      ) : (
        <p className="caption">The data has no item {pick.item}.</p>
      );
  } else {
    stage = (
      <>
        <header className="item-head">
          <h2>{pick.item}</h2>
          <IconButton label="Close the item, back to all items" onClick={() => choose(null)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 2 L10 10 M10 2 L2 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </IconButton>
        </header>
        <ItemCrafter
          source={source}
          item={item}
          pick={pick}
          instance={instance}
          runes={augments}
          passives={passives.source}
          onChange={select}
          // Rolled as the game rolls (mod-extractor's rollMods): a fresh item from no mods, else the slots left.
          onRoll={(fresh) =>
            select({ ...pick, mods: rollMods(shownBase(source, item, pick), source.mods, fresh ? [] : knownMods(source, pick.mods), { rarity: pick.rarity, itemLevel: pick.itemLevel, limits: pickLimits(source, item, pick, augments, instance), desecrated: !fresh && marksDesecrated(pick) }, random) })
          }
        />
        <div className="item-view">
          {/* The item's own art, as the inventory shows it, beside its tooltip. */}
          {art !== null && <img className="item-art" src={iconUrl(art)} alt={pick.item!} />}
          {built.tooltip === null ? (
            <p className="caption">{built.error === null ? 'Loading the tooltip data...' : `The tooltip did not build: ${built.error}`}</p>
          ) : (
            <div className="item-tooltip">
              <TooltipView
                tooltip={built.tooltip}
                data={tooltips!.data}
                artUrl={artUrl}
                pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
                gemTooltip={gemTooltip!}
              />
            </div>
          )}
        </div>
        {hasSockets && runeData !== null && <RuneLines data={runeData} item={instance} onFill={(sockets) => select(withAugmentsPicked(source, pick, sockets, runeData.augments))} />}
        {assembly !== null && assembly.problems.length > 0 && (
          <p className="caption item-problems">
            {`The pick makes no item the game can have (item-core's assembleItem): ${assembly.problems
              .map(({ part, index, id, problem }) => [part, index, id, problem].filter((each) => each !== undefined).join(' '))
              .join('; ')}`}
          </p>
        )}
        {!craftable(item) && item.rarity === 'unique' && (
          <p className="caption">
            {instance === null
              ? "A unique's mods are not in the game's data (they are the server's): it shows what the data has."
              : "A unique's base, mods and sockets are not in the game's data: this one is made by item-core's newUnique from the explorer's own definition of it (from Path of Building), as an app supplies one."}
          </p>
        )}
        <UniqueStash item={item} url={iconUrl} />
      </>
    );
  }

  return (
    <SheetScreen
      bar={<SheetBar sheet="items" stats={`${entries.length} items · ${entries.filter((entry) => entry.item.gearCategory !== null).length} gear`}>{null}</SheetBar>}
      left={{
        label: 'item list',
        content: (hide) => (
          <ItemSidebar
            query={query}
            onQuery={setQuery}
            gear={gear}
            onToggleGear={() => setGear(!gear)}
            categories={slots}
            pickedCategories={categories}
            onToggleCategory={(category) => setCategories(toggled(categories, category))}
            rarities={rarityValues}
            pickedRarities={rarities}
            onToggleRarity={(rarity) => setRarities(toggled(rarities, rarity))}
            items={listed}
            picked={pick.item}
            onPick={choose}
            artUrl={iconUrl}
            onHide={hide}
          />
        ),
      }}
      canvas={<div className="item-stage">{stage}</div>}
      right={{
        label: 'detail panel',
        content: (hide) => <ItemPanel source={source} pick={pick} input={input} instance={instance} stats={stats} tooltip={built.tooltip} jewel={built.jewel} error={built.error} iconUrl={iconUrl} onHide={hide} />,
      }}
    />
  );
}
