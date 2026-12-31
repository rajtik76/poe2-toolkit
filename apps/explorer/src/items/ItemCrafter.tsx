import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { Item } from '@poe2-toolkit/item-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { TooltipProblem } from '@poe2-toolkit/tooltip-core';
import { useState } from 'react';
import type { ItemSource } from '../data/itemBundle';
import { Field } from '../ui/Field';
import { NumberInput } from '../ui/NumberInput';
import { ProblemsChip } from '../ui/ProblemsChip';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Select } from '../ui/Select';
import { ChipButton, ToggleChip } from '../ui/ToggleChip';
import { corruptionOptions, craftable, definitionOf, fittingMods, jewelOptions, knownMods, markOptions, modOptions, namesakes, notableOptions, qualityKinds, qualityOf, raritiesOf, refitted, socketOptions, takesNotable, topMod, vaalRows, withAugmentsPicked, withCorruption, withUnique } from './itemBuild';
import type { Passives } from './itemBuild';
import { baseLabel, toldApart } from './itemQuery';
import { markOf, withMark } from './urlState';
import type { ItemRarity, ItemsPick, Mark } from './urlState';

export interface ItemCrafterProps {
  source: ItemSource;
  item: Item;
  pick: ItemsPick;
  /** The pick as item-core's item, null for what takes no mods: its sockets hold the augments picked, its jewel sockets the jewels. */
  instance: ItemInstance | null;
  /** rune-extractor's augments, null until they load: what goes in a socket. */
  runes: RuneData | null;
  /** tree-core's nodes, null until they load: the notables an amulet can be instilled with. */
  passives: Passives | null;
  /** The problems of its tooltip. */
  problems: readonly TooltipProblem[] | undefined;
  onChange: (pick: ItemsPick) => void;
  /** Rolls the item at random, as the game rolls: the slots left, or with `fresh` every mod again. */
  onRoll: (fresh: boolean) => void;
}

const RARITY_LABELS: Record<ItemRarity, string> = { normal: 'Normal', magic: 'Magic', rare: 'Rare' };

const TYPES = ['Prefix', 'Suffix'] as const;

/** The select's value before a mod is picked. */
const NONE = '';

/** The list with `value` at `index`, `null` for the empty value: what the pick keeps of a socket. */
function replaced(list: readonly (string | null)[], index: number, value: string): (string | null)[] {
  return list.map((held, at) => (at === index ? (value === NONE ? null : value) : held));
}

/**
 * What the shown item is made of: which base of its name (Shrine Sceptre's of Purity of Ice), its rarity (a base can be made magic or rare), its item level, the game's advanced
 * view and its quality, the augments in its sockets and the jewels in its jewel sockets, and on a magic or rare item its mods, each roll's value, and the prefixes and suffixes that can
 * still go on, picked by hand or rolled.
 */
