/** The passives an item's lines name: the notables an amulet is instilled with, the keystone of a jewel's mod. */

import { renderBlock } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';

import { TOOLTIP_COLOURS } from './colours.js';
import type { ItemMod } from './itemMods.js';
import { markupInline, passiveLink } from './markup.js';
import type { ItemTooltipInput, Line, TooltipData } from './types.js';

/** What a line shows for a passive's skill id. */
export type PassiveName = (skill: number) => string;

/**
 * Names a passive in a line, a link to it. The game's text has its skill id for a number, which its client fills with the
 * name.
 *
 * @throws for a passive `passives` does not have.
 */
export function passiveNames(passives: ItemTooltipInput['passives']): PassiveName {
  return (skill) => {
    if (passives === undefined || !Object.hasOwn(passives, skill)) {
      throw new Error(`no passive ${skill}, which the item names: give tree-core's nodes and jewelPassives as passives`);
    }

    return passiveLink(skill, passives[skill]!.name);
  };
}

/** The skill ids of the passives a mod's lines name at the values given. */
export function passivesNamed(index: StatIndex, stats: readonly string[], values: readonly number[]): number[] {
  const named: number[] = [];

  renderBlock(index, [...stats], [...values], {
    passiveName: (skill) => {
      named.push(skill);

      return '';
    },
  });

  return named;
}

/**
 * The line of one instilled notable ("Allocates Doomsayer"), none for a mod given no value.
 *
 * @throws without descriptions or a line of theirs for it, and as {@link passiveNames}.
 */
export function instilledLine({ id, mod, given }: ItemMod, index: StatIndex | null, passiveName: PassiveName, data: TooltipData): Line[] {
  // Its one roll is 0 to 0, so it has a value without one given: that 0, which names no notable.
  const skill = given![0]!;

  if (skill === 0) {
    return [];
  }

  if (index === null) {
    throw new Error(`mod "${id}" has values, and the input has no descriptions to render them`);
  }

  const line = renderBlock(index, [mod.rolls[0]!.stat], [skill], { markup: true, passiveName }).lines[0];

  if (line === undefined) {
    throw new Error(`mod "${id}" names a notable, and the descriptions have no line for it`);
  }

  return [markupInline(line, TOOLTIP_COLOURS.itemEnchants, data)];
}
