import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { Rune, RuneData } from '@poe2-toolkit/rune-extractor';

/** The ids the fixtures key their augments by, the game's. */
export const RUNE = {
  desert: 'Metadata/Items/SoulCores/RuneFire',
  retreat: 'Metadata/Items/SoulCores/SoulCoreSpecial4',
  maxarius: 'Metadata/Items/SoulCores/TalismanSpecial6',
  odd: 'Metadata/Items/SoulCores/OddCore',
  iron: 'Metadata/Items/SoulCores/RuneEnhance',
  robust: 'Metadata/Items/SoulCores/RuneStrengthGreater',
  ward: 'Metadata/Items/SoulCores/RuneWard1Lesser',
  epiphany: 'Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket',
  tending: 'Metadata/Items/SoulCores/RuneWarpingSoul',
} as const;

export function rune(extra: Partial<Rune>): Rune {
  return {
    name: 'Rune',
    hash: 1,
    levelRequirement: null,
    effects: [],
    effectsMarkup: [],
    bonded: [],
    bondedMarkup: [],
    effectStats: [],
    bondedStats: [],
    slotClasses: {},
    slotFlags: {},
    slotIds: {},
    icon: null,
    socketArt: null,
    socketArtShown: null,
    type: 'Rune',
    effectStat: 'local_rune_effect_+%',
    limit: null,
    stackSize: 10,
    description: null,
    extraDescription: null,
    flavourText: null,
    socketBound: false,
    canSocketInUniqueItems: true,
    canSocketInJewellery: true,
    canSocketInCorruptedSanctified: true,
    canSocketInMartialArtistSlots: true,
    ...extra,
  };
}

/** rune-extractor's runes.json, small: a rune, a soul core, an idol, and an augment the data gives no type. */
export function runesJson(): RuneData {
  return {
    [RUNE.desert]: rune({
      name: 'Desert Rune',
      levelRequirement: 15,
      effects: ['Martial Weapon: Adds 7 to 11 Fire Damage', 'Armour: +14% to Fire Resistance'],
      effectsMarkup: ['[MartialWeapon|Martial Weapon]: Adds 7 to 11 Fire Damage', 'Armour: +14% to Fire Resistance'],
      bonded: ['Armour: +20 to maximum Life', 'Boots: +5% Movement Speed'],
      bondedMarkup: ['Armour: +20 to maximum Life', 'Boots: +5% Movement Speed'],
      // A slot only a bonded line names is one too.
      slotClasses: { 'Martial Weapon': [], Armour: [], Boots: ['Boots'] },
      slotFlags: { 'Martial Weapon': 'WEAPON', Armour: 'ARMOUR', Boots: null },
      effectStats: [
        { slot: 'Martial Weapon', stats: [{ stat: 'local_minimum_added_fire_damage', value: 7 }, { stat: 'local_maximum_added_fire_damage', value: 11 }] },
        { slot: 'Armour', stats: [{ stat: 'base_fire_damage_resistance_%', value: 14 }] },
      ],
      typeMarkup: '[Rune|Rune]',
    }),
    [RUNE.retreat]: rune({
      name: "Atmohua's Soul Core of Retreat",
      type: 'Soul Core',
      levelRequirement: 50,
      limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' },
      effects: ['Body Armours: 40% increased Energy Shield'],
      description: 'Place into an empty Augment Socket in a Body Armour or a Focus.',
    }),
    [RUNE.maxarius]: rune({
      name: 'Idol of Maxarius',
      type: 'Idol',
      limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' },
      effects: ['Sceptre: Flasks gain 0.3 charges per Second'],
      effectsMarkup: ['Sceptres: [Flask|Flasks] gain 0.3 charges per Second', 'no slot'],
      slotClasses: { Sceptres: ['Sceptre'] },
    }),
    [RUNE.odd]: rune({ name: 'Odd Core', type: null, stackSize: null }),
  };
}

/** rune-extractor's stat-descriptions.json: what the augments' stats are written with. */
export function runeDescriptionsJson(): StatDescriptions {
  return { blocks: [], stats: {} };
}

export function runeFiles(): Record<string, unknown> {
  return { '/d/runes/meta.json': { patch: '1.0.0.3.3' }, '/d/runes/runes.json': runesJson(), '/d/runes/stat-descriptions.json': runeDescriptionsJson() };
}
