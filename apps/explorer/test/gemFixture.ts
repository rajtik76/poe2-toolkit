import type { Gem, GemRequirement, GemScaling, GemTooltipArt } from '@poe2-toolkit/gem-extractor';

export const gem = (fields: Partial<Gem> & Pick<Gem, 'name' | 'kind' | 'color'>): Gem => ({
  itemId: `Metadata/Items/Gems/${fields.name.replaceAll(' ', '')}`,
  hash: 1,
  type: fields.kind === 'spirit' ? 'meta' : fields.kind,
  skillName: null,
  tags: [],
  description: null,
  req: { str: 0, dex: 0, int: 0, level: 1 },
  icon: null,
  hoverImage: null,
  itemArt: null,
  lineage: false,
  socketArt: null,
  maxSupportSockets: fields.kind === 'support' ? 0 : 5,
  maxQuality: fields.kind === 'support' ? 0 : 20,
  maxLevel: 1,
  families: [],
  weaponRequirement: null,
  tier: null,
  flavourText: null,
  skillTypes: null,
  supportRule: null,
  supportRequirement: null,
  origins: [],
  ascendancies: [],
  weaponPairs: [],
  ...fields,
});

/** A gem as gem-extractor wrote it before `origins`. */
const withoutOrigins = (fields: Parameters<typeof gem>[0]): Gem => {
  const older: Partial<Gem> = gem(fields);

  delete older.origins;

  return older as Gem;
};

const types = (list: string[], extra: Partial<NonNullable<Gem['skillTypes']>> = {}): NonNullable<Gem['skillTypes']> => ({
  types: list, minionTypes: [], cannotBeSupported: false, ...extra,
});

/** A miniature gems.json: an active gem with every field set, a support with item art only, a templated spirit gem, one with no levels. */
export function gemsJson(): Record<string, Gem> {
  return {
    'Metadata/Items/Gems/SkillGemIceNova': gem({
      name: 'Ice Nova',
      kind: 'active',
      color: 'b',
      tags: ['Spell', 'Cold'],
      description: 'Conjure a wave of ice.',
      req: { str: 0, dex: 0, int: 100, level: 1 },
      icon: 'Art/2DArt/SkillIcons/IceNova.dds',
      hoverImage: 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova',
      itemArt: 'Art/2DItems/Gems/IceNova.dds',
      maxLevel: 20,
      tier: 1,
      origins: ['uncut'],
      ascendancies: [{ id: 'Witch2', name: 'Blood Mage' }],
      // Not an attack itself: Fire Attunement supports it through the Frost Burst it grants.
      skillTypes: types(['Spell', 'Hit', 'Cold']),
    }),
    // No skill icon, as for a lineage support: its item art is its only picture.
    SupportGemFire: gem({
      name: 'Fire Attunement',
      kind: 'support',
      color: 'r',
      tags: ['Support', 'Fire'],
      itemArt: 'Art/2DItems/Gems/Support/Fire.dds',
      lineage: true,
      socketArt: { backing: 'UI/FireBacking', item: 'UI/FireItem' },
      families: [{ id: 'FireDamage', name: 'Fire Damage' }, { id: 'Ignite', name: 'Ignite' }],
      flavourText: 'Fire remembers.\nAnd so do I.',
      // A lineage support: its own level, which its tooltip shows.
      req: { str: 100, dex: 0, int: 0, level: 65 },
      supportRequirement: { str: 5, dex: 0, int: 0 },
      supportRule: { requires: ['Attack'], excludes: ['Triggered', 'Vaal', 'AND'], adds: ['Fire'], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false },
    }),
    // Its icon is its item art, one file under both fields. Gem data from before origins: the field is absent.
    'Metadata/Items/Gems/SkillGemSummonSpectre': withoutOrigins({
      name: 'Spectre',
      nameTemplate: 'Spectre: {0}',
      kind: 'spirit',
      color: 'w',
      icon: 'Art/2DItems/Gems/Spectre.dds',
      itemArt: 'Art/2DItems/Gems/Spectre.dds',
      // Its minions attack.
      skillTypes: types(['Minion'], { minionTypes: ['Attack'] }),
    }),
    // Needs a mace, and has no levels.
    SkillGemBare: gem({
      name: 'Bare',
      kind: 'active',
      color: 'g',
      weaponRequirement: { id: 'Any Mace', itemClasses: ['One Hand Mace', 'Two Hand Mace'], text: 'One Hand Mace, Two Hand Mace' },
      origins: ['weapon'],
      weaponPairs: [{ mainHand: 'One Hand Mace', offHand: 'Any' }, { mainHand: 'Unarmed', offHand: 'One Hand Mace' }],
      skillTypes: types(['Attack'], { cannotBeSupported: true }),
    }),
  };
}

