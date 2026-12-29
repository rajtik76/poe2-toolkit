/**
 * A unique from the definition an app supplies (its base, its mods, its sockets, the choices it offers): the item made
 * at the options picked, the definitions checked against the game's data, and an item's values against its definition.
 */

import { definitionBase, lineActive, resolvePicks, uniqueBaseVariant, uniqueDefinition } from './definitions.js';
import { jewelSocketLimit, withJewelSockets } from './jewels.js';
import { socketLimit } from './limits.js';
import { own } from './own.js';
import { withSockets } from './sockets.js';
import type { SocketData } from './sockets.js';
import { itemDefinition } from './stonefist.js';
import type { CoreMod, ItemCoreData, ItemInstance, ItemMod, UniqueDefinition, UniqueModLine, UniquePicks } from './types.js';
import { isVaalMod, notReplaced, vaalModProblems } from './vaal.js';

/** Why a definition does not fit the data. */
export type UniqueDefinitionProblem =
  /** item-extractor has no unique of that key: a name the list does not give (an internal name, a typo). */
  | 'unknown-unique'
  /** Another definition of the same unique came before. */
  | 'duplicate'
  /** The definition's base, or an option's, is not in item-extractor's data. */
  | 'unknown-base'
  /** A line names a mod mod-extractor's data does not have. */
  | 'unknown-mod'
  /** A line's `rolls` count other than the mod's rolls. */
  | 'roll-count'
  /** A line has none of `id`, `text` and `skill`, or more than one. */
  | 'empty-line'
  /** A line's `skill` names a gem gem-extractor's data (`data.gems`, where given) does not have. */
  | 'unknown-skill'
  /** A choice has no option. */
  | 'no-options'
  /** A line's `when` names a choice the definition does not offer, or an option the choice does not have. */
  | 'unknown-choice'
  /** An option's `variant` is not an index of the unique's art variants. */
  | 'unknown-variant'
  /** The definition's `baseVariant`, or an option's, is no row of the base it puts the unique on. */
  | 'unknown-base-variant';

/** A problem of a definition: which unique, what, and the detail that names it. */
export interface UniqueDefinitionIssue {
  unique: string;
  problem: UniqueDefinitionProblem;
  detail: string;
}

/** Why a mod of a unique item does not fit its definition. */
export type UniqueModProblem =
  /** The item names no unique, or the data has no definition of it. */
  | 'no-definition'
  /** The item has a mod the definition does not give at its options, nor a Vaal Cultivation Orb puts on it. */
  | 'not-in-definition'
  /** A Vaal unique modifier on an item that is not corrupted. */
  | 'not-corrupted'
  /** A Vaal unique modifier the item has already. */
  | 'duplicate'
  /** A Vaal unique modifier over the two an item holds. */
  | 'limit'
  /** A value is outside the line's range (its `rolls`, else the mod's). */
  | 'out-of-range'
  /** The definition gives a mod at the item's options the item does not have, and no Vaal unique modifier replaced it. */
  | 'missing'
  /** The item's `picks` name a choice the definition does not offer, or an option it does not have. */
  | 'unknown-pick';

/** A problem of a unique item's mod: the mod by its id (none for `no-definition`), what, and which value. */
export interface UniqueModIssue {
  mod: string | null;
  problem: UniqueModProblem;
  /** The roll whose value is out of range. */
  roll?: number;
  /** What is wrong with the picks, for `unknown-pick`. */
  detail?: string;
}

/** Each roll's `[min, max]` for a line: its own `rolls`, else the mod's. */
function rangesOf(line: UniqueModLine, mod: CoreMod): readonly (readonly [number, number])[] {
  return line.rolls ?? mod.rolls.map((roll) => [roll.min, roll.max] as const);
}

/**
 * The mod lines of one kind of a unique's definition at the options picked, each with its mod (text lines left out).
 * @throws When a line has ranges for another count of rolls than its mod: which value is whose is not known.
 */
function activeMods(data: SocketData, unique: string, lines: readonly UniqueModLine[], picked: UniquePicks): { line: UniqueModLine; id: string; mod: CoreMod }[] {
  return lines.flatMap((line) => {
    const mod = line.id === undefined ? undefined : own(data.mods, line.id);

    if (mod !== undefined && line.rolls !== undefined && line.rolls.length !== mod.rolls.length) {
      throw new Error(`${unique} has ${line.rolls.length} ranges for the ${mod.rolls.length} rolls of ${line.id}`);
    }

    return mod !== undefined && lineActive(line, picked) ? [{ line, id: line.id!, mod }] : [];
  });
}

/**
 * The ranges the values are checked by: a passive not picked yet (From Nothing's keystone, 0) is in the range of any, as
 * {@link newUnique} leaves it. As many ranges as the mod has rolls: a definition with another count is refused before.
 */
export function rangesFor(ranges: readonly (readonly [number, number])[], mod: CoreMod, values: readonly number[]): readonly (readonly [number, number])[] {
  return ranges.map((range, roll) => (mod.rolls[roll]!.passive === true && values[roll] === 0 ? [0, 0] : range));
}