export function ItemCrafter({ source, item, pick, instance, runes, passives, problems, onChange, onRoll }: ItemCrafterProps) {
  const rarities = raritiesOf(item);
  // A unique the explorer defines: the choices its definition offers, whatever the link picks.
  const definition = definitionOf(source, pick.item);
  const choices = definition?.choices ?? [];
  // The bases of its name a player's item can be on; a unique's is its definition's.
  const bases = craftable(item) ? namesakes(source, item) : [];
  // A unique from its definition takes the quality its base does.
  const base = definition === null ? item : source.items[definition.base]!;
  const quality = qualityOf(base);
  const kinds = qualityKinds(source, base);
  // What takes mods here takes enchantments: a base of gear, a unique the explorer defines.
  const enchantable = definition !== null || craftable(item);
  const corruptions = enchantable ? corruptionOptions(source, base) : [];
  // A Vaal unique's own modifiers, each with those a Vaal Cultivation Orb can put in its place.
  const vaal = definition === null ? [] : vaalRows(source, pick, definition);
  // The item level as it is typed: the pick takes it once it is set, the mods above it going then.
  const [level, setLevel] = useState<number | null>(null);
  const mods = knownMods(source, pick.mods);
  const add = (id: string) => onChange({ ...pick, mods: [...pick.mods, topMod(id, source.mods[id]!)] });
  // Known once the augments load: only item-core, given them, destroys the sockets.
  const destroyer = instance?.socketsDestroyedBy;
  const offered = TYPES.map((type) => modOptions(source, item, pick, type, runes, instance));
  // Every slot taken: the roll button rolls the item again, from no mods.
  const full = mods.length > 0 && offered.every((options) => options.length === 0);
  const commitLevel = () => {
    if (level !== null) {
      const next = { ...pick, itemLevel: level };

      onChange({ ...next, mods: fittingMods(source, next, runes) });
      setLevel(null);
    }
  };
  const setValue = (at: number, roll: number, value: number) =>
    onChange({ ...pick, mods: pick.mods.map((mod, i) => (i === at ? { ...mod, values: mod.values.map((old, j) => (j === roll ? value : old)) } : mod)) });

  return (
    <div className="stage-options item-crafter">
      {rarities.length > 1 && (
        <Field label="Rarity">
          {(id) => (
            <SegmentedControl
              value={pick.rarity}
              segments={rarities.map((value) => ({ value, label: RARITY_LABELS[value] }))}
              onChange={(rarity) => onChange({ ...pick, rarity, mods: fittingMods(source, { ...pick, rarity }, runes) })}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      {bases.length > 1 && (
        <Field label="Base">
          {(id) => (
            <Select
              value={pick.item!}
              options={bases.map((value) => ({ value, label: toldApart(source, value) }))}
              onChange={(value) => {
                // Its sockets anew, as another item's: they may be fewer, or take other augments.
                // The mods the base does not take go, as for another rarity, and a notable an augment let on.
                onChange(refitted(source, { ...pick, item: value, sockets: [], jewels: [] }, runes));
              }}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      {choices.map((choice) => (
        <Field key={choice.id} label={choice.label}>
          {(id) => (
            <Select
              value={instance?.picks?.[choice.id] ?? choice.options.find(({ id: option }) => option === pick.picks[choice.id])?.id ?? choice.options[0]!.id}
              options={choice.options.map((option) => ({ value: option.id, label: option.label }))}
              onChange={(value) => onChange(withUnique(source, pick, { picks: { ...pick.picks, [choice.id]: value } }, definition!, runes))}
              labelledBy={id}
            />
          )}
        </Field>
      ))}
      <Field label="Item level">
        {(id) => (
          // The pick takes it once it is set (Enter, or the field left), not while it is typed.
          <NumberInput value={level ?? pick.itemLevel} min={1} max={100} onChange={setLevel} onCommit={commitLevel} labelledBy={id} />
        )}
      </Field>
      <Field label="View">
        {(id) => (
          <div className="kinds" role="group" aria-labelledby={id}>
            <ToggleChip pressed={pick.advanced} onClick={() => onChange({ ...pick, advanced: !pick.advanced })}>
              advanced (Alt)
            </ToggleChip>
            {quality > 0 && (
              <ToggleChip pressed={pick.quality > 0} onClick={() => onChange({ ...pick, quality: pick.quality > 0 ? 0 : quality, qualityType: null })}>
                {quality}% quality
              </ToggleChip>
            )}
            <ProblemsChip problems={problems} pressed={pick.showProblems} onClick={() => onChange({ ...pick, showProblems: !pick.showProblems })} />
          </div>
        )}
      </Field>
      {pick.quality > 0 && kinds.length > 0 && (
        <Field label="Catalyst">
          {(id) => (
            <Select
              value={pick.qualityType ?? NONE}
              options={[{ value: NONE, label: 'none' }, ...kinds]}
              onChange={(value) => onChange({ ...pick, qualityType: value === NONE ? null : value })}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      {enchantable && (
        <Field label="Marks">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              <ToggleChip pressed={pick.mirrored} onClick={() => onChange({ ...pick, mirrored: !pick.mirrored })}>
                mirrored
              </ToggleChip>
              <ToggleChip pressed={pick.hinekorasLock} onClick={() => onChange({ ...pick, hinekorasLock: !pick.hinekorasLock })}>
                Hinekora's Lock
              </ToggleChip>
              {pick.enchant !== null && base.canBeTwiceCorrupted && (
                <ToggleChip pressed={pick.twiceCorrupted} onClick={() => onChange({ ...pick, twiceCorrupted: !pick.twiceCorrupted })}>
                  twice corrupted
                </ToggleChip>
              )}
              {definition !== null && (
                <ToggleChip pressed={pick.foil} onClick={() => onChange({ ...pick, foil: !pick.foil })}>
                  foil
                </ToggleChip>
              )}
            </div>
          )}
        </Field>
      )}
      {corruptions.length > 0 && (
        <Field label="Corruption">
          {(id) => (
            <Select
              value={pick.enchant ?? NONE}
              options={[{ value: NONE, label: 'none' }, ...corruptions]}
              onChange={(value) => onChange(withCorruption(source, pick, value === NONE ? null : value, runes))}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      {vaal.length > 0 && (
        <Field label="Vaal Cultivation Orb">
          {(id) => (
            <div className="item-sockets" role="group" aria-labelledby={id}>
              {vaal.map(({ own, label, options }) => (
                <Select
                  key={own}
                  value={pick.vaal[own] ?? NONE}
                  options={[{ value: NONE, label: `keeps ${label}` }, ...options]}
                  onChange={(value) => {
                    const others = Object.fromEntries(Object.entries(pick.vaal).filter(([id]) => id !== own));

                    onChange(withUnique(source, pick, { vaal: value === NONE ? others : { ...others, [own]: value } }, definition!, runes));
                  }}
                  labelledBy={id}
                />
              ))}
            </div>
          )}
        </Field>
      )}
      {passives !== null && takesNotable(source, pick, instance, runes) && (
        <Field label="Instilled notable">
          {(id) => (
            <Select
              value={pick.notable === null ? NONE : String(pick.notable)}
              options={[{ value: NONE, label: 'none' }, ...notableOptions(passives)]}
              onChange={(value) => onChange({ ...pick, notable: value === NONE ? null : Number(value) })}
              labelledBy={id}
            />
          )}
        </Field>
      )}
      {instance !== null && instance.sockets.length > 0 && (
        <Field label={`Sockets · ${instance.sockets.length}`}>
          {(id) =>
            runes === null ? (
              <p className="caption">Loading the augments...</p>
            ) : (
              <div className="item-sockets" role="group" aria-labelledby={id}>
                {instance.sockets.map((held, at) => {
                  // What goes in by item-core's rules: what the socket holds now is among them. The pick names it, and
                  // item-core puts it in (assembleItem): Cadigan's Epiphany then destroys the sockets.
                  const options = socketOptions(source, runes, instance, at);

                  return (
                    <Select
                      key={at}
                      value={held ?? NONE}
                      options={[{ value: NONE, label: `Socket ${at + 1}: empty` }, ...options.map((id) => ({ value: id, label: runes[id]!.name }))]}
                      onChange={(value) => {
                        onChange(withAugmentsPicked(source, pick, replaced(instance.sockets, at, value), runes));
                      }}
                      labelledBy={id}
                    />
                  );
                })}
              </div>
            )
          }
        </Field>
      )}
      {destroyer !== undefined && (
        <Field label="Sockets">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              <span className="caption">destroyed by {runes![destroyer]!.name}</span>
              <ChipButton onClick={() => onChange({ ...pick, sockets: [], jewels: [] })}>take it out</ChipButton>
            </div>
          )}
        </Field>
      )}
      {instance?.jewels !== undefined && runes !== null && (
        <Field label={`Jewel sockets · ${instance.jewels.length}`}>
          {(id) => (
            <div className="item-sockets" role="group" aria-labelledby={id}>
              {instance.jewels!.map((held, at) => {
                // The jewels that go in by item-core's rules (jewelProblem), each a rare jewel of its base.
                const options = jewelOptions(source, runes, instance, at);

                return (
                  <Select
                    key={at}
                    value={held?.base ?? NONE}
                    options={[{ value: NONE, label: `Jewel socket ${at + 1}: empty` }, ...options.map((base) => ({ value: base, label: `Rare ${baseLabel(source, base)}` }))]}
                    onChange={(value) => onChange({ ...pick, jewels: replaced(instance.jewels!.map((jewel) => jewel?.base ?? null), at, value) })}
                    labelledBy={id}
                  />
                );
              })}
            </div>
          )}
        </Field>
      )}
      {pick.rarity !== 'normal' && (
        <div className="item-mods">
          <ul className="item-mod-list">
            {pick.mods.map(({ id, values }, at) => {
              const mod = mods.includes(pick.mods[at]!) ? source.mods[id]! : null;

              // A mod a link names that the data lacks (an older extract): only taken off.
              if (mod === null) {
                return (
                  <li key={`${id}-${at}`}>
                    <span className="item-mod-type">unknown</span>
                    <span className="item-mod-id">{id}</span>
                    <ChipButton label={`Remove ${id}`} onClick={() => onChange({ ...pick, mods: pick.mods.filter((_, i) => i !== at) })}>
                      ×
                    </ChipButton>
                  </li>
                );
              }

              return (
                <li key={id}>
                  <span className="item-mod-type">{mod.generationType}</span>
                  <span className="item-mod-id">{id}</span>
                  {mod.rolls.map((roll, j) => (
                    <NumberInput
                      key={roll.stat}
                      value={values[j]!}
                      min={roll.min}
                      max={roll.max}
                      label={`${id} ${roll.stat} (${roll.min}-${roll.max})`}
                      onChange={(value) => setValue(at, j, value)}
                    />
                  ))}
                  <Select
                    value={markOf(pick.mods[at]!) ?? NONE}
                    options={markOptions(source, pick, at, runes).map((mark) => ({ value: mark ?? NONE, label: mark?.replace('-', ', ') ?? 'no mark' }))}
                    onChange={(value) => onChange({ ...pick, mods: pick.mods.map((one, i) => (i === at ? withMark(one, value === NONE ? null : (value as Mark)) : one)) })}
                    label={`Mark of ${id}`}
                  />
                  <ChipButton label={`Remove ${id}`} onClick={() => onChange({ ...pick, mods: pick.mods.filter((_, i) => i !== at) })}>
                    ×
                  </ChipButton>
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
            <ChipButton onClick={() => onRoll(full)}>{full ? 're-roll' : 'roll the rest'}</ChipButton>
            <ChipButton onClick={() => onChange({ ...pick, mods: [] })}>clear</ChipButton>
          </div>
        </div>
      )}
    </div>
  );
}
