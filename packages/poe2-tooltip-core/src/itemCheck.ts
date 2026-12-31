/**
 * The one check of what an app says is on an item: its mods and the skills it grants, held to the game's data. What
 * fails is taken out of the input, so the tooltip is drawn from what passed, and listed with the reason.
 */

import { TooltipInputError } from './problems.js';
import type { TooltipProblem } from './problems.js';
import type { ItemTooltipInput, TooltipGrantedItemSkill, TooltipItemGrantedSkill, TooltipItemMod, TooltipMod, TooltipSkillGem } from './types.js';

/** What the check reads of an item's input. */
export type ItemCheckInput = Pick<ItemTooltipInput, 'item' | 'mods' | 'implicits' | 'explicits' | 'enchants' | 'grantedSkills' | 'gems' | 'rarity' | 'showProblems'>;

/** What the "Grants Skill" lines show of the problems: nothing, unless the input has `showProblems`. */
export interface SkillNotes {
  /** The skills marked as not certain. */
  uncertain: ReadonlySet<TooltipItemGrantedSkill>;
  /** A line in place of each skill left out. */
  placeholders: readonly string[];
}

/** An item's input with what failed taken out. */
export interface CheckedItem<I> {
  input: I;
  problems: TooltipProblem[];
  skillNotes: SkillNotes;
}

/** What follows a line that is not certain. */
export const UNCERTAIN_MARK = ' (!)';

/** The placeholder of what has no id. */
const NO_ID = 'missing id';

const MOD_KINDS = ['implicits', 'explicits', 'enchants'] as const;

/** An id of the input as a placeholder writes it: without the signs of the game's markup, which it is not. */
const shownId = (id: string): string => String(id).replace(/[[\]{}<>|]/g, '');

/** A record's entry, own keys only: an id like "constructor" must not find the object's prototype. */
const own = <T>(record: Readonly<Record<string, T>> | undefined, id: string): T | undefined => (record !== undefined && Object.hasOwn(record, id) ? record[id] : undefined);

/** Why a mod of the input cannot be read: not in the data, or given another number of values or ranges than it has rolls. */
export type ModFault = { code: 'unknown-id' } | { code: 'wrong-values'; field: 'values' | 'ranges'; given: number; rolls: number };

/** {@link ModFault} of a mod, `null` for one that can be read. */
export function modFault(mods: ItemTooltipInput['mods'], { id, values, ranges }: { id: string; values?: readonly unknown[]; ranges?: readonly unknown[] }): ModFault | null {
  const mod = own(mods, id);

  if (mod === undefined) {
    return { code: 'unknown-id' };
  }

  for (const [field, given] of [['values', values], ['ranges', ranges]] as const) {
    if (given !== undefined && given.length !== mod.rolls.length) {
      return { code: 'wrong-values', field, given: given.length, rolls: mod.rolls.length };
    }
  }

  return null;
}

/** A gem's skill as the item's base grants it, else as a mod on it does, else as gem-extractor has it (`gems`), named by its skill. */
export function skillOf(
  { item, gems }: Pick<ItemTooltipInput, 'item' | 'gems'>,
  mods: readonly TooltipMod[],
  gem: string,
): { skill: TooltipSkillGem & Partial<TooltipGrantedItemSkill>; onItem: boolean } | null {
  const granted = [...(item.grantedSkills ?? []), ...mods.flatMap((mod) => mod.grantedSkills ?? [])].find((skill) => skill.gem === gem);

  if (granted !== undefined) {
    return { skill: granted, onItem: true };
  }

  const known = own(gems, gem);

  return known === undefined ? null : { skill: { ...known, name: known.skillName ?? known.name }, onItem: false };
}

/** What the check makes of one entry: what is kept of it, what is wrong with it, and what a line says of that. */
interface Checked<T> {
  kept?: T;
  problems: TooltipProblem[];
  uncertain?: true;
  placeholder?: string;
}

function checkMod(entry: TooltipItemMod, path: string, mods: ItemTooltipInput['mods'], unique: boolean): Checked<TooltipItemMod> {
  const mod: { id?: string; values?: readonly number[]; ranges?: readonly unknown[]; text?: string } = typeof entry === 'string' ? { id: entry } : entry;
  const { id } = mod;

  if (id === undefined) {
    // The data does not have every mod of a unique: such a line is of its definition.
    return unique && mod.text !== undefined
      ? { kept: entry, problems: [{ severity: 'warning', code: 'unverified-mod', path }], uncertain: true }
      : { problems: [{ severity: 'error', code: 'missing-id', path }], placeholder: `Invalid mod: ${NO_ID}` };
  }

  const fault = modFault(mods, { ...mod, id });

  if (fault === null) {
    return { kept: entry, problems: [] };
  }

  return fault.code === 'unknown-id'
    ? { problems: [{ severity: 'error', code: 'unknown-id', path, id }], placeholder: `Unknown mod: ${shownId(id)}` }
    : {
      problems: [{ severity: 'error', code: 'wrong-values', path: `${path}.${fault.field}`, id, value: fault.given, min: fault.rolls, max: fault.rolls }],
      placeholder: `Invalid mod: ${shownId(id)}`,
    };
}

