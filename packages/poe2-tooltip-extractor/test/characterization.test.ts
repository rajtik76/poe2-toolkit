/** Characterization test: rebuild the tooltip data from a real GGPK extract and assert it reproduces the golden `tooltips.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { NODE_FRAMES, RARITY_FRAMES, TOOLTIP_COLOURS, TOOLTIP_STRINGS } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  buildAnointments, buildFrames, buildJewelRadii, buildKeywordItems, buildKeywords, buildStrings, buildTooltipIcons, parseMarkupImages, parseUiColours, readMarkupColours, readUiSettings, TOOLTIP_ART,
} from '../src/index.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_TOOLTIPS = join(GOLDEN, 'tooltips.json');

const GLOBAL_LEVELS = ['levelFromGlobalModifiers', 'levelsFromGlobalModifiers', 'levelLostToGlobalModifiers', 'levelsLostToGlobalModifiers'] as const;

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/** The rows of a table with a column setup.mjs decodes for a test here alone; null in an extract of a few packages' tables. */
function testRows(table: string, column: string): Record<string, unknown>[] | null {
  const path = join(TABLES_DIR, `${table}.json`);
  const rows = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>[]) : [];

  return rows.some((row) => Object.hasOwn(row, column)) ? rows : null;
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'KeywordPopups.json')) && existsSync(join(CACHE_DIR, readPatch())) && existsSync(GOLDEN_TOOLTIPS);
}

