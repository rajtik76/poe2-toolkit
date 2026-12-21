/**
 * A unique's definition, as an app supplies it: found by the unique's key, its choices resolved to the options picked,
 * and the lines those options bring.
 */

import type { ItemCoreData, UniqueDefinition, UniqueModLine, UniqueOption, UniquePicks } from './types.js';

/** The definition of the unique of that key in `data.uniques`, `undefined` for none. */
export function uniqueDefinition(data: Pick<ItemCoreData, 'uniques'>, unique: string): UniqueDefinition | undefined {
  return data.uniques?.find((definition) => definition.unique === unique);
}

/**
 * Every choice of the definition to the option picked for it: the one `picks` names, else its first.
 * @throws When `picks` names a choice the definition does not offer, or an option the choice does not have.
 */
export function resolvePicks(definition: UniqueDefinition, picks: UniquePicks = {}): Record<string, string> {
  const choices = definition.choices ?? [];

  for (const [choice, option] of Object.entries(picks)) {
    const offered = choices.find(({ id }) => id === choice);

    if (offered === undefined) {
      throw new Error(`${definition.unique} offers no choice ${choice}`);
    }

    if (!offered.options.some(({ id }) => id === option)) {
      throw new Error(`${definition.unique}'s choice ${choice} has no option ${option}`);
    }
  }

  return Object.fromEntries(
    choices.flatMap(({ id, options }) => {
      const picked = Object.hasOwn(picks, id) ? picks[id]! : options[0]?.id;

      return picked === undefined ? [] : [[id, picked]];
    }),
  );
}

/** The options picked, each as the definition gives it, in the order of its choices. */
export function pickedOptions(definition: UniqueDefinition, picked: UniquePicks): UniqueOption[] {
  return (definition.choices ?? []).flatMap(({ id, options }) => options.filter((option) => option.id === picked[id]));
}

/** Whether a line comes with the options picked: every choice it names is picked to one of its options. */
export function lineActive(line: UniqueModLine, picked: UniquePicks): boolean {
  return Object.entries(line.when ?? {}).every(([choice, options]) => Object.hasOwn(picked, choice) && options.includes(picked[choice]!));
}

/** The base the options picked put the unique on: the last option that names one, else the definition's. */
export function definitionBase(definition: UniqueDefinition, picked: UniquePicks): string {
  return pickedOptions(definition, picked).reduce((base, option) => option.base ?? base, definition.base);
}

/**
 * The row of its base the options picked put the unique on (an id of the base's `baseVariants`), on the base
 * {@link definitionBase} gives: the last option of that base (its own `base`, else the definition's) that names a row or
 * the base (an option's base without a row: the base itself), else the definition's where it is on the definition's
 * base. A row of another base than the one the unique ends on is no row of it. `undefined` for the base itself.
 * @throws As {@link resolvePicks}, for a choice or an option the definition does not offer.
 */
export function uniqueBaseVariant(definition: UniqueDefinition, picks: UniquePicks = {}): string | undefined {
  const picked = pickedOptions(definition, resolvePicks(definition, picks));
  const base = picked.reduce((on, option) => option.base ?? on, definition.base);

  return picked
    .filter((option) => (option.base ?? definition.base) === base)
    .reduce<string | undefined>(
      (variant, option) => (option.base !== undefined || option.baseVariant !== undefined ? option.baseVariant : variant),
      base === definition.base ? definition.baseVariant : undefined,
    );
}

/** A definition's lines at the options picked: its implicits and explicits, each a mod by id or a text. */
export interface UniqueLines {
  implicits: UniqueModLine[];
  explicits: UniqueModLine[];
}

/**
 * The definition's lines that come with the options picked (each choice its first option where `picks` names none, as
 * `newUnique` picks): what a unique's tooltip shows of it beside its mods' values, a line's `text` and its `rolls`.
 * @throws As {@link resolvePicks}, for a choice or an option the definition does not offer.
 */
export function uniqueLines(definition: UniqueDefinition, picks: UniquePicks = {}): UniqueLines {
  const picked = resolvePicks(definition, picks);

  return {
    implicits: (definition.implicits ?? []).filter((line) => lineActive(line, picked)),
    explicits: definition.explicits.filter((line) => lineActive(line, picked)),
  };
}

/**
 * The art variant the options picked show (an index into item-extractor's `variants` of the unique): the last option
 * that names one; `null` where none does, the unique's own art.
 * @throws As {@link resolvePicks}, for a choice or an option the definition does not offer.
 */
export function uniqueVariant(definition: UniqueDefinition, picks: UniquePicks = {}): number | null {
  return pickedOptions(definition, resolvePicks(definition, picks)).reduce<number | null>((variant, option) => option.variant ?? variant, null);
}
