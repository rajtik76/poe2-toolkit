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