describe.skipIf(!available())('tooltips 1:1 against the golden', () => {
  let built: TooltipData;
  let golden: TooltipData;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = {
      colours: { ...(await readMarkupColours(source)), ...parseUiColours(await readUiSettings(source)) },
      keywords: await buildKeywords(source),
      keywordItems: await buildKeywordItems(source),
      art: TOOLTIP_ART,
      anointments: await buildAnointments(source),
      strings: await buildStrings(source),
      images: parseMarkupImages(await readUiSettings(source)),
      frames: await buildFrames(source),
      jewelRadii: await buildJewelRadii(source),
    };
    golden = JSON.parse(readFileSync(GOLDEN_TOOLTIPS, 'utf8')) as TooltipData;
  });

  it('reproduces the tooltip data exactly', () => {
    // Newer than the golden data: compared on its own, below.
    const older = ({ strings, art, ...rest }: TooltipData): TooltipData => {
      const known = { ...strings };
      delete rest.keywordItems;
      delete known[TOOLTIP_STRINGS.unallocated];
      delete known[TOOLTIP_STRINGS.reselectOption];
      const options = art.options!;

      return { ...rest, strings: known, art: { ...art, options: { ...options, numbers: options.numbers.slice(0, 3), numbersPicked: options.numbersPicked.slice(0, 3) } } };
    };

    expect(older(built)).toEqual(older(golden));
  });

  it('names the items whose icon the game draws in a line of an Atlas passive, and no item for its other words', () => {
    const iconOf = (key: string): string | undefined => built.keywordItems![key]?.icon.split('/').at(-1);

    // Essence Dowsing, Eons of Contamination, "Is this about me... or you?" and Bloodrite Vestments on patch 1.0.1.2.3.
    expect(['GreaterEssencePhysical', 'PerfectEssencePhysical', 'GenericAugment', 'DeliriumSplinter', 'MegalomaniacUnique', 'Logbook', 'SacrificialRegalia'].map(iconOf)).toEqual([
      'GreaterPhysicalEssence.dds', 'PhysicalEssencePerfect.dds', 'PrecursorTabletGeneric.dds', 'DeliriumSplinter.dds', 'DeliriumJewel.dds', 'ExpeditionLogbook5.dds', 'BodyStrDexInt02.dds',
    ]);
    expect(['Essence', 'Waystone', 'Tablet', 'MapBoss', 'Rarity', 'Strongbox'].map(iconOf).filter(Boolean)).toEqual([]);
    expect(built.keywordItems!['MegalomaniacUnique']!.item).toBe('Megalomaniac');
    expect(built.strings[TOOLTIP_STRINGS.unallocated]).toBe('Unallocated');
  });

  it("reads the texts of the levels a character's modifiers change", () => {
    expect(GLOBAL_LEVELS.map((name) => built.strings[TOOLTIP_STRINGS[name]])).toEqual([
      '+{0} Level from Global Modifiers', '+{0} Levels from Global Modifiers', '-{0} Level from Global Modifiers', '-{0} Levels from Global Modifiers',
    ]);
  });

  it("reads the text of Hinekora's Lock as the game shows it", () => {
    expect(built.strings[TOOLTIP_STRINGS.hinekorasLock]).toBe("Hinekora's Lock allows you to forsee the result of the next Currency Item used on this item. The Lock is removed when this item is modified.");
  });

  const nodeFrames = testRows('PassiveSkillTreeNodeFrameArt', 'Header');

  it.skipIf(nodeFrames === null)('draws each passive node the header its frame has in the table', () => {
    const header = (id: string) => /(\w+)PassiveHeader$/.exec(String(nodeFrames!.find((row) => row.Id === id)?.Header))?.[1]?.toLowerCase();

    expect({
      normal: header('CharacterSmall'),
      notable: header('CharacterNotable'),
      keystone: header('CharacterKeystone'),
      jewel: header('CharacterJewel'),
      ascendancyStart: header('AscendancyStart'),
      ascendancyNormal: header('AscendancySmall'),
      ascendancyNotable: header('AscendancyNotable'),
      // No row of their own.
      mastery: 'normal',
      attribute: 'normal',
      classStart: 'normal',
    }).toEqual(NODE_FRAMES);
  });

  const itemFrames = testRows('ItemFrameType', 'Rarity');

  it.skipIf(itemFrames === null)('frames each rarity as the table links them', () => {
    // `Rarity` rows in the game's order.
    const rarities = ['normal', 'magic', 'rare', 'unique'];
    const linked = itemFrames!.flatMap((row) => (typeof row.Rarity === 'number' ? [[rarities[row.Rarity], row.Id]] : []));

    expect(Object.fromEntries(linked)).toEqual(RARITY_FRAMES);
  });

  it("reads the green of a desecrated mod's mark from the UI's settings", () => {
    expect(built.colours[TOOLTIP_COLOURS.itemDesecratedMark]).toBe('#a7d856');
  });

  it("names the pin's and the cross's 4K sprites, which GGG's web tree draws", () => {
    expect(built.art.pin).toMatchObject({ pin4k: 'Art/2DArt/UIImages/Common/4K/FourButtonPinFlat', close4k: 'Art/2DArt/UIImages/Common/4K/FourButtonCloseFlat' });
  });

  it("reads the game's inline images, the support context marks among them, and decodes every one", async () => {
    expect(built.images['support_context_spell']).toBe('Art/2DArt/UIImages/InGame/SupportContextTriggerSpell');
    expect(Object.values(built.images).filter((image) => image.startsWith('Controller/'))).toEqual([]);
    expect(Object.keys(built.images).length).toBeGreaterThan(150);

    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });

    expect((await buildTooltipIcons(source, built.anointments, TOOLTIP_ART, built.images)).report.missing).toBe(0);
  }, 60_000);

  it('reads the item frames, leaving out the two whose art the patch lacks, and decodes the art of every one', async () => {
    expect(built.frames['Currency']).toEqual({
      header: {
        left: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyLeft',
        middle: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyMiddle',
        right: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyRight',
      },
      headerDouble: {
        left: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyLeft',
        middle: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyMiddle',
        right: 'Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyRight',
      },
      doubleLine: false,
      separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorCurrency',
      colour: '#aa9e82',
    });
    expect(built.frames['Rare']).toMatchObject({ doubleLine: true, colour: '#ffe157' });
    // 17 rows; PoE1's divination card and runic supporter foil name header art the patch does not have.
    expect(Object.keys(built.frames)).toHaveLength(15);
    expect(built.frames).not.toHaveProperty('DivinationCard');
    expect(built.frames).not.toHaveProperty('RunicSupporterFoil');

    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });

    expect((await buildTooltipIcons(source, {}, TOOLTIP_ART, {}, built.frames)).report.missing).toBe(0);
  }, 60_000);

  it('finds every game text a tooltip reads', () => {
    expect(Object.keys(built.strings).sort()).toEqual(Object.values(TOOLTIP_STRINGS).sort());
    expect(built.strings[TOOLTIP_STRINGS.castTime]).toBe('Cast Time');
    expect(built.strings[TOOLTIP_STRINGS.selectOption]).toBe('Select one option to allocate');
    expect(built.strings[TOOLTIP_STRINGS.reselectOption]).toBe('Selected option can be reallocated at any time');
    expect(built.strings[TOOLTIP_STRINGS.critChance]).toBe('[Critical|Critical Hit] Chance');
    expect(built.strings[TOOLTIP_STRINGS.stackSize]).toBe('Stack Size');
    expect(built.strings[TOOLTIP_STRINGS.limitedTo]).toBe('Limited to');
    expect(built.strings[TOOLTIP_STRINGS.socketBound]).toBe('[SocketBound|Socket-bound]');
    expect(built.strings[TOOLTIP_STRINGS.bonded]).toBe('[ShamanOnlyMods|Bonded]:');
    expect(built.strings[TOOLTIP_STRINGS.coldDamage]).toBe('Cold Damage');
    expect(built.strings[TOOLTIP_STRINGS.grantedSkillMaxLevel]).toBe('Level {1} {0} (Max Level {2})');
    expect(built.strings[TOOLTIP_STRINGS.ward]).toBe('[Ward|Runic Ward]');
    expect(built.strings[TOOLTIP_STRINGS.corrupted]).toBe('[Corrupted]');
    // The support requirement row links its popup, which the keywords hold.
    expect(built.strings[TOOLTIP_STRINGS.supportRequirements]).toBe('[SupportGemRequirements|Support Requirements]: ');
    expect(built.keywords.SupportGemRequirements?.term).toBe('Support Gem Requirements');
  });
});
