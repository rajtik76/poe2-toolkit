/**
 * Items of the game (1.0.1.2.2, copied with Ctrl+Alt+C or seen on the market in the league of that patch) against the
 * properties the toolkit works out, from a real GGPK extract: the toolkit compared with the game, not with its own older
 * output. The expected numbers are the game's.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { buildItems } from '@poe2-toolkit/item-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import { buildMods } from '@poe2-toolkit/mod-extractor';
import type { ModData } from '@poe2-toolkit/mod-extractor';
import { itemProperties } from '@poe2-toolkit/tooltip-core';
import type { ItemProperties } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CONFIG = join(EXTRACT, 'config.json');

function available(): boolean {
  return ['BaseItemTypes', 'Mods'].every((table) => existsSync(join(TABLES_DIR, `${table}.json`))) && existsSync(CONFIG);
}

describe.skipIf(!available())("items' properties as the game shows them", () => {
  let items: ItemData;
  let mods: ModData;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(CONFIG, 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, cacheDir: join(EXTRACT, '.cache'), tablesDir: TABLES_DIR });

    [items, mods] = await Promise.all([buildItems(source), buildMods(source)]);
  }, 60_000);

  /** The properties of a base with mods, each by its id alone (its level counts) or with the values it rolled. */
  function properties(base: string, explicits: (string | [string, ...number[]])[], quality = 0): ItemProperties {
    const named = explicits.map((mod) => (typeof mod === 'string' ? mod : { id: mod[0], values: mod.slice(1) as number[] }));

    return itemProperties({ item: items[base]!, mods, explicits: named, quality });
  }

  it('requires four fifths of the highest level among its mods, rounded down', () => {
    const level = (base: string, ...explicits: string[]) => properties(base, explicits).requirements.level;

    // Rare and magic, by a prefix or a suffix.
    expect(level('Prismatic Ring', 'FireDamagePercent5', 'ChaosResist5')).toBe(54);
    expect(level('Heavy Belt', 'IncreasedLife10', 'LightningResist6')).toBe(52);
    expect(level('Jade Amulet', 'IncreasedMana11', 'Intelligence6')).toBe(56);
    expect(level('Voltaic Staff', 'IncreasedManaTwoHandWeapon9', 'ManaGainedFromEnemyDeath6')).toBe(48);
    expect(level('Ultimate Life Flask', 'FlaskExtraLifeCostsMana5_', 'FlaskExtraCharges1')).toBe(64);
    expect(level('Stone Charm', 'CharmIncreasedDuration5')).toBe(62);
    // Uniques: Defiance of Destiny, Ventor's Gamble, Lavianga's Spirits.
    expect(level('Jade Amulet', 'UniqueMaximumLifeIncrease6')).toBe(56);
    expect(level('Gold Ring', 'UniqueIncreasedLife39')).toBe(64);
    expect(level('Gargantuan Mana Flask', 'UniqueAlwaysDrinkingFlask1', 'UniqueFlaskRecoveryAmount1')).toBe(49);
    // A normal item, by its implicit.
    expect(level('Visceral Quiver')).toBe(64);
    expect(level('Pearlescent Amulet')).toBe(30);
    // The base's own where it is higher: Bramble Jack, Grim Visage.
    expect(level('Sleek Jacket', 'ReducedPoisonDuration5', 'LocalBaseEvasionRatingAndEnergyShield8___')).toBe(65);
    expect(level('Divine Crown', 'IncreasedLife9')).toBe(75);
  });

  it('works out the defences with the local mods and the quality', () => {
    const defences = (...input: Parameters<typeof properties>) => {
      const { armour, evasion, energyShield, ward } = properties(...input);

      return [armour, evasion, energyShield, ward].map((value) => value?.value ?? null);
    };

    // Bramble Jack, Vengeance Guardian, Armageddon Talons.
    expect(defences('Sleek Jacket', [['LocalBaseEvasionRatingAndEnergyShield8___', 187, 57]])).toEqual([null, 435, 133, null]);
    expect(defences('Woven Cap', [['LocalIncreasedEvasionRatingPercent5', 79]], 20)).toEqual([null, 636, null, null]);
    expect(defences('Runeforged Cultist Gauntlets', [['LocalIncreasedArmourAndEvasionAndLife6', 41, 46], ['LocalIncreasedArmourAndEvasion7', 94]], 20)).toEqual([251, 228, null, 42]);
    // The Bringer of Rain at two rolls, as it is and at 20% quality; the first has a rune's 18% beside its 646%.
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 646 + 18]])).toEqual([1154, 1047, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 646 + 18]], 20)).toEqual([1384, 1256, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 706]])).toEqual([1217, 1104, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 706]], 20)).toEqual([1460, 1325, null, null]);
    expect(properties('Decorated Helm', []).requirements).toEqual({ level: 54, str: 42, dex: 42, int: 0 });
  });

  it("works out a flask's recovery and charges, and a charm's duration, to which its quality adds", () => {
    const flask = properties('Ultimate Life Flask', [['FlaskExtraLifeCostsMana5_', 96, 15], ['FlaskExtraCharges1', 25]], 20).flask;

    expect([flask?.recovery?.value, flask?.duration.value, flask?.chargesUsed.value, flask?.chargesMax.value]).toEqual([2164, 3, 10, 93]);
    // Nascent Hope by its 10% quality alone, a Stone Charm with 38% increased Duration and 20% quality.
    expect(properties('Thawing Charm', [], 10).flask?.duration.value).toBe(3.3);
    expect(properties('Stone Charm', [['CharmIncreasedDuration5', 38]], 20).flask?.duration.value).toBe(4.7);
  });
});
