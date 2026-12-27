/**
 * A flask's or a charm's properties as its tooltip shows them: the life or mana it recovers over how long, how long a
 * charm lasts, the charges it holds and uses, with its local mods and quality applied. The stats are GGG's `local_*`
 * ids. By the game's `Quality` keyword a flask recovers 1% more per quality, and a charm has 1% increased duration, which
 * adds to its mods' (3 seconds with 38% increased and 20% quality are 4.7 in the game). The recovery is rounded, as the
 * game's tooltips show.
 */

import type { ItemValue } from './itemProperties.js';
import type { TooltipItem } from './types.js';

/** What a flask's or a charm's tooltip shows above its mods. */
export interface ItemFlaskProperties {
  kind: 'life' | 'mana' | 'charm';
  /** The life or mana a flask recovers over its duration; `null` on a charm. */
  recovery: ItemValue | null;
  /** In seconds: a flask's recovery time, a charm's duration. */
  duration: ItemValue;
  /** The flask is not used but works all the time (Lavianga's Spirits): it recovers so much every duration, not over it. */
  constant: boolean;
  chargesUsed: ItemValue;
  chargesMax: ItemValue;
}

type Totals = ReadonlyMap<string, number>;

const sum = (totals: Totals, ...stats: string[]): number => stats.reduce((total, stat) => total + (totals.get(stat) ?? 0), 0);

const round = (value: number, decimals = 0): number => Math.floor(value * 10 ** decimals + 0.5) / 10 ** decimals;

interface Values {
  recovery: number;
  duration: number;
  chargesUsed: number;
  chargesMax: number;
}

function values(flask: NonNullable<TooltipItem['flask']>, totals: Totals, quality: number): Values {
  const seconds = flask.duration / 10;
  const durationMore = 1 + sum(totals, 'local_flask_duration_+%_final') / 100;
  const resource = flask.kind === 'mana' ? 'local_flask_mana_to_recover_+%' : 'local_flask_life_to_recover_+%';
  const less = flask.kind === 'life' ? sum(totals, 'local_flask_life_to_recover_+%_final') : 0;
  const amount = (1 + sum(totals, 'local_flask_amount_to_recover_+%', resource) / 100) * (1 + less / 100);
  // The part a mod recovers at once is no part of the recovery over time.
  const instant = Math.min(sum(totals, 'local_flask_recovery_amount_%_to_recover_instantly') + 100 * sum(totals, 'local_flask_recovers_instantly'), 100);

  return {
    // An Ultimate Life Flask's 920 x 1.2 x 1.96 = 2163.84 is 2164 in the game.
    recovery: round(flask.recovery * (1 + quality / 100) * amount * (1 - instant / 100)),
    duration: flask.kind === 'charm'
      ? round(seconds * (1 + (sum(totals, 'local_charm_duration_+%') + quality) / 100) * durationMore, 1)
      : round((seconds * (1 + sum(totals, 'local_flask_duration_+%') / 100) / (1 + sum(totals, 'local_flask_recovery_speed_+%') / 100)) * durationMore, 1),
    chargesUsed: Math.floor(flask.chargesUsed * (1 + sum(totals, 'local_charges_used_+%') / 100)),
    chargesMax: Math.floor(flask.chargesMax * (1 + sum(totals, 'local_max_charges_+%') / 100)),
  };
}

const value = (item: number, base: number): ItemValue => ({ value: item, modified: item !== base });

/** The flask's or the charm's properties, `null` on any other item; `base` holds the implicits' stats alone. */
export function flaskProperties(item: TooltipItem, totals: Totals, base: Totals, quality: number): ItemFlaskProperties | null {
  if (!item.flask) {
    return null;
  }

  const own = values(item.flask, totals, quality);
  const plain = values(item.flask, base, 0);

  return {
    kind: item.flask.kind,
    recovery: item.flask.kind === 'charm' ? null : value(own.recovery, plain.recovery),
    duration: value(own.duration, plain.duration),
    constant: sum(totals, 'local_flask_always_drinking') !== 0,
    chargesUsed: value(own.chargesUsed, plain.chargesUsed),
    chargesMax: value(own.chargesMax, plain.chargesMax),
  };
}