function checkSkill(entry: TooltipItemGrantedSkill, path: string, input: ItemCheckInput, mods: readonly TooltipMod[]): Checked<TooltipItemGrantedSkill> {
  // An app without types may leave it out.
  const { gem } = entry as Partial<TooltipItemGrantedSkill>;

  if (gem === undefined) {
    return { problems: [{ severity: 'error', code: 'missing-id', path }], placeholder: `Invalid skill: ${NO_ID}` };
  }

  const found = skillOf(input, mods, gem);
  const placeholder = `Invalid skill: ${shownId(gem)}`;

  if (found === null) {
    return { problems: [{ severity: 'error', code: 'unknown-id', path: `${path}.gem`, id: gem }], placeholder };
  }

  const { minLevel: min = 1, maxLevel: max } = found.skill;
  const past = (['level', 'maxLevel'] as const).flatMap((field): TooltipProblem[] => {
    const value = entry[field];

    return value === undefined || (Number.isInteger(value) && value >= min && value <= max)
      ? []
      : [{ severity: 'error', code: 'out-of-range', path: `${path}.${field}`, id: gem, value, min, max }];
  });

  if (past.length > 0) {
    // The item does grant it: only its level is not known, so it shows over its gem's.
    return found.onItem ? { kept: { gem }, problems: past, uncertain: true } : { problems: past, placeholder };
  }

  return found.onItem
    ? { kept: entry, problems: [] }
    : { kept: entry, problems: [{ severity: 'warning', code: 'unverified-skill', path, id: gem }], uncertain: true };
}

/**
 * An item's input held to the game's data. A mod or a skill that fails is taken out, and with `showProblems` has a
 * placeholder in its place; one that is not certain stays, and with it is marked.
 *
 * @throws {TooltipInputError} without an item.
 */
export function checkItem<I extends ItemCheckInput>(input: I): CheckedItem<I> {
  // An app without types may leave it out.
  if ((input.item as ItemTooltipInput['item'] | undefined) === undefined) {
    throw new TooltipInputError('no item to build a tooltip of', [{ severity: 'error', code: 'missing-item', path: 'item' }]);
  }

  const { item, mods, rarity = item.rarity, showProblems = false } = input;
  const problems: TooltipProblem[] = [];
  const kept: Partial<Record<(typeof MOD_KINDS)[number], TooltipItemMod[]>> = {};

  for (const kind of MOD_KINDS) {
    const base = kind === 'implicits' && input.implicits === undefined;
    const checked = (base ? item.implicits ?? [] : input[kind] ?? []).map((entry, i) => checkMod(entry, `${base ? 'item.' : ''}${kind}[${i}]`, mods, rarity === 'unique'));

    problems.push(...checked.flatMap((entry) => entry.problems));
    kept[kind] = checked.flatMap((entry): TooltipItemMod[] => {
      if (entry.kept === undefined) {
        return showProblems ? [{ text: entry.placeholder! }] : [];
      }

      // Only a line of text is not certain here.
      return [showProblems && entry.uncertain ? { text: `${(entry.kept as { text: string }).text}${UNCERTAIN_MARK}` } : entry.kept];
    });
  }

  const onItem = MOD_KINDS.flatMap((kind) => kept[kind]!).flatMap((entry) => (typeof entry === 'string' ? [mods[entry]!] : 'id' in entry ? [mods[entry.id]!] : []));
  const skills = (input.grantedSkills ?? []).map((entry, i) => checkSkill(entry, `grantedSkills[${i}]`, input, onItem));

  problems.push(...skills.flatMap((entry) => entry.problems));

  return {
    input: { ...input, ...kept, ...(input.grantedSkills !== undefined && { grantedSkills: skills.flatMap((entry) => entry.kept ?? []) }) },
    problems,
    skillNotes: {
      uncertain: new Set(showProblems ? skills.flatMap((entry) => (entry.uncertain ? entry.kept! : [])) : []),
      placeholders: showProblems ? skills.flatMap((entry) => entry.placeholder ?? []) : [],
    },
  };
}
