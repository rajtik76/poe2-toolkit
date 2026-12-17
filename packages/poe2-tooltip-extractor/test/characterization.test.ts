/** Characterization test: rebuild the tooltip data from a real GGPK extract and assert it reproduces the golden `tooltips.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { TOOLTIP_STRINGS } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  buildAnointments, buildFrames, buildKeywords, buildStrings, buildTooltipIcons, parseMarkupImages, readMarkupColours, readUiSettings, TOOLTIP_ART,
} from '../src/index.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_TOOLTIPS = join(GOLDEN, 'tooltips.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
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
      colours: await readMarkupColours(source),
      keywords: await buildKeywords(source),
      art: TOOLTIP_ART,
      anointments: await buildAnointments(source),
      strings: await buildStrings(source),
      images: parseMarkupImages(await readUiSettings(source)),
      frames: await buildFrames(source),
    };
    golden = JSON.parse(readFileSync(GOLDEN_TOOLTIPS, 'utf8')) as TooltipData;
  });

  it('reproduces the colours, keywords, art and anointment items exactly', () => {
    // The gem art, the game texts, the inline images and the item frames are newer than the golden data: compared on
    // their own below.
    const older = (data: TooltipData): object => ({
      ...data,
      strings: undefined,
      images: undefined,
      frames: undefined,
      art: { ...data.art, gem: undefined, pin: { ...data.art.pin, pin4k: undefined, close4k: undefined } },
    });

    expect(older(built)).toEqual(older(golden));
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
