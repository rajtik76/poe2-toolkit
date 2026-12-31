import type { ItemData } from '@poe2-toolkit/item-extractor';
import { characterResistances } from '@poe2-toolkit/paperdoll-core';
import type { EquipmentStat, EquipmentStatSource } from '@poe2-toolkit/paperdoll-core';
import type { Equipment, PaperdollScene } from '@poe2-toolkit/paperdoll-scene';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import type { PaperdollSource } from '../data/paperdollBundle';
import { PAPERDOLL_HOW_IT_WORKS } from '../docs/paperdollNotes';
import { PAPERDOLL_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { StatBreakdown } from '../inspector/StatBreakdown';
import { artIn, stripOf } from '../inspector/stripOf';
import { statSourceName } from '../items/itemBuild';
import { holds, itemName } from './names';
import { paperdollCode } from './paperdollCode';
import { PAPERDOLL_REACT_STAGE, PAPERDOLL_TABS } from './paperdollTabs';
import type { PaperdollPick } from './urlState';

export interface PaperdollPanelProps {
  source: PaperdollSource;
  scene: PaperdollScene;
  /** What everything worn gives, stat by stat, each value with its slot. */
  stats: readonly EquipmentStat[];
  /** The example's items, what the code builds the scene from. */
  equipment: Equipment;
  items: ItemData;
  runes: RuneData;
  pick: PaperdollPick;
  /** The tooltip of the item or the augment picked, null for none or until the tooltip data loads. */
  tooltip: Tooltip | null;
  /** Where the panel's, the items' and the augments' images are served. */
  artUrl: (reference: string) => string;
  onHide: () => void;
}

/** What of the equipment gives a stat, in words: "Helm1 · explicit Strength1", "body 2: Robust Rune". */
const sourceName = (source: EquipmentStatSource): string =>
  source.kind === 'item' ? `${source.slot} · ${statSourceName(source.source)}` : `body ${source.socket + 1}: ${source.name}`;

export function PaperdollPanel({ source, scene, stats, equipment, items, runes, pick, tooltip, artUrl, onHide }: PaperdollPanelProps) {
  const layoutSlot = pick.slot === null ? undefined : source.layout.slots.find((slot) => slot.id === pick.slot);

  if (pick.slot === null || layoutSlot === undefined) {
    return (
      <DetailPanel drawing="paperdoll" patch={source.patch}>
        <DetailHead badges={['No selection']} title={pick.slot === null ? 'No slot picked' : `No slot ${pick.slot}`} onHide={onHide}>
          <p>{pick.slot === null ? 'Pick a slot in the list, or an item or a rune on the doll.' : 'The panel has no slot of that name.'}</p>
        </DetailHead>
        <ToolkitIntroBlock intro={PAPERDOLL_INTRO} />
        <p className="caption">EquipmentStat[] · equipmentStats(data, equipment, options): what everything worn gives with weapon set {pick.set} held, each total with its sources</p>
        <StatBreakdown stats={stats} nameOf={sourceName} />
        <CaptionedJson
          caption="CharacterResistances · characterResistances(stats): what the equipment gives with no area penalty; an app adds its treeStats and the area's { areaPenalty }"
          value={characterResistances(stats)}
        />
        <ImageStrip caption="icons/ · the panel's art, each piece in 4K too, as paperdoll-extractor decoded it" images={stripOf(artIn(source.layout), artUrl)} />
      </DetailPanel>
    );
  }

  const slot = scene.slots.find((each) => each.id === pick.slot) ?? null;
  const item = slot?.item ?? null;
  const socket = item !== null && pick.socket !== null ? (item.sockets[pick.socket] ?? null) : null;
  const augment = socket?.augment ?? null;
  const base = item === null ? null : items[item.item.base]!;
  const given = stats.filter((each) => each.source.kind === 'item' && each.source.slot === pick.slot);
  const slotImages = stripOf(artIn(layoutSlot), artUrl);
  const itemImages = stripOf([item?.image ?? null], artUrl);
  const title = augment !== null ? runes[augment]!.name : (item === null ? pick.slot : itemName(item.item));
  // Not in the scene: a slot the character has not (turned off on the left), or a weapon set's not shown.
  const missing = slot === null ? (layoutSlot.unlockable ? 'not unlocked' : 'other weapon set') : null;
  const shown =
    missing === 'not unlocked'
      ? 'Not in the scene: a slot only some characters have, and this one has not. Turn it on in the list.'
      : missing !== null
        ? "Not in the scene: another weapon set's, shown in its small slot."
        : null;
  const badge = augment !== null ? 'augment' : (missing ?? (item !== null ? item.item.rarity : holds(slot!)));

  return (
    <DetailPanel drawing="paperdoll" patch={source.patch}>
      <DetailHead badges={[pick.slot, badge]} title={title} onHide={onHide}>
        {shown !== null && <p>{shown}</p>}
      </DetailHead>
      <StageTabs
        tabs={PAPERDOLL_TABS}
        stages={{
          extractor: {
            caption: 'PaperdollSlot · paperdoll.json: the slot, its place on the panel and the items it takes',
            value: layoutSlot,
            extra: (
              <>
                {slotImages.length > 0 && <ImageStrip caption="icons/ · the slot's own art, as paperdoll-extractor decoded it" images={slotImages} />}
                {base !== null && <CaptionedJson caption={`Item · items.json, under ${item!.item.base}`} value={base} />}
                {itemImages.length > 0 && <ImageStrip caption="icons/ · the item's art, as item-extractor decoded it" images={itemImages} />}
                {augment !== null && (
                  <>
                    <CaptionedJson caption={`Rune · runes.json, under ${augment}: socketArtShown, what its socket shows`} value={runes[augment]} />
                    <ImageStrip
                      caption="icons/ · its icon and the art its socket shows (socketArtShown), as rune-extractor decoded them"
                      images={stripOf([runes[augment]!.icon, runes[augment]!.socketArtShown], artUrl)}
                    />
                  </>
                )}
              </>
            ),
          },
          core: {
            caption:
              socket !== null
                ? "SceneSocket · buildScene's socket: its ring and the augment's socket art, placed"
                : "SceneSlot · buildScene's slot: the item's art and its sockets placed, why an item is not drawn",
            value: socket ?? slot,
            extra: (
              <>
                {item !== null && <CaptionedJson caption="ItemInstance · item-core's item in the slot" value={item.item} />}
                {given.length > 0 && (
                  <>
                    <p className="caption">EquipmentStat[] · what equipmentStats gives from this slot</p>
                    <StatBreakdown stats={given} nameOf={sourceName} />
                  </>
                )}
                {tooltip !== null && <CaptionedJson caption="Tooltip · buildTooltip of the item (itemInstanceInput) or of the augment in its socket" value={tooltip} />}
              </>
            ),
          },
          react: {
            caption: 'PaperdollView · what it is handed, and the CSS an app restyles it with (the drawing shows it)',
            value: PAPERDOLL_REACT_STAGE,
          },
          code: paperdollCode(pick, augment, source.patch, equipment),
          docs: PAPERDOLL_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
