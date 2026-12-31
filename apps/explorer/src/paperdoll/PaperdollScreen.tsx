import { itemAugmentSlots } from '@poe2-toolkit/item-core';
import { equipmentStats } from '@poe2-toolkit/paperdoll-core';
import { PaperdollView } from '@poe2-toolkit/paperdoll-react';
import type { PaperdollTarget } from '@poe2-toolkit/paperdoll-react';
import { buildScene, shownSlots } from '@poe2-toolkit/paperdoll-scene';
import type { PaperdollSceneData, SceneOptions } from '@poe2-toolkit/paperdoll-scene';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData, Tooltip } from '@poe2-toolkit/tooltip-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GemSource } from '../data/gemBundle';
import { itemTooltipArtUrl } from '../data/itemBundle';
import type { ItemSource } from '../data/itemBundle';
import { paperdollArtUrl } from '../data/paperdollBundle';
import type { PaperdollSource } from '../data/paperdollBundle';
import type { RuneSource } from '../data/runeBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { fittingUniques } from '../items/itemBuild';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { PaperdollPanel } from './PaperdollPanel';
import { PaperdollSidebar } from './PaperdollSidebar';
import { SAMPLE_SEED, SAMPLE_TATTOOS, sampleEquipment, seededRandom } from './sampleEquipment';
import { SHOWN_SLOTS } from './shownKinds';
import { OFF_HAND_RULES, SHOWN_KINDS } from './urlState';
import type { PaperdollPick } from './urlState';
import { useFitWidth } from './useFitWidth';

export interface PaperdollScreenProps {
  source: PaperdollSource;
  items: ItemSource;
  runes: RuneSource;
  /** tooltip-extractor's data, what the tooltips are drawn with; null until it loads. */
  tooltips: TooltipSource | null;
  /** gem-extractor's gems: what names a skill a unique's definition gives (Grasp of Undeath's Mana Drain); null until loaded. */
  gems: GemSource | null;
  /** Asks for the gems: an item of the example names a skill in its definition. */
  onWantGems: () => void;
  /** The data root: the panel under `paperdoll/`, the items under `items/`, the augments under `runes/`. */
  base: string;
  initialPick: PaperdollPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: PaperdollPick) => void;
}

/** The panel's width before the stage is measured: half the game's reference, as on an 800 px high screen. */
const WIDTH = 490;

