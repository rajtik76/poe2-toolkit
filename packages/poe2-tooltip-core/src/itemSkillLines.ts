/**
 * An item's "Grants Skill" lines, as its tooltip draws them in a section of their own: for the tooltip, and for an app
 * that lists an item's lines elsewhere (an editor, a text preview).
 */

import { TOOLTIP_COLOURS } from './colours.js';
import { itemMods } from './itemMods.js';
import type { ItemMod } from './itemMods.js';
import { markupInline } from './markup.js';
import { clientString } from './strings.js';
import type { ItemTooltipInput, Line, Span, TooltipData, TooltipGrantedItemSkill, TooltipItem, TooltipItemGrantedSkill, TooltipSkillGem } from './types.js';

/** What {@link itemSkillLines} reads of an item's tooltip input. */
export type ItemSkillLinesInput = Pick<ItemTooltipInput, 'item' | 'mods' | 'implicits' | 'explicits' | 'enchants' | 'grantedSkills' | 'gems'>;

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

/** A skill gem named by its skill, as an item's "Grants Skill" line names it, else by the gem. */
function bySkillName({ name, skillName, icon, maxLevel, minLevel }: TooltipSkillGem): TooltipSkillGem {
  return { name: skillName ?? name, icon, maxLevel, ...(minLevel !== undefined && { minLevel }) };
}

/** Whether a skill has one level alone: the game names it without one ("Grants Skill: Pinnacle of Power" on Adonia's Ego). */
function hasOneLevel({ minLevel = 1, maxLevel }: TooltipSkillGem): boolean {
  return minLevel === maxLevel;
}

/** {@link itemSkillLines} of the item's mods, looked up already. */
export function skillLines(input: ItemSkillLinesInput, mods: readonly ItemMod[], data: TooltipData): Line[] {
  const base = input.item.grantedSkills ?? [];
  const fromMods = mods.flatMap(({ mod }) => mod.grantedSkills ?? []);
  const given: readonly TooltipItemGrantedSkill[] = input.grantedSkills ?? baseSkills(input.item);
  const named = new Set(given.map(({ gem }) => gem));
  // A mod that writes the skill's line itself ("Grants Skill: Unleash", a Conqueror's) shows it once, its own.
  const shown = (name: string): string => markupInline(clientString('grantedSkillNoLevel', data, name), TOOLTIP_COLOURS.itemMods, data).map((span) => span.text).join('');
  const unwritten = mods.flatMap(({ mod }) => (mod.grantedSkills ?? []).filter((skill) => !mod.stats.includes(shown(skill.name))));
  const modSkills = [...new Set(unwritten.map(({ gem }) => gem))].filter((gem) => !named.has(gem)).map((gem): TooltipItemGrantedSkill => ({ gem }));
  // A gem's skill as the base grants it, else as a mod does, else as gem-extractor has it.
  const known = (gem: string): (TooltipSkillGem & Partial<TooltipGrantedItemSkill>) | undefined =>
    base.find((candidate) => candidate.gem === gem) ??
    fromMods.find((candidate) => candidate.gem === gem) ??
    (input.gems !== undefined && Object.hasOwn(input.gems, gem) ? bySkillName(input.gems[gem]!) : undefined);

  return [...given, ...modSkills].flatMap(({ gem, name, level, maxLevel }) => {
    const skill = gem === undefined ? undefined : known(gem);
    const shownName = skill?.name ?? name;

    if (shownName === undefined) {
      return [];
    }

    // A level, a levelled skill's range, or none for a base's implicit one, a skill of one level or one known by its name alone.
    const range = skill && skill.source !== 'implicit' ? `(${skill.minLevel ?? 1}-${skill.maxLevel})` : undefined;
    const shown = skill && hasOneLevel(skill) ? undefined : level !== undefined ? String(level) : range;
    // The game words a skill with a highest level of the item's apart: "Level 12 Chaos Bolt (Max Level 17)".
    const text = shown === undefined
      ? clientString('grantedSkillNoLevel', data, shownName)
      : maxLevel !== undefined
        ? clientString('grantedSkillNoLevel', data, clientString('grantedSkillMaxLevel', data, shownName, shown, String(maxLevel)))
        : clientString('grantedSkill', data, shownName, shown);
    const icon: Span[] = skill?.icon ? [{ text: '', colour: TOOLTIP_COLOURS.itemMods, image: skill.icon }, { text: ' ', colour: TOOLTIP_COLOURS.itemMods }] : [];
    // The underlined skill, as the game shows its gem's tooltip on it: the gem it names, at the item's level if known.
    const link = gem === undefined ? undefined : { key: gem, ...(level !== undefined && { level }) };
    const spans = markupInline(text, TOOLTIP_COLOURS.itemMods, data).map((span) => (span.underline && link ? { ...span, gem: link } : span));

    return [[...icon, ...spans]];
  });
}

/**
 * "Grants Skill: Level 5 Skeletal Warrior Minion", the skill's icon before it, one line per skill the item grants, as
 * its tooltip draws them: the ones `grantedSkills` gives, else the base's ({@link baseSkills}), an inherent skill
 * over its level range; then the skills of its mods (mod-extractor's `grantedSkills`), over their level range, each
 * once, but those `grantedSkills` names and those a mod writes the line of itself ("Grants Skill: Unleash"). A skill
 * neither the base nor a mod knows is named from `gems`; one none of them knows has no line.
 *
 * @throws as `itemTooltip` does, for a mod not in `mods`, or a game text the data lacks.
 */
export function itemSkillLines(input: ItemSkillLinesInput, data: TooltipData): Line[] {
  const { implicits, explicits, enchants } = itemMods(input);

  return skillLines(input, [...implicits, ...explicits, ...enchants], data);
}
