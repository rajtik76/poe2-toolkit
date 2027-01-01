/**
 * Which skills a support can support. The game decides it from skill types (`ActiveSkillType`): a skill has a list of
 * them, a support a rule over them. The match follows Path of Building's `calcLib.canGrantedEffectSupportActiveSkill`
 * and `calcLib.doesTypeExpressionMatch` (`src/Modules/CalcTools.lua`), and the panel the game's support tooltip shows
 * since 1.0.0.4 ("Supportable Skills" / "Unsupportable Skills") agrees with it. Nothing node-only: it is also exported
 * alone as `@poe2-toolkit/gem-extractor/skill-types`, for a page.
 */

/** The skill types of a skill that is not a support. */
export interface SkillTypes {
  /**
   * `ActiveSkills.ActiveSkillTypes` as their `ActiveSkillType.Id`: "Attack", "Hit", "Projectile". A type whose row has no
   * id is `#<row index>`, as in `SupportRule`, so the two still match.
   */
  types: string[];
  /** `ActiveSkills.MinionActiveSkillTypes`: the types of the minions the skill makes, empty for most skills. */
  minionTypes: string[];
  /** `GrantedEffects.CannotBeSupported`: no support applies to the skill. */
  cannotBeSupported: boolean;
}

/** The rule a support applies to the skill it is socketed into. */
export interface SupportRule {
  /**
   * `GrantedEffects.AllowedActiveSkillTypes`: the types the skill needs, as the game writes them, a postfix expression
   * where `AND`, `OR` and `NOT` act on the values before them (`["Attack", "Spell", "OR"]`). Plain types side by side
   * mean any of them. Empty: any skill.
   */
  requires: string[];
  /** `GrantedEffects.ExcludedActiveSkillTypes`: a skill these match is not supported. The same form as `requires`. */
  excludes: string[];
  /** `GrantedEffects.AddedActiveSkillTypes`: types the support gives the skill it supports. */
  adds: string[];
  /** `GrantedEffects.AddedMinionActiveSkillTypes`: types it gives the skill's minions. */
  addsMinion: string[];
  /** `GrantedEffects.SupportsGemsOnly`: only a skill from a gem, not one an item grants. */
  gemsOnly: boolean;
  /** `GrantedEffects.IgnoreMinionTypes`: `requires` reads the skill's own types only, not its minions'. */
  ignoreMinionTypes: boolean;
}

export interface SupportOptions {
  /** The skill comes from an item, not a gem: a support with `gemsOnly` does not apply. */
  fromItem?: boolean;
}

const OPERATORS = new Set(['AND', 'OR', 'NOT']);

/**
 * Evaluates a skill type expression (`SupportRule.requires` or `excludes`) against a skill's types: true when any value
 * left on the stack holds. An empty expression matches nothing.
 */
export function typeExpressionMatches(expression: readonly string[], types: readonly string[], minionTypes: readonly string[] = []): boolean {
  const stack: boolean[] = [];

  for (const type of expression) {
    if (type === 'NOT') {
      stack.push(!(stack.pop() ?? false));
    } else if (OPERATORS.has(type)) {
      const right = stack.pop() ?? false;
      const left = stack.pop() ?? false;

      stack.push(type === 'AND' ? left && right : left || right);
    } else {
      stack.push(types.includes(type) || minionTypes.includes(type));
    }
  }

  return stack.includes(true);
}

/** Whether a support with `rule` supports a skill with `skill`'s types. */
export function canSupport(rule: SupportRule, skill: SkillTypes, options: SupportOptions = {}): boolean {
  if (skill.cannotBeSupported || (rule.gemsOnly && options.fromItem)) {
    return false;
  }

  if (typeExpressionMatches(rule.excludes, skill.types)) {
    return false;
  }

  return rule.requires.length === 0 || typeExpressionMatches(rule.requires, skill.types, rule.ignoreMinionTypes ? [] : skill.minionTypes);
}

/**
 * A skill's types once the supports socketed with it have added theirs. A support adds its types only when it supports
 * the skill, and a type one adds can let another apply, so the supports are tried again until none is left that
 * applies: their order does not matter (Path of Building's `CalcActiveSkill.lua`, "Pass 1").
 */
