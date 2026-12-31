/**
 * An item's "Grants Skill" lines, as its tooltip draws them above its implicits: for the tooltip, and for an app
 * that lists an item's lines elsewhere (an editor, a text preview).
 */

import { TOOLTIP_COLOURS } from './colours.js';
import { checkItem, skillOf, UNCERTAIN_MARK } from './itemCheck.js';
import type { ItemCheckInput, CheckNotes } from './itemCheck.js';
import { itemMods } from './itemMods.js';
import type { ItemMod } from './itemMods.js';
import { markupInline } from './markup.js';
import { resolveItem } from './resolvedItem.js';
import type { ByIds } from './resolvedItem.js';
import { clientString } from './strings.js';
import type { Line, Span, TooltipData, TooltipItem, TooltipItemGrantedSkill, TooltipSkillGem } from './types.js';

/** What {@link itemSkillLines} reads of an item's tooltip input. */
export type ItemSkillLinesInput = ByIds<ItemCheckInput>;

/**
 * The skills a base shows of those it grants (item-extractor's `grantedSkills`): those of its implicits but one granted
 * only in the off hand (a one hand sword's Parry, which the game's tooltip leaves out), and its one inherent skill; a
 * base that lists several inherent ones (Lament Amulet) grants one of them, which no table says, and shows none.
 */
export function baseSkills(item: Pick<TooltipItem, 'grantedSkills'>): TooltipItemGrantedSkill[] {
  const base = item.grantedSkills ?? [];
  const inherent = base.filter((skill) => skill.source !== 'implicit');

  return base
    .filter((skill) => (skill.source === 'implicit' && !skill.offHandOnly) || (skill.source !== 'implicit' && inherent.length === 1))
    .map(({ gem }) => ({ gem }));
}

/** Whether a skill has one level alone: the game names it without one ("Grants Skill: Pinnacle of Power" on Adonia's Ego). */
function hasOneLevel({ minLevel = 1, maxLevel }: TooltipSkillGem): boolean {
  return minLevel === maxLevel;
}

/** {@link itemSkillLines} of an input {@link checkItem} has passed, its mods looked up already. */
export function skillLines(input: ItemCheckInput, mods: readonly ItemMod[], { uncertainSkills, skills }: CheckNotes, data: TooltipData): Line[] {
  const onItem = mods.map(({ mod }) => mod);
  const given: readonly TooltipItemGrantedSkill[] = input.grantedSkills ?? baseSkills(input.item);
  const named = new Set(given.map(({ gem }) => gem));
  const fromMods = new Set(onItem.flatMap((mod) => (mod.grantedSkills ?? []).map(({ gem }) => gem)));
  const modSkills = [...fromMods].filter((gem) => !named.has(gem)).map((gem): TooltipItemGrantedSkill => ({ gem }));
  const plain = (text: string): Span => ({ text, colour: TOOLTIP_COLOURS.itemMods });

  const lines = [...given, ...modSkills].map((entry): Line => {
    const { gem, level, maxLevel } = entry;
    // The check left no skill nothing knows, and the rest are the base's own and the mods'.
    const { skill } = skillOf(input, onItem, gem)!;
    // A level, a levelled skill's range, or none for a base's implicit one and a skill of one level.
    const range = skill.source !== 'implicit' ? `(${skill.minLevel ?? 1}-${skill.maxLevel})` : undefined;
    const shown = hasOneLevel(skill) ? undefined : level !== undefined ? String(level) : range;
    // The game words a skill with a highest level of the item's apart: "Level 12 Chaos Bolt (Max Level 17)".
    const text = shown === undefined
      ? clientString('grantedSkillNoLevel', data, skill.name)
      : maxLevel !== undefined
        ? clientString('grantedSkillNoLevel', data, clientString('grantedSkillMaxLevel', data, skill.name, shown, String(maxLevel)))
        : clientString('grantedSkill', data, skill.name, shown);
    const icon: Span[] = skill.icon ? [{ ...plain(''), image: skill.icon }, plain(' ')] : [];
    // The underlined skill, as the game shows its gem's tooltip on it: the gem it names, at the item's level if known.
    const link = { key: gem, ...(level !== undefined && { level }) };
    const spans = markupInline(text, TOOLTIP_COLOURS.itemMods, data).map((span) => (span.underline ? { ...span, gem: link } : span));

    return [...icon, ...spans, ...(uncertainSkills.has(entry) ? [plain(UNCERTAIN_MARK)] : [])];
  });

  return [...lines, ...skills.map((text) => [plain(text)])];
}

/**
 * "Grants Skill: Level 5 Skeletal Warrior Minion", the skill's icon before it, one line per skill the item grants, as
 * its tooltip draws them: the ones `grantedSkills` gives, else the base's ({@link baseSkills}), an inherent skill
 * over its level range; then the skills of its mods (mod-extractor's `grantedSkills`), over their level range, each
 * once, but those `grantedSkills` names. A mod that writes a line of its own too ("Grants Skill: Unleash", a Conqueror's)
 * has it among the mods' lines, as in the game. A skill neither the base nor a mod knows is named from `gems`.
 *
 * What the tooltip leaves out has no line here either, and with `showProblems` its placeholder: `checkTooltip` says why.
 *
 * @throws {TooltipInputError} without an item, or for a game text the data lacks.
 */
export function itemSkillLines(input: ItemSkillLinesInput, data: TooltipData): Line[] {
  const checked = checkItem(resolveItem(input));
  const { implicits, explicits, enchants } = itemMods(checked.input);

  return skillLines(checked.input, [...implicits, ...explicits, ...enchants], checked.notes, data);
}
