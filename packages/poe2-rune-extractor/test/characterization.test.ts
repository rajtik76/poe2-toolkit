/** Characterization test: rebuild rune data from a real GGPK extract and assert it reproduces the deployed golden `runes.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildRunes } from '../src/buildRunes';
import type { Rune, RuneData } from '../src/buildRunes';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_RUNES = join(GOLDEN, 'runes.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'SoulCores.json')) && existsSync(GOLDEN_RUNES);
}

/** Fields newer than the golden data, compared on their own: what the augment tooltip reads besides the effects. */
const NEWER = new Set([
  'name',
  'hash',
  'socketArt',
  'socketArtShown',
  'slotFlags',
  'canSocketInUniqueItems',
  'canSocketInJewellery',
  'canSocketInCorruptedSanctified',
  'canSocketInMartialArtistSlots',
  'effectsMarkup',
  'bondedMarkup',
  'type',
  'typeMarkup',
  'effectStat',
  'limit',
  'stackSize',
  'description',
  'descriptionMarkup',
  'extraDescription',
  'extraDescriptionMarkup',
  'flavourText',
  'socketBound',
  'slotClasses',
  'slotIds',
  'effectStats',
  'bondedStats',
  'itemTags',
]);

/** The runes by the name the game shows, for a golden from before they were keyed by the game's id too. */
function byName(data: RuneData): RuneData {
  return Object.fromEntries(Object.entries(data).map(([key, rune]) => [(rune as Partial<Rune>).name ?? key, rune]));
}

function withoutNewer(data: RuneData): RuneData {
  return Object.fromEntries(
    Object.entries(data).map(([name, rune]) => [name, Object.fromEntries(Object.entries(rune).filter(([key]) => !NEWER.has(key)))]),
  ) as RuneData;
}