/**
 * The lines as the item's mods: each at the top of its range, as a base implicit counts without a value. A range of
 * passives has no top: none is picked, 0.
 */
function topMods(data: SocketData, unique: string, lines: readonly UniqueModLine[], picked: UniquePicks): ItemMod[] {
  return activeMods(data, unique, lines, picked).map(({ line, id, mod }) => ({
    id,
    values: rangesOf(line, mod).map(([min, max], roll) => (mod.rolls[roll]!.passive === true && min !== max ? 0 : max)),
  }));
}

/**
 * A new unique from its definition (`data.uniques`) at the options picked (each choice its first option where `picks`
 * names none): on the base the options put it on (the row of it they name, `baseVariant`), its implicits and explicits at the top of their ranges, a passive one names not picked (0: From Nothing's keystone) (a line's
 * `text` is the tooltip's, not a mod), its sockets as many as it may have ({@link socketLimit}: the definition's) and its
 * jewel sockets, all empty, and the options picked as `picks`.
 * @throws When the data has no definition of it, `picks` names a choice or an option it does not offer, or a line names a
 * mod the data does not have or gives it ranges for another count of rolls ({@link checkUniqueDefinitions} says so before).
 */
export function newUnique(data: SocketData, unique: string, picks: UniquePicks = {}): ItemInstance {
  const definition = uniqueDefinition(data, unique);

  if (definition === undefined) {
    throw new Error(`no definition of ${unique}`);
  }

  return uniqueOf(data, definition, picks);
}

/**
 * The unique {@link newUnique} makes, from the definition given: a transformed one too ({@link itemDefinition}).
 * @throws as {@link newUnique}.
 */
export function uniqueOf(data: SocketData, definition: UniqueDefinition, picks: UniquePicks = {}): ItemInstance {
  const { unique } = definition;
  const picked = resolvePicks(definition, picks);
  const unknown = [...(definition.implicits ?? []), ...definition.explicits].find((line) => line.id !== undefined && own(data.mods, line.id) === undefined);

  if (unknown !== undefined) {
    throw new Error(`${unique} names a mod the data does not have: ${unknown.id}`);
  }

  const implicits = topMods(data, unique, definition.implicits ?? [], picked);
  const explicits = topMods(data, unique, definition.explicits, picked);
  const baseVariant = uniqueBaseVariant(definition, picked);
  const made: ItemInstance = {
    base: definitionBase(definition, picked),
    ...(baseVariant !== undefined && { baseVariant }),
    rarity: 'unique',
    unique,
    sockets: [],
    ...(Object.keys(picked).length > 0 && { picks: picked }),
    ...(implicits.length > 0 && { implicits }),
    ...(explicits.length > 0 && { explicits }),
  };

  return withJewelSockets(withSockets(made, socketLimit(data, made)), jewelSocketLimit(data, made));
}

/** What the definitions are checked against: the socket data, and the gems a `skill` line names. */
type DefinitionData = SocketData & Pick<ItemCoreData, 'gems'>;

/** The problems of one definition's lines. */
function lineIssues(data: DefinitionData, definition: UniqueDefinition, lines: readonly UniqueModLine[]): UniqueDefinitionIssue[] {
  const issue = (problem: UniqueDefinitionProblem, detail: string): UniqueDefinitionIssue => ({ unique: definition.unique, problem, detail });
  const choices = definition.choices ?? [];

  return lines.flatMap((line): UniqueDefinitionIssue[] => {
    if ([line.id, line.text, line.skill].filter((part) => part !== undefined).length !== 1) {
      return [issue('empty-line', JSON.stringify(line))];
    }

    const when = Object.entries(line.when ?? {}).flatMap(([choice, options]) => {
      const offered = choices.find(({ id }) => id === choice);
      const missing = offered === undefined ? options : options.filter((option) => !offered.options.some(({ id }) => id === option));

      return offered === undefined || missing.length > 0 ? [issue('unknown-choice', `${choice}: ${missing.join(', ')}`)] : [];
    });

    if (line.skill !== undefined) {
      return data.gems !== undefined && !Object.hasOwn(data.gems, line.skill) ? [issue('unknown-skill', line.skill), ...when] : when;
    }

    if (line.id === undefined) {
      return when;
    }

    const mod = own(data.mods, line.id);

    if (mod === undefined) {
      return [issue('unknown-mod', line.id), ...when];
    }

    return line.rolls !== undefined && line.rolls.length !== mod.rolls.length
      ? [issue('roll-count', `${line.id}: ${line.rolls.length} for ${mod.rolls.length}`), ...when]
      : when;
  });
}

/**
 * What does not fit the data in the definitions (`data.uniques` where none are given), each problem reported, none
 * thrown: a unique item-extractor does not have under that key (`uniqueList`'s name), a second definition of one, a base
 * or a mod the data does not have, a line's ranges for another count of rolls, a line with neither an id nor a text, a
 * choice with no option, a `when` naming a choice or an option there is not, an art variant the unique does not have, a
 * row of a base (`baseVariant`) the base does not have.
 * Empty when every definition fits.
 */