/** The example character's items in the equipment panel, each item's and each rune's tooltip on hover. */
export function PaperdollScreen({ source, items, runes, tooltips, gems, onWantGems, base, initialPick, onPick }: PaperdollScreenProps) {
  const [pick, setPick] = useState(initialPick);
  // The example's rolls: the same each time the sheet opens, others on a roll.
  const [seed, setSeed] = useState(SAMPLE_SEED);
  // The doll fills the stage, zoomed by the wheel; above the game's own size it draws the panel's 4K art.
  const stage = useRef<HTMLDivElement>(null);
  const { width, zoom } = useFitWidth(stage, source.layout.width / source.layout.height, WIDTH);
  const hiRes = width * window.devicePixelRatio > source.layout.width;
  const data = useMemo(
    (): PaperdollSceneData & ItemInstanceData => ({
      layout: source.layout,
      items: items.items,
      augments: runes.runes,
      mods: items.mods,
      descriptions: [items.descriptions, runes.descriptions],
      modLadders: items.ladders,
      // The explorer's definitions of uniques: a unique's art, ranges, text lines and skills.
      uniques: fittingUniques(items),
      ...(gems !== null && { gems: gems.gems }),
    }),
    [source, items, runes, gems],
  );
  const equipment = useMemo(() => sampleEquipment(items, runes.runes, seededRandom(seed)), [items, runes, seed]);
  // A skill a unique of the example names by its gem: the gems name it.
  const namesSkill = useMemo(
    () => Object.values(equipment).some((item) => item?.unique !== undefined && (itemInstanceInput(data, item)?.grantedSkills ?? []).length > 0),
    [data, equipment],
  );
  useEffect(() => {
    if (namesSkill) {
      onWantGems();
    }
  }, [namesSkill, onWantGems]);
  // Each skill icon from the bundle that packs it: a base's (items/), a mod's (mods/), a gem's (gems/).
  const tooltipArt = useMemo(
    () =>
      itemTooltipArtUrl(`${base}/tooltips`, [
        { base: `${base}/items`, icons: Object.values(items.items).flatMap((item) => [item, ...(item.baseVariants ?? [])].flatMap((row) => row.grantedSkills.map((skill) => skill.icon))) },
        { base: `${base}/mods`, icons: Object.values(items.mods).flatMap((mod) => (mod.grantedSkills ?? []).map((skill) => skill.icon)) },
        { base: `${base}/gems`, icons: gems === null ? [] : Object.values(gems.gems).map((gem) => gem.icon) },
      ]),
    [base, items, gems],
  );
  const has = useMemo(
    (): SceneOptions => ({ weaponSets: pick.sets, thirdRing: pick.ring3, charmSlots: pick.charm ? 1 : 0, offHandRules: pick.rules, tattoos: pick.tattoos, tattooedRunes: SAMPLE_TATTOOS }),
    [pick.sets, pick.ring3, pick.charm, pick.tattoos, pick.rules],
  );
  const scene = useMemo(
    () => {
      // Beside the slots the game would show, those asked for: shown, not opened.
      const slots = [...shownSlots(data, equipment, has), ...pick.show.flatMap((kind) => SHOWN_SLOTS[kind])];

      return buildScene(data, equipment, pick.set, pick.show.length > 0 ? { ...has, slots } : has);
    },
    [data, equipment, has, pick.set, pick.show],
  );
  const stats = useMemo(() => equipmentStats(data, equipment, { ...has, weaponSet: pick.set }), [data, equipment, has, pick.set]);
  const artUrl = useMemo(() => paperdollArtUrl(base, items.items, runes.runes), [base, items, runes]);
  // An item's tooltip from item-core's item; an augment's as the game shows it in that item's socket.
  const tooltipOf = useMemo(
    () =>
      // While Alt is down, an item shows its advanced view, as in the game.
      (target: PaperdollTarget, { alt }: { alt: boolean } = { alt: false }): Tooltip | null => {
        if (tooltips === null) {
          return null;
        }

        if (target.kind !== 'augment') {
          // The scene's items and the jewels in them are all of the data's bases; a jewel's shows alone, as an augment's.
          return buildTooltip({ ...itemInstanceInput(data, target.kind === 'item' ? target.item.item : target.socket.jewel!)!, advanced: alt }, tooltips.data);
        }

        const augment = data.augments[target.socket.augment!]!;
        const slots = itemAugmentSlots(data, target.item.item, augment);

        return buildTooltip({ kind: 'augment', name: augment.name, augment, socketed: { slots } }, tooltips.data);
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
            sets={pick.sets}
            ring3={pick.ring3}
            charm={pick.charm}
            tattoos={pick.tattoos}
            onToggleThirdSet={() => select({ ...pick, sets: pick.sets === 3 ? 2 : 3, set: pick.set === 3 ? 1 : pick.set })}
            onToggleThirdRing={() => select({ ...pick, ring3: !pick.ring3 })}
            onToggleCharm={() => select({ ...pick, charm: !pick.charm })}
            onToggleTattoos={() => select({ ...pick, tattoos: !pick.tattoos })}
            rules={pick.rules}
            onToggleRule={(rule) =>
              select({ ...pick, rules: OFF_HAND_RULES.filter((each) => (each === rule ? !pick.rules.includes(rule) : pick.rules.includes(each))) })
            }
            show={pick.show}
            onToggleShow={(kind) => select({ ...pick, show: SHOWN_KINDS.filter((each) => (each === kind ? !pick.show.includes(kind) : pick.show.includes(each))) })}
            onRoll={() => setSeed(seed + 1)}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div className="paperdoll-stage" ref={stage}>
          <PaperdollView
            scene={scene}
            artUrl={artUrl}
            width={width}
            hiRes={hiRes}
            // The tooltip grows with the doll, as in the game.
            tooltipScale={zoom}
            onWeaponSet={(set) => select({ ...pick, set })}
            onSelect={(target) => select({ ...pick, slot: target.slot, socket: target.kind === 'augment' ? target.index : null })}
            // The slot whose detail shows, outlined on the doll.
            highlighted={pick.slot === null ? [] : [pick.slot]}
            // Why an item given for a slot is not drawn, over the slot (the scene's problem).
            slotOverlay={(slot) => (slot.problem === null ? null : <span className="paperdoll-problem">{slot.problem}</span>)}
            {...(tooltips !== null && {
              tooltips: { data: tooltips.data, artUrl: tooltipArt, tooltip: tooltipOf },
              // A rune on the body as the game shows it in that socket; none for one the data lacks.
              tattoos: {
                tooltips: {
                  data: tooltips.data,
                  artUrl: tooltipArt,
                  tooltip: ({ rune, slots, problem }) => {
                    if (problem === 'unknown') {
                      return null;
                    }

                    const augment = data.augments[rune!]!;

                    return buildTooltip({ kind: 'augment', name: augment.name, augment, socketed: { slots } }, tooltips.data);
                  },
                },
              },
            })}
          />
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => <PaperdollPanel source={source} scene={scene} stats={stats} equipment={equipment} items={items.items} runes={runes.runes} pick={pick} tooltip={tooltip} artUrl={artUrl} onHide={hide} />,
      }}
    />
  );
}