export function requirementsJson(): Record<string, GemRequirement> {
  return {
    'Metadata/Items/Gems/SkillGemIceNova': {
      name: 'Ice Nova',
      levels: { 1: { requiredLevel: 1, str: 0, dex: 0, int: 0 }, 20: { requiredLevel: 90, str: 0, dex: 0, int: 157 } },
    },
    // More requirement levels than scaling levels, as for a support with flat bonuses.
    SupportGemFire: {
      name: 'Fire Attunement',
      levels: { 1: { requiredLevel: 65, str: 0, dex: 0, int: 0 }, 2: { requiredLevel: 65, str: 0, dex: 0, int: 0 } },
    },
    'Metadata/Items/Gems/SkillGemSummonSpectre': {
      name: 'Spectre',
      levels: { 1: { requiredLevel: 1, str: 0, dex: 0, int: 0 }, 2: { requiredLevel: 3, str: 0, dex: 0, int: 0 } },
    },
  };
}

const line = (text: string, min: number, max = min) => ({ text, min, max });

export function scalingJson(): Record<string, GemScaling> {
  const level = {
    cost: 7,
    costs: [{ resource: 'Mana', amount: 7, text: '7 Mana' }],
    castTime: 1,
    cooldown: null,
    storedUses: null,
    reservation: null,
    costMultiplier: null,
    qualityStats: [],
    qualityRange: [],
    reservationMultiplier: null,
    attackSpeed: null,
    attackTime: null,
    addedAttackTime: null,
    attackDamage: null,
    spellCritChance: 12,
    attackCritChance: 0,
  };

  // Ice Nova's quality bonus, the same at every level.
  const chilled = {
    qualityStats: [line('20% more Damage with Hits against Enemies that are Chilled', 0, 20)],
    qualityRange: ['(0-20)% more Damage with Hits against Enemies that are Chilled'],
  };

  return {
    'Metadata/Items/Gems/SkillGemIceNova': {
      name: 'Ice Nova',
      label: 'Ice Nova',
      levels: [
        { level: 1, ...level, ...chilled, stats: [line('Deals 6 to 8 Cold Damage', 6, 8)] },
        {
          level: 20,
          ...level,
          ...chilled,
          cost: 74,
          costs: [{ resource: 'Mana', amount: 74, text: '74 Mana' }],
          attackDamage: 150,
          storedUses: 2,
          stats: [line('Deals 131 to 196 Cold Damage', 131, 196)],
          additionalStatSets: [{ label: 'Cold-Infused', stats: [line('Deals 448 to 672 Cold Damage', 448, 672)], attackDamage: 130 }],
        },
        // What a level more from corruption makes of 20.
        { level: 21, ...level, ...chilled, stats: [line('Deals 140 to 210 Cold Damage', 140, 210)] },
      ],
      range: {
        from: 1,
        to: 20,
        stats: ['Deals (6-131) to (8-196) Cold Damage'],
        additionalStatSets: [{ label: 'Cold-Infused', stats: ['Deals (15-448) to (22-672) Cold Damage'], attackDamage: { from: null, to: 130 } }],
        costs: [{ resource: 'Mana', from: 7, to: 74, text: '(7-74) Mana' }],
        cooldown: { from: null, to: null },
        storedUses: { from: null, to: 2 },
        reservation: { from: null, to: null },
        attackSpeed: { from: null, to: null },
        attackTime: { from: null, to: null },
        addedAttackTime: { from: null, to: null },
        attackDamage: { from: null, to: 150 },
        spellCritChance: { from: 12, to: 12 },
        attackCritChance: { from: 0, to: 0 },
      },
      qualityStats: [line('20% more Damage with Hits against Enemies that are Chilled', 0, 20)],
      qualityRange: ['(0-20)% more Damage with Hits against Enemies that are Chilled'],
      qualityBonuses: [{
        set: 0,
        stats: [{ id: 'hit_damage_vs_chilled', permille: 1000 }],
        descriptions: { blocks: [{ stats: ['hit_damage_vs_chilled'], lines: ['# "{0}% more Damage with Hits against Enemies that are Chilled"'], order: 0 }], stats: { hit_damage_vs_chilled: 0 } },
      }],
      // A further skill the game lists first, and a support it applies to itself, listed last.
      grantedSkills: [
        {
          id: 'IceNovaFrostBurst',
          name: 'Frost Burst',
          label: 'Burst',
          description: 'A burst of frost.',
          support: false,
          weaponRequirement: { id: 'Unarmed', itemClasses: ['Unarmed'], text: 'Unarmed' },
          skillTypes: types(['Attack', 'Hit']),
          supportRule: null,
          levels: [{
            level: 20,
            ...level,
            cost: null,
            costs: [],
            stats: [line('Bursts for 50 Cold Damage', 50)],
            qualityStats: [line('Bursts 1 more time', 0, 1)],
            qualityRange: ['Bursts (0-1) more time'],
            // A further set with no attack damage of its own.
            additionalStatSets: [{ label: 'Shards', stats: [line('Fires 3 Shards', 3)], attackDamage: null }],
          }],
          qualityStats: [],
          qualityRange: [],
        },
        {
          id: 'SupportIceNovaEcho',
          name: null,
          label: 'Ice Nova',
          description: null,
          support: true,
          weaponRequirement: null,
          skillTypes: null,
          supportRule: { requires: [], excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false },
          levels: [{ level: 1, ...level, cost: null, costs: [], stats: [line('Echoes once', 1)] }],
          qualityStats: [],
          qualityRange: [],
        },
      ],
      displayOrder: [1, 0, 2],
    },
    SupportGemFire: {
      name: 'Fire Attunement',
      label: 'Fire Attunement',
      levels: [
        {
          level: 1,
          ...level,
          cost: null,
          costs: [],
          castTime: null,
          costMultiplier: 120,
          stats: [line('Supported Skills deal Fire Damage', 1)],
        },
      ],
      qualityStats: [],
      qualityRange: [],
      grantedSkills: [],
      displayOrder: [0],
    },
  };
}

/** gem_tooltip_art.json: short stand-ins for the sprite names. */
export function tooltipArtJson(): GemTooltipArt {
  return {
    title: 'UI/Title',
    titleLineage: 'UI/TitleLineage',
    hoverFallback: 'UI/HoverEmpty',
    statLineBg: 'UI/LineBg',
    separator: 'UI/Separator',
    iconFrame: 'UI/IconFrame',
  };
}

/** The gems folder scripts/extract-data.mjs writes, by URL under `base`. */
export function gemFiles(base = '/d/gems'): Record<string, unknown> {
  return {
    [`${base}/meta.json`]: { patch: '1.0.0.2' },
    [`${base}/gems.json`]: gemsJson(),
    [`${base}/gem_requirements.json`]: requirementsJson(),
    [`${base}/gem_scaling.json`]: scalingJson(),
    [`${base}/gem_tooltip_art.json`]: tooltipArtJson(),
    [`${base}/report.json`]: { packed: 2, missing: 0 },
  };
}