export function checkUniqueDefinitions(data: DefinitionData, definitions: readonly UniqueDefinition[] = data.uniques ?? []): UniqueDefinitionIssue[] {
  const seen = new Set<string>();

  return definitions.flatMap((definition) => {
    const issue = (problem: UniqueDefinitionProblem, detail: string): UniqueDefinitionIssue => ({ unique: definition.unique, problem, detail });
    const entry = own(data.items, definition.unique);
    const issues: UniqueDefinitionIssue[] = [];

    if (entry?.rarity !== 'unique') {
      issues.push(issue('unknown-unique', definition.unique));
    }

    if (seen.has(definition.unique)) {
      issues.push(issue('duplicate', definition.unique));
    }

    seen.add(definition.unique);

    const options = (definition.choices ?? []).flatMap((choice) => {
      if (choice.options.length === 0) {
        issues.push(issue('no-options', choice.id));
      }

      return choice.options;
    });
    const bases = [definition.base, ...options.flatMap((option) => (option.base === undefined ? [] : [option.base]))];

    issues.push(...bases.filter((base) => own(data.items, base) === undefined).map((base) => issue('unknown-base', base)));
    issues.push(
      ...options
        .filter((option) => option.variant !== undefined && !(option.variant >= 0 && option.variant < (entry?.variants?.length ?? 0)))
        .map((option) => issue('unknown-variant', `${option.id}: ${option.variant}`)),
    );

    // Each row named, on the base it goes with: an option's own base, else the definition's.
    const rows = [
      ...(definition.baseVariant === undefined ? [] : [{ base: definition.base, row: definition.baseVariant }]),
      ...options.flatMap((option) => (option.baseVariant === undefined ? [] : [{ base: option.base ?? definition.base, row: option.baseVariant }])),
    ];

    issues.push(
      ...rows
        .filter(({ base, row }) => !(own(data.items, base)?.baseVariants ?? []).some((variant) => variant.id === row))
        .map(({ base, row }) => issue('unknown-base-variant', `${base}: ${row}`)),
    );

    return [...issues, ...lineIssues(data, definition, [...(definition.implicits ?? []), ...definition.explicits])];
  });
}

/**
 * What does not fit its definition in a unique item's mods, at the options it was picked with (`picks`, each choice its
 * first option where they name none, as {@link newUnique} picks; `unknown-pick` for a choice or an option there is not): a mod the
 * definition does not give there, a value outside its line's range (the line's `rolls`, else the mod's), a mod the
 * definition gives that the item lacks. On a corrupted Vaal unique up to two Vaal unique modifiers may stand in the place
 * of as many of its own, each within its roll. `no-definition` for an item that names no unique or one with no definition.
 * Empty when the item fits.
 * @throws When a line of the definition gives its mod ranges for another count of rolls, as {@link newUnique} does.
 */
export function uniqueModProblems(data: SocketData, item: ItemInstance): UniqueModIssue[] {
  const definition = itemDefinition(data, item);

  if (definition === undefined) {
    return [{ mod: null, problem: 'no-definition' }];
  }

  // The options as newUnique picks them, each choice its first where the item names none (one read back without picks).
  let picked: UniquePicks;

  try {
    picked = resolvePicks(definition, item.picks);
  } catch (error) {
    return [{ mod: null, problem: 'unknown-pick', detail: (error as Error).message }];
  }

  return (
    [
      [definition.implicits ?? [], item.implicits ?? [], false],
      [definition.explicits, item.explicits ?? [], true],
    ] as const
  ).flatMap(([lines, mods, explicit]) => {
    const active = activeMods(data, definition.unique, lines, picked);
    // The Vaal ones by their places among the mods, as the item may have one twice.
    const vaal = mods.flatMap(({ id }, at) => (explicit && isVaalMod(data, id) && !active.some((line) => line.id === id) ? [at] : []));
    const found = vaalModProblems(data, { ...item, unique: definition.unique }, vaal.map((at) => mods[at]!));
    const extra = mods.flatMap((mod, at): UniqueModIssue[] => {
      const problem = found[vaal.indexOf(at)] ?? null;

      if (problem !== null) {
        return [{ mod: mod.id, problem }];
      }

      const line = vaal.includes(at) ? { line: {}, mod: own(data.mods, mod.id)! } : active.find(({ id }) => id === mod.id);

      if (line === undefined) {
        return [{ mod: mod.id, problem: 'not-in-definition' }];
      }

      return rangesFor(rangesOf(line.line, line.mod), line.mod, mod.values).flatMap(([min, max], roll): UniqueModIssue[] => {
        const value = mod.values[roll];

        return value !== undefined && (value < min || value > max) ? [{ mod: mod.id, problem: 'out-of-range', roll }] : [];
      });
    });
    const missing = notReplaced(active, mods, found.filter((problem) => problem === null).length).map(({ id }): UniqueModIssue => ({ mod: id, problem: 'missing' }));

    return [...extra, ...missing];
  });
}
