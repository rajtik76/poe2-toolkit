import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import { statTotals } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemStat } from '@poe2-toolkit/item-core';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import type { JewelInfo } from '@poe2-toolkit/tree-core';
import type { ItemSource } from '../data/itemBundle';
import { ITEM_HOW_IT_WORKS } from '../docs/itemNotes';
import { ITEMS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { StatBreakdown } from '../inspector/StatBreakdown';
import { definitionOf, statSourceName } from './itemBuild';
import type { ItemInput } from './itemBuild';
import { itemCode, uniqueCode } from './itemCode';
import { ITEM_TABS } from './itemTabs';
import type { ItemsPick } from './urlState';

export interface ItemPanelProps {
  source: ItemSource;
  pick: ItemsPick;
  /** What buildTooltip was given for the pick, null without a pick or for a name the data lacks. */
  input: ItemInput | null;
  /** The pick as item-core's item, null for what takes no mods. */
  instance: ItemInstance | null;
  /** What the item gives, stat by stat, null without an instance. */
  stats: ItemStat[] | null;
  /** The pick's tooltip, null until the tooltip data loads or when it did not build. */
  tooltip: Tooltip | null;
  /** A jewel as a socket of the passive tree holds it, null for any other item and until the tooltip data loads. */
  jewel: JewelInfo | null;
  /** Why the tooltip did not build, null when it did or has not yet. */
  error: string | null;
  /** Where item-extractor's icons are served: the item's own and its granted skills'. */
  iconUrl: (reference: string) => string;
  onHide: () => void;
}

/**
 * The input as the panel shows it: the ladders (itemInput always gives them), every rung of every mod, only counted, and
 * each socketed augment by its name (its entry is in runes.json), so the JSON stays readable.
 */
function shownInput(input: ItemInput, instance: ItemInstance | null): object {
  const augments = input.augments && { augments: instance!.sockets.flatMap((name) => (name === null ? [] : [`${name}: runes.json`])) };

  return { ...input, modLadders: `${Object.keys(input.modLadders!).length} rungs: mod-ladders.json`, ...augments };
}

/**
 * Where the base goes and what it holds, from item-extractor's fields: "Helm slot · 1 socket, 3 at most · 2x2 cells ·
 * quality up to 20%, 30% at most". The most is `socketCap` and `qualityCap`, by every route the game has.
 */
function itemFacts(item: ItemSource['items'][string]): string {
  const most = (cap: number | null, own: number | null, unit = '') => (cap !== null && cap !== own ? `, ${cap}${unit} at most` : '');
  const sockets = `${item.maxSockets === 1 ? '1 socket' : `${item.maxSockets} sockets`}${most(item.socketCap, item.maxSockets)}`;
  const quality = item.maxQuality ? `quality up to ${item.maxQuality}%${most(item.qualityCap, item.maxQuality, '%')}` : 'no quality';

  return [`${item.inventoryType} slot`, sockets, `${item.width}x${item.height} cells`, quality].join(' · ');
}

export function ItemPanel({ source, pick, input, instance, stats, tooltip, jewel, error, iconUrl, onHide }: ItemPanelProps) {
  if (pick.item === null) {
    return (
      <DetailPanel drawing="items" patch={source.patch}>
        <DetailHead badges={['No selection']} title="No item picked" onHide={onHide}>
          <p>
            Pick an item in the list or by its icon. A base of gear can be made magic or rare: its mods are picked or rolled by the game's
            rules, from mod-extractor.
          </p>
        </DetailHead>
        <ToolkitIntroBlock intro={ITEMS_INTRO} />
      </DetailPanel>
    );
  }

  if (input === null) {
    return (
      <DetailPanel drawing="items" patch={source.patch}>
        <DetailHead badges={['No item']} title={`No item ${pick.item}`} onHide={onHide}>
          <p>This extract has no item of that name.</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  // The entry as item-extractor wrote it: the input's is the same object, typed as what a tooltip reads of it.
  const item = source.items[pick.item]!;
  const definition = definitionOf(source, pick.item);
  // The item as item-core keeps it: its quality, the augments and the jewels that go in its sockets; what destroyed the
  // sockets went in first, and the sample puts it in the same way.
  const shown = {
    ...pick,
    item: pick.item,
    // The row of the base's name the item is, where it is one (a link's for an item the data has no such row of: none).
    baseVariant: instance?.baseVariant ?? null,
    quality: instance?.quality ?? 0,
    qualityType: instance?.qualityType ?? null,
    sockets: instance?.socketsDestroyedBy !== undefined ? [instance.socketsDestroyedBy] : [...(instance?.sockets ?? [])],
    jewels: (instance?.jewels ?? []).map((jewel) => jewel?.base ?? null),
  };
  // Its modifiers, where a Vaal one is on it: one the pick names for a modifier the unique does not have is not.
  const changed = instance?.explicits?.some(({ id }) => Object.values(pick.vaal).includes(id)) ? instance.explicits : null;
  const icons = [item.icon, ...item.grantedSkills.map((skill) => skill.icon)].flatMap((icon) => (icon ? [{ name: iconFile(icon), src: iconUrl(icon) }] : []));

  return (
    <DetailPanel drawing="items" patch={source.patch}>
      <DetailHead badges={[pick.rarity === 'normal' ? item.rarity : pick.rarity, item.gearCategory ?? 'not gear']} title={pick.item} onHide={onHide}>
        {item.classLabel && <p className="gem-key">{item.classLabel}</p>}
        {item.inventoryType !== null && <p className="item-facts">{itemFacts(item)}</p>}
        {item.limit !== null && <p className="item-facts">Counts at most {item.limit} times on the passive tree</p>}
        {item.internalName !== null && item.internalName !== pick.item && <p className="item-facts">In the game's data: {item.internalName}</p>}
      </DetailHead>
      <StageTabs
        tabs={ITEM_TABS}
        stages={{
          item: {
            caption: 'Item · items.json, under its name',
            value: item,
            extra: (
              <>
                {icons.length > 0 && <ImageStrip caption="icons/ · the item's and its granted skills' icons, as item-extractor decoded them" images={icons} />}
                {definition !== null && (
                  <CaptionedJson caption="UniqueDefinition · the explorer's own definition of it, as an app supplies one to item-core (data.uniques)" value={definition} />
                )}
                {instance !== null && <CaptionedJson caption="ItemInstance · item-core's item for the pick: its sockets with the augments in them, its jewel sockets with the jewels" value={instance} />}
                {jewel !== null && <CaptionedJson caption="JewelInfo · tooltip-core's jewelInfo: the jewel for a socket of the passive tree (tree-core's allocation.jewels)" value={jewel} />}
              </>
            ),
          },
          mods: { caption: "Mod · mods.json: the mods it names and the ones put on it, under their keys", value: input.mods },
          tooltip: {
            caption: error === null ? 'Tooltip · buildTooltip(input, tooltipData)' : `Tooltip · buildTooltip failed: ${error}`,
            value: tooltip,
            extra: <CaptionedJson caption="TooltipInput · what buildTooltip was given (the ladders counted, the augments by name)" value={shownInput(input, instance)} />,
          },
          stats: {
            caption: stats === null ? 'No stats: the base or the mods of this item are not known here' : 'Totals · statTotals(itemStats(data, item)): sums by stat id, not the final values of a character',
            value: stats === null ? null : statTotals(stats),
            extra: stats !== null && (
              <>
                <p className="caption">ItemStat[] · itemStats(data, item): each total and what it is made of</p>
                <StatBreakdown stats={stats} nameOf={statSourceName} />
              </>
            ),
          },
          code: definition !== null ? uniqueCode({ ...shown, picks: instance?.picks ?? pick.picks }, definition, source.patch, input!, jewel !== null, changed) : itemCode(shown, source.patch, input!, jewel !== null),
          docs: ITEM_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
