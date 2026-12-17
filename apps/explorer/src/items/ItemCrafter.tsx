import { socket, unsocket } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { Item } from '@poe2-toolkit/item-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { ItemSource } from '../data/itemBundle';
import { Field } from '../ui/Field';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Select } from '../ui/Select';
import { ToggleChip } from '../ui/ToggleChip';
import { fittingMods, knownMods, modOptions, qualityOf, raritiesOf, socketOptions, topMod } from './itemBuild';
import type { ItemRarity, ItemsPick } from './urlState';

export interface ItemCrafterProps {
  source: ItemSource;
  item: Item;
  pick: ItemsPick;
  /** The pick as item-core's item, null for what takes no mods: its sockets hold the augments picked. */
  instance: ItemInstance | null;
  /** rune-extractor's augments, null until they load: what goes in a socket. */
  runes: RuneData | null;
  onChange: (pick: ItemsPick) => void;
  /** Rolls the item at random, as the game rolls: the slots left, or with `fresh` every mod again. */
  onRoll: (fresh: boolean) => void;
}

const RARITY_LABELS: Record<ItemRarity, string> = { normal: 'Normal', magic: 'Magic', rare: 'Rare' };

const TYPES = ['Prefix', 'Suffix'] as const;

/** The select's value before a mod is picked. */
const NONE = '';

/** A whole number of an input, kept to a range; the old value for anything else. */
function clamped(text: string, min: number, max: number, old: number): number {
  const value = Number.parseInt(text, 10);

  return Number.isNaN(value) ? old : Math.min(max, Math.max(min, value));
}

/**
 * What the shown item is made of: its rarity (a base can be made magic or rare), its item level, the game's advanced
 * view and its quality, and on a magic or rare item its mods, each roll's value, and the prefixes and suffixes that can
 * still go on, picked by hand or rolled.
 */
export function ItemCrafter({ source, item, pick, instance, runes, onChange, onRoll }: ItemCrafterProps) {
  const rarities = raritiesOf(item);
  const quality = qualityOf(item);
  const mods = knownMods(source, pick.mods);
  const add = (id: string) => onChange({ ...pick, mods: [...mods, topMod(id, source.mods[id]!)] });
  const offered = TYPES.map((type) => modOptions(source, item, pick, type));
  // Every slot taken: the roll button rolls the item again, from no mods.
  const full = mods.length > 0 && offered.every((options) => options.length === 0);
  const dropUnfitting = () => {
    const fitting = fittingMods(source, item, pick);

    if (fitting.length !== mods.length) {
      onChange({ ...pick, mods: fitting });
    }
  };
  const setValue = (at: number, roll: number, value: number) =>
    onChange({ ...pick, mods: mods.map((mod, i) => (i === at ? { ...mod, values: mod.values.map((old, j) => (j === roll ? value : old)) } : mod)) });

  return (
    <div className="stage-options item-crafter">
      {rarities.length > 1 && (
        <Field label="Rarity">
          {(id) => (
            <SegmentedControl
              value={pick.rarity}
              segments={rarities.map((value) => ({ value, label: RARITY_LABELS[value] }))}
              onChange={(rarity) => onChange({ ...pick, rarity, mods: fittingMods(source, item, { ...pick, rarity }) })}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      <Field label="Item level">
        {(id) => (
          <input
            className="ui-number-input"
            type="number"
            min={1}
            max={100}
            value={pick.itemLevel}
            aria-labelledby={id}
            onChange={(event) => onChange({ ...pick, itemLevel: clamped(event.target.value, 1, 100, pick.itemLevel) })}
            // The mods above it go once the level is set, not while it is typed: "75" passes through "7".
            onBlur={dropUnfitting}
            onKeyDown={(event) => event.key === 'Enter' && dropUnfitting()}
          />
        )}
      </Field>
      <Field label="View">
        {(id) => (
          <div className="kinds" role="group" aria-labelledby={id}>
            <ToggleChip pressed={pick.advanced} onClick={() => onChange({ ...pick, advanced: !pick.advanced })}>
              advanced (Alt)
            </ToggleChip>
            {quality > 0 && (
              <ToggleChip pressed={pick.quality > 0} onClick={() => onChange({ ...pick, quality: pick.quality > 0 ? 0 : quality })}>
                {quality}% quality
              </ToggleChip>
            )}
          </div>
        )}
      </Field>
      {instance !== null && instance.sockets.length > 0 && (
        <Field label={`Sockets · ${instance.sockets.length}`}>
          {(id) =>
            runes === null ? (
              <p className="caption">Loading the augments...</p>
            ) : (
              <div className="item-sockets" role="group" aria-labelledby={id}>
                {instance.sockets.map((held, at) => {
                  // What goes in by item-core's rules: what the socket holds now is among them.
                  const options = socketOptions(source, runes, instance, at);
                  const put = (value: string) =>
                    value === NONE ? unsocket(instance, at) : socket({ items: source.items, augments: runes }, instance, at, value);

                  return (
                    <Select
                      key={at}
                      value={held ?? NONE}
                      options={[{ value: NONE, label: `Socket ${at + 1}: empty` }, ...options.map((name) => ({ value: name, label: name }))]}
                      onChange={(value) => onChange({ ...pick, sockets: [...put(value).sockets] })}
                      labelledBy={id}
                    />
                  );
                })}
              </div>
            )
          }
        </Field>
      )}
      {pick.rarity !== 'normal' && (
        <div className="item-mods">
          <ul className="item-mod-list">
            {mods.map(({ id, values }, at) => {
              const mod = source.mods[id]!;

              return (
                <li key={id}>
                  <span className="item-mod-type">{mod.generationType}</span>
                  <span className="item-mod-id">{id}</span>
                  {mod.rolls.map((roll, j) => (
                    <input
                      key={roll.stat}
                      className="ui-number-input"
                      type="number"
                      min={roll.min}
                      max={roll.max}
                      value={values[j]}
                      aria-label={`${id} ${roll.stat} (${roll.min}-${roll.max})`}
                      onChange={(event) => setValue(at, j, clamped(event.target.value, roll.min, roll.max, values[j]!))}
                    />
                  ))}
                  <button type="button" className="ui-chip" aria-label={`Remove ${id}`} onClick={() => onChange({ ...pick, mods: mods.filter((_, i) => i !== at) })}>
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
          {TYPES.map((type, i) => {
            const options = offered[i]!;

            return (
              <Field key={type} label={`Add a ${type.toLowerCase()} · ${options.length}`}>
                {(id) => (
                  <Select
                    value={NONE}
                    options={[{ value: NONE, label: options.length === 0 ? 'None left' : `Pick a ${type.toLowerCase()}` }, ...options.map(({ id: value, label }) => ({ value, label }))]}
                    onChange={(value) => value !== NONE && add(value)}
                    labelledBy={id}
                  />
                )}
              </Field>
            );
          })}
          <div className="kinds">
            <button type="button" className="ui-chip" onClick={() => onRoll(full)}>
              {full ? 're-roll' : 'roll the rest'}
            </button>
            <button type="button" className="ui-chip" onClick={() => onChange({ ...pick, mods: [] })}>
              clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