describe.skipIf(!available())('runes 1:1 against the deployed golden', () => {
  let runes: RuneData;
  let built: RuneData;
  let golden: RuneData;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    runes = await buildRunes(source);
    built = byName(runes);
    golden = byName(JSON.parse(readFileSync(GOLDEN_RUNES, 'utf8')) as RuneData);
  });

  it("gives each the game's number of its id", () => {
    const numbers = new Map((JSON.parse(readFileSync(join(TABLES_DIR, 'BaseItemTypes.json'), 'utf8')) as { Id: string; HASH32: number }[]).map((row) => [row.Id, row.HASH32]));

    expect(Object.keys(runes).filter((id) => runes[id]!.hash !== numbers.get(id))).toEqual([]);
  });

  it("keys each by the game's id, its name inside, each name once", () => {
    expect(runes['Metadata/Items/SoulCores/RuneFire']?.name).toBe('Desert Rune');
    expect(Object.keys(runes).filter((id) => !id.startsWith('Metadata/Items/SoulCores/'))).toEqual([]);
    expect(Object.keys(built)).toHaveLength(Object.keys(runes).length);
  });

  it('reproduces every soul core exactly', () => {
    expect(withoutNewer(built)).toEqual(withoutNewer(golden));
  });

  it("gives an augment its type, limit, stack size and the game's description", () => {
    expect(built["Atmohua's Soul Core of Retreat"]).toMatchObject({
      type: 'Soul Core',
      typeMarkup: '[SoulCore|Soul Core]',
      limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' },
      stackSize: 10,
      levelRequirement: 50,
      descriptionMarkup:
        'Place into an empty [Augment] Socket in a Body Armour or a Focus to apply its effect to that item. Once socketed it cannot be retrieved but can be replaced by other [Augment] items.',
    });
    expect(built['Idol of Maxarius']).toMatchObject({ type: 'Idol', limit: { count: 1 } });
    expect(built['Lesser Adept Rune']).toMatchObject({ type: 'Rune', limit: null, stackSize: 10 });
    // What raises the effect of its kind: runes and soul cores have a stat, the rest none.
    expect([...new Set(Object.values(built).map(({ type, effectStat }) => `${type}: ${effectStat}`))].sort()).toEqual([
      'Abyssal Eye: null', 'Congealed Mist: null', 'Idol: null', 'Rune: local_rune_effect_+%', 'Soul Core: local_soul_core_effect_+%',
    ]);
  });

  it('keeps the keyword links of an effect line', () => {
    expect(built['Lesser Adept Rune']?.effectsMarkup).toEqual(['All Equipment: +6 to [Dexterity|Dexterity]']);
  });

  it("names a slot in the game's lines as the game does: its item classes where it has no display", () => {
    expect(built['Raven-Touched Shard']?.effects[0]).toMatch(/^Helmet: /);
    expect(built['Raven-Touched Shard']?.effectsMarkup[0]).toMatch(/^Helmets: /);
    expect(built["Amanamu's Gaze"]?.effectsMarkup.map((line) => line.slice(0, line.indexOf(':')))).toEqual([
      'Helmets',
      'Body Armours',
      'Boots',
    ]);
  });

  it("reads a unique augment's description and limit from SoulCores, and an Aldur rune's extra description", () => {
    expect(built["Amanamu's Gaze"]).toMatchObject({
      type: 'Abyssal Eye',
      limit: { id: 'AncientAugment', shared: true, count: 1, label: '1 Ancient Augment', labelMarkup: '1 [Ancient|Ancient Augment]' },
      stackSize: null,
      description:
        'Place into an empty Augment Socket in an Armour to apply its effect to that item. Once socketed it cannot be retrieved but can be replaced by other Augment items.',
    });
    expect(built['Passion of Aldur']?.extraDescription).toBe('Forged by the Passion of Aldur');
  });

  it('maps each slot its lines name to the item classes it applies to, none where the data names none', () => {
    expect(built["Amanamu's Gaze"]?.slotClasses).toEqual({ Helmets: ['Helmet'], 'Body Armours': ['Body Armour'], Boots: ['Boots'] });
    expect(built['Lesser Desert Rune']?.slotClasses).toEqual({ 'Martial Weapon': [], 'Wand or Staff': ['Wand', 'Staff'], Armour: [] });
    expect(built["Amanamu's Gaze"]?.slotIds).toEqual({ Helmets: 'Helmet', 'Body Armours': 'Body Armour', Boots: 'Boots' });
    const weapon = Object.values(built).find((rune) => 'Weapon' in rune.slotIds);
    expect(weapon?.slotIds['Weapon']).toBe('Martial Or Caster Weapon');
  });

  it('names the class flag a slot needs where its classes do not say it all: martial weapons and armour', () => {
    expect(built['Lesser Desert Rune']?.slotFlags).toEqual({ 'Martial Weapon': 'WEAPON', 'Wand or Staff': null, Armour: 'ARMOUR' });
    expect(built["Amanamu's Gaze"]?.slotFlags).toEqual({ Helmets: null, 'Body Armours': null, Boots: null });
    // Every slot that names no class needs a flag, but All Equipment, which goes on any item.
    const open = Object.values(built).flatMap((rune) => Object.keys(rune.slotClasses).filter((slot) => rune.slotClasses[slot]!.length === 0 && rune.slotFlags[slot] === null));
    expect([...new Set(open)]).toEqual(['All Equipment']);
  });

  it('names the art drawn in a socket holding an augment, from CustomSocketArt', () => {
    expect(built['Iron Rune']?.socketArt).toBe('Art/2DArt/UIImages/InGame/RuneSocketFilled');
    expect(built["Amanamu's Gaze"]?.socketArt).toBe('Art/2DArt/UIImages/InGame/AbyssSocketFilledAmanamu');
    // Seven idols have a row since 1.0.1; the three others have none.
    expect(built['Idol of Silk']?.socketArt).toBe('Art/2DArt/UIImages/InGame/AzmeriSocketFilledWildSpecial');
    expect(built['Hawk Idol']?.socketArt).toBeNull();
  });

  it("shows the art of its kind where the table has no row: as the game shows a Lesser Ward Rune, and an idol by its colour", () => {
    expect(built['Lesser Ward Rune']?.socketArtShown).toBe('Art/2DArt/UIImages/InGame/RuneSocketFilled');
    expect(['Hawk Idol', 'Panther Idol', 'Stoat Idol'].map((name) => built[name]?.socketArtShown)).toEqual([
      'Art/2DArt/UIImages/InGame/AzmeriSocketFilledPrimal',
      'Art/2DArt/UIImages/InGame/AzmeriSocketFilledWild',
      'Art/2DArt/UIImages/InGame/AzmeriSocketFilledVivid',
    ]);
    expect(built['Iron Rune']?.socketArtShown).toBe(built['Iron Rune']?.socketArt);
    // The four Carved idols are tagged rune, with no colour: none.
    expect(Object.entries(built).filter(([, rune]) => rune.socketArtShown === null).map(([name]) => name).sort()).toEqual([
      'Carved Cunning',
      'Carved Majesty',
      'Carved Mischief',
      'Carved Tenacity',
    ]);
  });

  it("says where an augment goes: the Aldur runes in no unique, a rune of an ordinary kind anywhere", () => {
    expect(built['Iron Rune']).toMatchObject({ canSocketInUniqueItems: true, canSocketInJewellery: true, canSocketInCorruptedSanctified: true });
    expect(built['Passion of Aldur']).toMatchObject({ canSocketInUniqueItems: false, canSocketInJewellery: false });
  });

  it('says which augments go in the Martial Artist\'s slots, as the table does: runes and four idols', () => {
    const martial = Object.entries(built).filter(([, rune]) => rune.canSocketInMartialArtistSlots);

    expect(martial).toHaveLength(132);
    expect(martial.filter(([, rune]) => rune.type !== 'Rune').map(([name]) => name).sort()).toEqual(['Bat Idol', 'Hawk Idol', 'Panther Idol', 'Stoat Idol']);
  });

  it('gives each slot of an effect its stats, the ones an item applies', () => {
    const iron = Object.entries(built).find(([name]) => name === 'Iron Rune')?.[1];

    expect(iron?.effectStats.map((entry) => entry.slot)).toEqual(iron?.effectsMarkup.map((line) => line.replace(/\[[^|\]]*\|?([^\]]*)\]/g, '$1').split(': ')[0]));
    expect(iron?.effectStats.flatMap((entry) => entry.stats.map((stat) => stat.stat))).toContain('local_physical_damage_+%');
    // Every rune with lines has stats behind each slot it names.
    expect(Object.values(built).filter((rune) => rune.effects.length > 0 && rune.effectStats.length === 0)).toEqual([]);
  });

  it('gives an augment its flavour text and whether it is socket-bound', () => {
    expect(built['Raven-Touched Shard']).toMatchObject({
      type: 'Congealed Mist',
      socketBound: true,
      flavourText:
        'It reached out a long, horrific limb, and touched it\nto my forehead. Awareness grew there. The truth.\nA window into limitless darkness... and loneliness.',
    });
    expect(built["Amanamu's Gaze"]).toMatchObject({
      socketBound: false,
      flavourText: 'The Liege of the Lightless seeks dominion for the authority it brings.',
    });
    expect(built['Lesser Desert Rune']).toMatchObject({ socketBound: false, flavourText: null });
  });

  it("leaves the description null where the game's data has none of its own", () => {
    expect(built['Desert Rune']?.description).toBeNull();
  });

  it('gives the warping runes the tags they give their item, as the game reads them', () => {
    const tags = Object.fromEntries(Object.entries(built).flatMap(([name, rune]) => (rune.itemTags ? [[name, rune.itemTags]] : [])));

    expect(tags).toEqual({
      "Uhtred's Sidereus": [{ slot: 'Boots', tags: ['chronomancy'] }],
      "Medved's Tending": [{ slot: 'Body Armours', tags: ['soul'] }],
      "Vorana's Carnage": [{ slot: 'Helmets', tags: ['berserking'] }],
      "Kolr's Hunt": [{ slot: 'Gloves', tags: ['marksman'] }],
      "Katla's Gloom": [{ slot: 'Gloves', tags: ['decay'] }],
      "Thrud's Might": [{ slot: 'Weapon', tags: ['destruction'] }],
    });
  });
});
