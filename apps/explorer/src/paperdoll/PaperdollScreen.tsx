import { augmentSlots } from '@poe2-toolkit/item-core';
import { buildScene } from '@poe2-toolkit/paperdoll-core';
import type { PaperdollCoreData } from '@poe2-toolkit/paperdoll-core';
import { PaperdollView } from '@poe2-toolkit/paperdoll-react';
import type { PaperdollTarget } from '@poe2-toolkit/paperdoll-react';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData, Tooltip } from '@poe2-toolkit/tooltip-core';
import { useMemo, useState } from 'react';
import type { ItemSource } from '../data/itemBundle';
import { paperdollArtUrl } from '../data/paperdollBundle';
import type { PaperdollSource } from '../data/paperdollBundle';
import type { RuneSource } from '../data/runeBundle';
import { tooltipArtUrl } from '../data/tooltipBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { PaperdollPanel } from './PaperdollPanel';
import { PaperdollSidebar } from './PaperdollSidebar';
import { sampleEquipment } from './sampleEquipment';
import type { PaperdollPick } from './urlState';

export interface PaperdollScreenProps {
  source: PaperdollSource;
  items: ItemSource;
  runes: RuneSource;
  /** tooltip-extractor's data, what the tooltips are drawn with; null until it loads. */
  tooltips: TooltipSource | null;
  /** The data root: the panel under `paperdoll/`, the items under `items/`, the augments under `runes/`. */
  base: string;
  initialPick: PaperdollPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: PaperdollPick) => void;
}

/** The panel's width on the page: half the game's reference, as the game shows it on a 800 px high screen. */
const WIDTH = 490;

/** The example character's items in the equipment panel, each item's and each rune's tooltip on hover. */
export function PaperdollScreen({ source, items, runes, tooltips, base, initialPick, onPick }: PaperdollScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const data = useMemo(
    (): PaperdollCoreData & ItemInstanceData => ({
      layout: source.layout,
      items: items.items,
      augments: runes.runes,
      mods: items.mods,
      descriptions: [items.descriptions, source.runeDescriptions],
      modLadders: items.ladders,
    }),
    [source, items, runes],
  );
  const equipment = useMemo(() => sampleEquipment(data), [data]);
  const scene = useMemo(() => buildScene(data, equipment, pick.set), [data, equipment, pick.set]);
  const artUrl = useMemo(() => paperdollArtUrl(base, items.items, runes.runes), [base, items, runes]);
  // An item's tooltip from item-core's item; an augment's as the game shows it in that item's socket.
  const tooltipOf = useMemo(
    () =>
      (target: PaperdollTarget): Tooltip | null => {
        if (tooltips === null) {
          return null;
        }

        if (target.kind === 'item') {
          // The scene's items are all of the data's bases.
          return buildTooltip(itemInstanceInput(data, target.item.item)!, tooltips.data);
        }

        const name = target.socket.augment!;
        const augment = data.augments[name]!;
        const slots = augmentSlots(data.items[target.item.item.base]!, augment);

        return buildTooltip({ kind: 'augment', name, augment, socketed: { slots } }, tooltips.data);
      },
    [data, tooltips],
  );

  const select = (next: PaperdollPick) => {
    setPick(next);
    onPick(next);
  };
  const slot = scene.slots.find((each) => each.id === pick.slot);
  const picked = slot?.item ?? null;
  const socket = picked !== null && pick.socket !== null ? picked.sockets[pick.socket] : undefined;
  const tooltip =
    picked === null
      ? null
      : socket?.augment != null
        ? tooltipOf({ kind: 'augment', slot: slot!.id, item: picked, socket, index: pick.socket! })
        : tooltipOf({ kind: 'item', slot: slot!.id, item: picked });
  const held = Object.keys(equipment).length;

  return (
    <SheetScreen
      bar={<SheetBar sheet="paperdoll" stats={`${source.layout.slots.length} slots · ${held} items in the example`}>{null}</SheetBar>}
      left={{
        label: 'slot list',
        content: (hide) => (
          <PaperdollSidebar
            scene={scene}
            picked={pick.slot}
            onPick={(next) => select({ ...pick, slot: next, socket: null })}
            onWeaponSet={(set) => select({ ...pick, set })}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div className="paperdoll-stage">
          <PaperdollView
            scene={scene}
            artUrl={artUrl}
            width={WIDTH}
            onWeaponSet={(set) => select({ ...pick, set })}
            onSelect={(target) => select({ ...pick, slot: target.slot, socket: target.kind === 'augment' ? target.index : null })}
            {...(tooltips !== null && { tooltips: { data: tooltips.data, artUrl: tooltipArtUrl(`${base}/tooltips`), tooltip: tooltipOf } })}
          />
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => <PaperdollPanel source={source} scene={scene} items={items.items} runes={runes.runes} pick={pick} tooltip={tooltip} onHide={hide} />,
      }}
    />
  );
}
