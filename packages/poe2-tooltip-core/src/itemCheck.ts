/**
 * The one check of what an app says is on an item: its mods and the skills it grants, held to the game's data. What
 * fails is taken out of the input, so the tooltip is drawn from what passed, and listed with the reason.
 */

import { statIndexOf, statValueNames } from '@poe2-toolkit/ggpk/stat-descriptions';
import { qualityLimitOf, sanctifiedRange } from '@poe2-toolkit/item-core';
import { enchantmentKind } from '@poe2-toolkit/mod-extractor/rolls';

import { slotStats } from './augmentTooltip.js';
import { own } from './own.js';
import type { TooltipProblem } from './problems.js';
import type { ResolvedItemInput } from './resolvedItem.js';
import { socketedOf } from './socketed.js';
import type { TooltipGrantedItemSkill, TooltipItemAugment, TooltipItemGrantedSkill, TooltipItemMod, TooltipMod, TooltipSkillGem, TooltipTextMod } from './types.js';

/** What the check reads of an item's input. */
export type ItemCheckInput = Pick<
  ResolvedItemInput,
  'item' | 'mods' | 'implicits' | 'explicits' | 'enchants' | 'grantedSkills' | 'gems' | 'rarity' | 'showProblems' | 'corrupted' | 'twiceCorrupted' | 'sanctified' | 'quality' | 'augments' | 'augmentData' | 'augmentSlots' | 'passives' | 'descriptions'
>;

/** A mod that passed, `uncertain` where its lines are to be marked so. */
export type CheckedMod = Exclude<TooltipItemMod, string | TooltipTextMod> & { uncertain?: true };

/** A line of text that passed: `placeholder` for the check's own, in place of a mod left out. */
export type CheckedText = TooltipTextMod & { placeholder?: true };

/** Whether an entry is a line of text: one with an id is that mod, whatever text an app without types gives beside it. */
export const isText = (entry: TooltipItemMod): entry is TooltipTextMod => typeof entry !== 'string' && entry.id === undefined;

/** What the tooltip shows of the problems beside the mods: nothing, unless the input has `showProblems`. */
export interface CheckNotes {
  /** The skills marked as not certain. */
  uncertainSkills: ReadonlySet<TooltipItemGrantedSkill>;
  /** A line in place of each skill left out. */
  skills: readonly string[];
  /** A line in place of each augment left out. */
  augments: readonly string[];
  /** The line in place of a quality left out. */
  quality: readonly string[];
}

/** An item's input with what failed taken out. */
export interface CheckedItem<I> {
  input: I;
  problems: TooltipProblem[];
  notes: CheckNotes;
}

/** What follows a line that is not certain. */
export const UNCERTAIN_MARK = ' (!)';

/** The placeholder of what has no id. */
const NO_ID = 'missing id';

const MOD_KINDS = ['implicits', 'explicits', 'enchants'] as const;

/** An id of the input as a placeholder writes it: without the signs of the game's markup, which it is not. */
export const shownId = (id: string): string => String(id).replace(/[[\]{}<>|]/g, '');

/** Why a mod of the input cannot be read: not in the data, or given another number of values or ranges than it has rolls. */
export type ModFault = { code: 'unknown-id' } | { code: 'wrong-values'; field: 'values' | 'ranges'; given: number; rolls: number };

