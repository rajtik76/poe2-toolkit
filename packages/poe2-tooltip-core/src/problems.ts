/** What is wrong with a tooltip's input, or not certain about it: one shape for every reason. */

import type { Tooltip } from './types.js';

export type TooltipProblemCode =
  /** The data lacks what the tooltip reads: a frame, a game text, the descriptions of rolled mods. */
  | 'missing-data'
  /** Given without its id: a skill by a name, a mod with neither an id nor a text, the tooltip's own. */
  | 'missing-id'
  /** The data has nothing under the id. Nothing to draw where it is the tooltip's own (`path` `id`). */
  | 'unknown-id'
  /** A value past what the game has, `min` to `max`. */
  | 'out-of-range'
  /** Another number of values or ranges (`value`) than the mod has rolls (`min` and `max`, the same). */
  | 'wrong-values'
  /** A pick the passive has, but no passive the build allocates opens it. */
  | 'locked-choice'
  /** A skill of the game that neither the item's base nor a mod on it grants, as far as the data says. */
  | 'unverified-skill'
  /** A line given as text: no known modifier of the game. */
  | 'unverified-mod';

/** One reason. An `error` is left out of the tooltip or stops it, a `warning` shows as it was given. */
export interface TooltipProblem {
  severity: 'error' | 'warning';
  code: TooltipProblemCode;
  /** Where it is in the input: `explicits[2]`, `grantedSkills[0].level`; `data.` before what the tooltip data lacks. */
  path: string;
  id?: string;
  /** The value given, where that is what is wrong. */
  value?: number;
  min?: number;
  max?: number;
}

/** A tooltip that cannot be built, every reason in `problems`. */
export class TooltipInputError extends Error {
  constructor(message: string, readonly problems: readonly TooltipProblem[]) {
    super(message);
    this.name = 'TooltipInputError';
  }
}

/** The error of data that lacks what a tooltip reads. */
export function missingData(message: string, path: string, id?: string): TooltipInputError {
  return new TooltipInputError(message, [{ severity: 'error', code: 'missing-data', path, ...(id !== undefined && { id }) }]);
}

/** A tooltip with the problems of its input; where it cannot be drawn, the error has them beside its own. */
export function withProblems(problems: TooltipProblem[], draw: () => Tooltip): Tooltip & Required<Pick<Tooltip, 'problems'>> {
  try {
    return { ...draw(), problems };
  } catch (error) {
    throw error instanceof TooltipInputError ? new TooltipInputError(error.message, [...problems, ...error.problems]) : error;
  }
}

/**
 * The entry a tooltip is of, by the id it was given.
 *
 * @throws {TooltipInputError} without an id, or for one the data does not have: there is nothing to draw.
 */
export function entryOf<T>(entries: Readonly<Record<string, T>>, id: string | number | undefined, what: string): T {
  if (id === undefined) {
    throw new TooltipInputError(`no id of the ${what}`, [{ severity: 'error', code: 'missing-id', path: 'id' }]);
  }

  // Own keys only: an id like "constructor" must not find the object's prototype.
  if (!Object.hasOwn(entries, id)) {
    throw new TooltipInputError(`no ${what} "${id}"`, [{ severity: 'error', code: 'unknown-id', path: 'id', id: String(id) }]);
  }

  return entries[id]!;
}
