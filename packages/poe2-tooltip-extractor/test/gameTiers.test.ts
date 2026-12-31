/**
 * The tier of each mod as the game's market shows it ("P9", "S4"; 1.0.1.2.2, the league of that patch) against
 * mod-extractor's `gameTier`, through the ladders alone, from a real GGPK extract.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { buildItems } from '@poe2-toolkit/item-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import { buildMods, gameTier, modLadders } from '@poe2-toolkit/mod-extractor';
import type { ModLadders } from '@poe2-toolkit/mod-extractor/rolls';
import { beforeAll, describe, expect, it } from 'vitest';

import { baseId } from './named';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CONFIG = join(EXTRACT, 'config.json');

/** By a base's name, the tier the market shows for each mod. */
const SEEN: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'Blacksteel Tower Shield': { LocalBlockChance1: 3, LocalIncreasedPhysicalDamageReductionRating6: 5, Strength5: 4, FireResist6: 3, LightningResist1: 8, FireResist4: 5, StunThreshold3: 8, AttackerTakesDamage1: 7 },
  'Glass Shank': { LocalAddedFireDamage2: 9, LocalAddedColdDamage2: 9, LocalIncreasedAttackSpeed2: 7, EssenceAttackSkillLevel1H1: 1, LocalIncreasedPhysicalDamagePercent2: 7, LocalAddedLightningDamage2: 9, LocalIncreasedCriticalStrikeChance2: 5, ManaGainedFromEnemyDeath1: 8 },
  'Greatbow': { LocalAddedPhysicalDamage4: 6, LocalAddedLightningDamage3: 8, LocalIncreasedAccuracy4: 7, LocalCriticalMultiplier2: 5, LifeGainPerTargetLocal4: 1, ManaLeechLocal3: 3, LocalIncreasedPhysicalDamagePercent3: 6, LocalAddedFireDamage2: 9, LocalAddedColdDamage6: 5, LocalIncreasedAttackSpeed2: 4, GlobalProjectileSkillGemLevelWeapon2: 4, ManaLeechLocal4: 2, LocalIncreasedPhysicalDamagePercent5: 4, LocalAddedLightningDamage6: 5, LocalIncreasedAttackSpeed1: 5, LifeGainedFromEnemyDeath1: 8, LocalAddedColdDamage7: 4, LocalAddedFireDamage6: 5, Dexterity5: 4, LocalIncreasedCriticalStrikeChance2: 5, LocalAddedPhysicalDamage5: 5, LocalCriticalMultiplier4: 3 },
  'Closed Helm': { ColdResist2: 7, IncreasedAccuracy4: 6, IncreasedMana2: 9, Intelligence3: 7, EvasionGrantsDeflection4: 2 },
  'Rawhide Belt': { IncreasedPhysicalDamageReductionRating3: 8, IncreasedLife4: 7, BeltFlaskManaRecoveryRate3_: 4, Strength1: 9, BeltReducedFlaskChargesUsed3: 4, BeltIncreasedCharmChargesGained3: 4 },
  'Desert Buckler': { EvasionGrantsDeflection3: 4, LocalBlockChance3: 1, IncreasedLife4: 8, MaximumFireResist3: 1, FireResist6: 3, LocalIncreasedEvasionRating4: 7 },
  'Blackfire Crossbow': { LocalIncreasedAccuracy5: 6, LocalAddedFireDamageTwoHand1: 10, WeaponElementalDamageOnTwohandWeapon4: 3, GlobalProjectileSkillGemLevelTwoHandWeapon3: 3, ManaLeechLocal3: 3, Dexterity5: 4 },
  'Molten Shortsword': { LocalAddedFireDamage6: 5, LocalAddedColdDamage6: 5, ReducedLocalAttributeRequirements5: 1, LifeGainPerTargetLocal4: 1, ArmourBreak1: 2, ReducedLocalAttributeRequirements4: 2, Strength6: 3, LocalAddedPhysicalDamage3: 7, ReducedLocalAttributeRequirements3: 3, LocalAddedColdDamage2: 9, ReducedLocalAttributeRequirements1: 5, Dexterity7: 2 },
  'Fanatic Bow': { LocalAddedColdDamage8: 3, LocalCriticalMultiplier2: 5, LocalIncreasedAttackSpeed3: 3, LifeGainedFromEnemyDeath7: 2, LocalAddedPhysicalDamage4: 6, LocalAddedColdDamage5: 6, LocalIncreasedAccuracy7: 4, LifeLeechLocal3: 3, ManaLeechLocal5: 1 },
  'Saintly Crown': { IncreasedMana9: 2, FireResist4: 5, LifeRegeneration5: 4 },
  'Magus Tiara': { LocalIncreasedEnergyShield3: 6, Intelligence1: 9, LightningResist5: 4, ChaosResist1: 6 },
  'Corona Amulet': {
    IncreasedEvasionRatingPercent4: 4, IncreasedEnergyShield10: 1, IncreasedMana11: 3, ColdResist7: 2, LightningResist4: 5, LifeRegeneration6: 5, SpellDamage3: 4,
    IncreasedEnergyShieldPercent3: 5, CastSpeedJewellery4: 3, Dexterity3: 6, FireResist4: 5, IncreasedEnergyShieldPercent4: 4, CriticalMultiplier3: 4, FireResist7: 2,
  },
  'Massive Greathammer': { ReducedLocalAttributeRequirements5: 1, LocalAddedPhysicalDamageTwoHand9: 1, GlobalMeleeSkillGemLevelTwoHandWeapon5: 1, AdditionalFissure1: 1, AftershockChance2: 1 },
  'Breach Ring': { ItemFoundRarityIncrease3: 1, AllResistances5: 1, AddedFireDamage9: 1, AddedLightningDamage9: 1, AddedColdDamage9: 1, AlloyAttackSpeedRing1: 1 },
  'Stone Charm': { CharmIncreasedDuration5: 1, FlaskFillChargesPerMinute1: 3 },
};

function available(): boolean {
  return ['BaseItemTypes', 'Mods'].every((table) => existsSync(join(TABLES_DIR, `${table}.json`))) && existsSync(CONFIG);
}

describe.skipIf(!available())("mods' tiers as the game shows them", () => {
  let items: ItemData;
  let ladders: ModLadders;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(CONFIG, 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, cacheDir: join(EXTRACT, '.cache'), tablesDir: TABLES_DIR });

    items = await buildItems(source);
    ladders = modLadders(await buildMods(source));
  }, 60_000);

  it.each(Object.entries(SEEN))('%s', (base, tiers) => {
    const { tags, itemClass } = items[baseId(items, base)]!;

    expect(Object.fromEntries(Object.keys(tiers).map((id) => [id, gameTier({ tags: tags ?? [], itemClass }, ladders, id)]))).toEqual(tiers);
  });
});