/** {@link ModFault} of a mod, `null` for one that can be read. */
export function modFault(mods: ResolvedItemInput['mods'], { id, values, ranges }: { id: string; values?: readonly unknown[]; ranges?: readonly unknown[] }): ModFault | null {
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
  { item, gems }: Pick<ResolvedItemInput, 'item' | 'gems'>,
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

/** What the values of an item's mods are held to beside their rolls. */
interface ValueRules {
  unique: boolean;
  corrupted: boolean;
  sanctified: boolean;
  /** Whether the value of a stat stands for a name. */
  isNamed: (stat: string, value: number) => boolean;
}

/**
 * The values of a mod past its rolls, or past the ranges a unique has of it. Sanctifying takes them to 78% to 122%, and
 * so does a corruption those of a unique: no text of the game says it, but each of the 209 such values seen on players'
 * items fits (#156). Any other on a unique or a corrupted item may still be real, one from before the game changed the
 * roll; on another item it is not. One that names a passive is held to `passives` instead, where the input has them; one that
 * stands for a name (Mageblood's legacy, the skill of a Prism of Belief) may be any the descriptions have a name of.
 */
function valueProblems(path: string, { id, values = [], ranges }: { id: string; values?: readonly number[]; ranges?: readonly (readonly [number, number])[] }, mod: TooltipMod, { unique, corrupted, sanctified, isNamed }: ValueRules, passives: ItemCheckInput['passives']): TooltipProblem[] {
  // A passive's skill id is no amount: the roll of an instilled notable is 0 to 0.
  const instilled = enchantmentKind(id, mod) === 'instilled';

  return values.flatMap((value, i): TooltipProblem[] => {
    const roll = mod.rolls[i]!;
    const [one, other] = ranges?.[i] ?? [roll.min, roll.max];
    const range: [number, number] = [Math.min(one, other), Math.max(one, other)];
    const names = instilled || roll.passive === true;
    const within = ([min, max]: readonly [number, number]): boolean => value >= min && value <= max;

    // 0 is none picked yet, a notable or a keystone (item-core's `newUnique` leaves it so): it has no line.
    if (names && Number.isFinite(value) && passives !== undefined && !Object.hasOwn(passives, value) && value !== 0) {
      return [{ severity: 'error', code: 'unknown-id', path: `${path}.values[${i}]`, id: String(value) }];
    }

    if (Number.isFinite(value) && (names || isNamed(roll.stat, value) || within(range) || ((sanctified || (corrupted && unique)) && within(sanctifiedRange(range))))) {
      return [];
    }

    const severity = Number.isFinite(value) && (unique || corrupted) ? 'warning' : 'error';

    return [{ severity, code: 'out-of-range', path: `${path}.values[${i}]`, id, value, min: range[0], max: range[1] }];
  });
}

/** A line of text: shown on any item, marked as no known modifier. A tier that is none is left out of it. */
function checkText({ tier, ...entry }: Partial<TooltipTextMod>, path: string): Checked<TooltipItemMod> {
  if (entry.text === undefined) {
    return { problems: [{ severity: 'error', code: 'missing-id', path }], placeholder: `Invalid mod: ${NO_ID}` };
  }

  const isTier = tier === undefined || (Number.isInteger(tier) && tier >= 1);

  return {
    kept: { ...entry, ...(isTier && tier !== undefined && { tier }) } as TooltipTextMod,
    problems: [
      { severity: 'warning', code: 'unverified-mod', path },
      ...(isTier ? [] : [{ severity: 'error', code: 'out-of-range', path: `${path}.tier`, value: tier, min: 1 } as const]),
    ],
  };
}

function checkMod(entry: TooltipItemMod, path: string, { mods, passives }: Pick<ItemCheckInput, 'mods' | 'passives'>, rules: ValueRules): Checked<TooltipItemMod> {
  const mod: { id?: string; values?: readonly number[]; ranges?: readonly (readonly [number, number])[] } = typeof entry === 'string' ? { id: entry } : entry;
  const { id } = mod;

  if (id === undefined) {
    return checkText(entry as Partial<TooltipTextMod>, path);
  }

  const fault = modFault(mods, { ...mod, id });

  if (fault === null) {
    const problems = valueProblems(path, { ...mod, id }, mods[id]!, rules, passives);

    return problems.some(({ severity }) => severity === 'error')
      ? { problems, placeholder: `Invalid mod: ${shownId(id)}` }
      : { kept: entry, problems, ...(problems.length > 0 && { uncertain: true }) };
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

/** A mod marked as not certain, for its lines. */
function markUncertain(entry: TooltipItemMod): TooltipItemMod {
  // Its values are what is not certain, so it is no name alone.
  const marked: CheckedMod = { ...(entry as CheckedMod), uncertain: true };

  return marked;
}

/** An augment of the input: one the data has. Whether it goes in the item's socket is item-core's to say (`socketProblem`). */
function checkAugment(entry: TooltipItemAugment, path: string, augmentData: ResolvedItemInput['augmentData']): Checked<TooltipItemAugment> {
  // An app without types may leave it out.
  const { id } = entry as Partial<TooltipItemAugment>;

  if (id === undefined) {
    return { problems: [{ severity: 'error', code: 'missing-id', path }], placeholder: `Invalid augment: ${NO_ID}` };
  }

  return own(augmentData, id) === undefined
    ? { problems: [{ severity: 'error', code: 'unknown-id', path: `${path}.id`, id }], placeholder: `Unknown augment: ${shownId(id)}` }
    : { kept: entry, problems: [] };
}

/** The quality past what the item takes: by its base, its mods and its augments; not held to a limit where the data has none of its base. */
function qualityProblem(input: ItemCheckInput, onItem: readonly { mod: TooltipMod; values: readonly number[] | undefined }[], corrupted: boolean): TooltipProblem | null {
  const { item, quality = 0 } = input;
  const known = (item.maxQuality ?? item.qualityCap ?? null) !== null;
  const own = onItem.flatMap(({ mod, values }) => mod.rolls.map(({ stat, max }, i) => ({ stat, value: values?.[i] ?? max })));
  // The augments' own values, as item-core's `qualityLimit` has them: nothing raises them here. One whose slots nothing
  // says counts with those of every slot, so no quality the item may have is refused.
  const limit = known
    ? qualityLimitOf(item, [...own, ...socketedOf(input).flatMap(({ augment, slots }) => slotStats(augment.effectStats ?? [], slots))], corrupted)
    : Infinity;

  return Number.isInteger(quality) && quality >= 0 && quality <= limit
    ? null
    : { severity: 'error', code: 'out-of-range', path: 'quality', value: quality, min: 0, ...(known && { max: limit }) };
}

/**
 * An item's input held to the game's data. A mod or a skill that fails is taken out, and with `showProblems` has a
 * placeholder in its place; one that is not certain stays, and with it is marked.
 */
export function checkItem<I extends ItemCheckInput>(input: I): CheckedItem<I> {
  const { item, mods, rarity = item.rarity, showProblems = false } = input;
  const corrupted = input.corrupted === true || input.twiceCorrupted === true;
  const index = input.descriptions === undefined ? null : statIndexOf(input.descriptions);
  const isNamed = (stat: string, value: number): boolean => index !== null && own(statValueNames(index, stat) ?? {}, String(value)) !== undefined;
  const rules: ValueRules = { unique: rarity === 'unique', corrupted, sanctified: input.sanctified === true, isNamed };
  const problems: TooltipProblem[] = [];
  const kept: Partial<Record<(typeof MOD_KINDS)[number], TooltipItemMod[]>> = {};

  for (const kind of MOD_KINDS) {
    const base = kind === 'implicits' && input.implicits === undefined;
    const checked = (base ? item.implicits ?? [] : input[kind] ?? []).map((entry, i) => checkMod(entry, `${base ? 'item.' : ''}${kind}[${i}]`, input, rules));

    problems.push(...checked.flatMap((entry) => entry.problems));
    kept[kind] = checked.flatMap((entry): TooltipItemMod[] => {
      if (entry.kept === undefined) {
        const placeholder: CheckedText = { text: entry.placeholder!, placeholder: true };

        return showProblems ? [placeholder] : [];
      }

      return [showProblems && entry.uncertain ? markUncertain(entry.kept) : entry.kept];
    });
  }

  const onItem = MOD_KINDS.flatMap((kind) => kept[kind]!).flatMap((entry) => (typeof entry === 'string' ? [{ mod: mods[entry]!, values: undefined }] : isText(entry) ? [] : [{ mod: mods[entry.id]!, values: entry.values }]));
  const itsMods = onItem.map(({ mod }) => mod);
  const skills = (input.grantedSkills ?? []).map((entry, i) => checkSkill(entry, `grantedSkills[${i}]`, input, itsMods));
  const augments = (input.augments ?? []).map((entry, i) => checkAugment(entry, `augments[${i}]`, input.augmentData));
  const known = { ...input, ...(input.augments !== undefined && { augments: augments.flatMap((entry) => entry.kept ?? []) }) };
  const quality = qualityProblem(known, onItem, corrupted);

  problems.push(...skills.flatMap((entry) => entry.problems), ...augments.flatMap((entry) => entry.problems), ...(quality === null ? [] : [quality]));

  return {
    input: { ...known, ...kept, ...(quality !== null && { quality: 0 }), ...(input.grantedSkills !== undefined && { grantedSkills: skills.flatMap((entry) => entry.kept ?? []) }) },
    problems,
    notes: {
      uncertainSkills: new Set(showProblems ? skills.flatMap((entry) => (entry.uncertain ? entry.kept! : [])) : []),
      skills: showProblems ? skills.flatMap((entry) => entry.placeholder ?? []) : [],
      augments: showProblems ? augments.flatMap((entry) => entry.placeholder ?? []) : [],
      quality: showProblems && quality !== null ? ['Invalid quality'] : [],
    },
  };
}