export function withSupportTypes(skill: SkillTypes, rules: readonly SupportRule[], options: SupportOptions = {}): SkillTypes {
  const current: SkillTypes = { ...skill, types: [...skill.types], minionTypes: [...skill.minionTypes] };
  let pending = [...rules];
  let added = true;

  while (added) {
    added = false;

    for (const rule of pending) {
      if (canSupport(rule, current, options)) {
        current.types = [...new Set([...current.types, ...rule.adds])];
        current.minionTypes = [...new Set([...current.minionTypes, ...rule.addsMinion])];
        pending = pending.filter((other) => other !== rule);
        added = true;
      }
    }
  }

  return current;
}

/** A skill the player has, as a support's "Supportable Skills" panel reads it. */
export interface PanelSkill {
  name: string;
  /** Its icon, passed through to the row: a DDS path, as `Gem.icon`. */
  icon?: string | null;
  /** Its types, as `Gem.skillTypes`. */
  skillTypes: SkillTypes | null;
  /**
   * Its further skills: the ones its gem grants (`GrantedSkill`) and the ones the supports socketed in it grant (Charged
   * Mark's triggered skill). The game lists one the support takes under the skill, when the skill itself does not.
   */
  grantedSkills?: readonly { name: string | null; skillTypes: SkillTypes | null }[];
  /** The rules of the supports socketed in it: the types they add count, as in {@link withSupportTypes}. */
  supports?: readonly SupportRule[];
}

/** A row of the panel: the skill, and the further skills the support takes when the skill itself does not. */
export interface PanelRow {
  name: string;
  icon: string | null;
  /** The further skills listed under it, by name; `null` for one with no name, which the game lists as an empty row. */
  grantedSkills: (string | null)[];
}

/** The two lists a support gem's tooltip shows since 1.0.0.4.3. */
export interface SupportPanel {
  supportable: PanelRow[];
  unsupportable: PanelRow[];
}

/**
 * Splits a player's skills into the ones a support with `rule` supports and the ones it does not, as the game's
 * tooltip of a support gem lists them ("Supportable Skills", "Unsupportable Skills"). A skill is supportable when it, or
 * a further skill it has, passes {@link canSupport}; only when it itself does not are the further ones listed under it
 * (Wind Dancer, then Gale Force). Both lists keep the order of `skills`.
 */
export function supportPanel(rule: SupportRule, skills: readonly PanelSkill[], options: SupportOptions = {}): SupportPanel {
  const panel: SupportPanel = { supportable: [], unsupportable: [] };
  const takes = (types: SkillTypes | null, supports: readonly SupportRule[]) =>
    types !== null && canSupport(rule, withSupportTypes(types, supports, options), options);

  for (const skill of skills) {
    const supports = skill.supports ?? [];
    const own = takes(skill.skillTypes, supports);
    const granted = own ? [] : (skill.grantedSkills ?? []).filter((further) => takes(further.skillTypes, supports)).map((further) => further.name);
    const row = { name: skill.name, icon: skill.icon ?? null, grantedSkills: granted };

    (own || granted.length > 0 ? panel.supportable : panel.unsupportable).push(row);
  }

  return panel;
}

/** What {@link panelSkill} reads of gem-extractor's data: a whole `GemData` fits. */
export interface PanelSkillSource {
  gems: Readonly<Record<string, { name: string; icon: string | null; skillTypes: SkillTypes | null; supportRule: SupportRule | null }>>;
  scaling: Readonly<Record<string, { grantedSkills: readonly { name: string | null; skillTypes: SkillTypes | null }[] } | undefined>>;
}

/**
 * A skill gem of the player's, with the supports socketed in it, as {@link supportPanel} reads it: its name, icon and
 * types, the further skills it and its supports grant (Charged Mark's trigger), and its supports' rules. Null for a key
 * the data does not have; a support key it does not have is left out.
 */
export function panelSkill(data: PanelSkillSource, gemKey: string, supportKeys: readonly string[] = []): PanelSkill | null {
  // Own keys only: a key like "constructor" must not find the object's prototype.
  const gem = Object.hasOwn(data.gems, gemKey) ? data.gems[gemKey] : undefined;

  if (!gem) {
    return null;
  }

  const supports = supportKeys.filter((key) => Object.hasOwn(data.gems, key));

  return {
    name: gem.name,
    icon: gem.icon,
    skillTypes: gem.skillTypes,
    grantedSkills: [gemKey, ...supports].flatMap((key) => (Object.hasOwn(data.scaling, key) ? data.scaling[key]?.grantedSkills ?? [] : [])),
    supports: supports.flatMap((key) => data.gems[key]!.supportRule ?? []),
  };
}
