// @vitest-environment node
/**
 * The code each sheet's Code tab shows compiles as it stands, under the strictest settings an app has (indexed access
 * that may be undefined, optional properties that take no undefined). Each sample is written next to the explorer, where
 * the toolkit's packages resolve, and type-checked against their built declarations: `npm run build` first.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TreeData } from '@poe2-toolkit/tree-core';
import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';
import { atlasCode } from '../src/atlas/atlasCode';
import { augmentCode } from '../src/augments/augmentCode';
import { classCode } from '../src/classes/classCode';
import { SAMPLE_UNIQUES } from '../src/data/sampleUniques';
import { bundleCode, gemCode } from '../src/gems/gemCode';
import { itemCode, uniqueCode } from '../src/items/itemCode';
import { NO_ITEM } from '../src/items/urlState';
import { modCode } from '../src/mods/modCode';
import { paperdollCode } from '../src/paperdoll/paperdollCode';
import { NO_PICK } from '../src/paperdoll/urlState';
import { skillpanelCode } from '../src/skillpanel/skillpanelCode';
import { NO_SKILL } from '../src/skillpanel/urlState';
import { tooltipCode } from '../src/tooltips/tooltipCode';
import { codeSample, questRewardCode, questRewardsCode, treeStatsCode } from '../src/tree/codeSample';
import { withSampleJewel } from '../src/tree/sampleJewels';
import { gemsJson } from './gemFixture';
import { RUNE } from './runeFixture';

const DIR = fileURLToPath(new URL('../.code-samples/', import.meta.url));
const PATCH = '1.0.0.3.3';
/** An item as the paper doll's example makes it: rolled mods, an augment in a socket, an implicit as rolled. */
const EXAMPLE_ARMOUR = {
  base: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8',
  rarity: 'rare' as const,
  sockets: [RUNE.iron, null],
  explicits: [{ id: 'LocalIncreasedPhysicalDamageReductionRatingPercent1', values: [20] }],
  implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }],
};

/** Tabula Rasa as the paper doll's example makes it: its six jewel sockets, a Ruby in the first. */
const EXAMPLE_TABULA = {
  base: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase',
  rarity: 'unique' as const,
  unique: 'Tabula Rasa',
  sockets: [],
  jewels: [{ base: 'Metadata/Items/Jewels/JewelStr', rarity: 'rare' as const, sockets: [] }, null, null, null, null, null],
};

/** A skill of the skills sheet's example. */
const EXAMPLE_SKILLS = [{ skill: { gem: 'Metadata/Items/Gem/SkillGemBonestorm', level: 5, supports: ['Metadata/Items/Gem/SupportGemBurgeon', null] }, weaponSet: 1 as const }, { skill: null }, { skill: { gem: 'Metadata/Items/Gems/SkillGemExsanguinate', level: 13, levelFromGlobalModifiers: 3, source: 'passive' as const, supports: [] } }];

/** The marks of an item a corruption put a mod on. */
const CORRUPTED = { corrupted: true, enchants: [{ id: 'CorruptionIncreasedLife1', values: [40] }] };

const SAMPLES: Record<string, string> = {
  'tree-node.tsx': codeSample(53294, PATCH, { classId: 1, allocated: [53294] }, true),
  'tree-attribute.tsx': codeSample(722, PATCH, { classId: 1, ascendId: 'Pathfinder', allocated: [722, 46454], variantChoices: { 722: 46793 } }, false, true),
  'tree-attribute-strength.tsx': codeSample(722, PATCH, { classId: 1, allocated: [722], attributeChoices: { 722: 'str' } }, false, true),
  'tree-jewel.tsx': codeSample(42961, PATCH, withSampleJewel({ nodes: { 42961: { isJewelSocket: true } } } as unknown as TreeData, { classId: 1, allocated: [] }, 42961, 'Time-Lost Ruby (Small)')),
  'item-catalyst.tsx': itemCode({ ...NO_ITEM, item: 'Gold Ring', rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }], quality: 20, qualityType: 'JewelleryQualityMana' }, PATCH),
  'item-enchants.tsx': itemCode({ ...NO_ITEM, item: 'Jade Amulet', rarity: 'rare' }, PATCH, {
    corrupted: true,
    twiceCorrupted: true,
    mirrored: true,
    enchants: [{ id: 'GrantedPassive', values: [57190] }, { id: 'CorruptionIncreasedSpirit1', values: [28] }],
    passives: { 57190: { name: 'Doomsayer' } },
  }),
  'item-corrupted.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', rarity: 'rare', sockets: [RUNE.tending, null, RUNE.iron] }, PATCH, { ...CORRUPTED, twiceCorrupted: true }),
  'item-corrupted-unique.tsx': uniqueCode(
    { ...NO_ITEM, item: "Atziri's Splendour", sockets: ['Soul Core of Tacati', null, null, null, null, null] },
    SAMPLE_UNIQUES.find(({ unique }) => unique === "Atziri's Splendour")!,
    PATCH,
    CORRUPTED,
  ),
  'item-foil.tsx': uniqueCode({ ...NO_ITEM, item: 'Tabula Rasa' }, SAMPLE_UNIQUES[0]!, PATCH, { foil: true }),
  'item-vaal.tsx': uniqueCode(
    { ...NO_ITEM, item: "Atziri's Splendour", picks: { defence: 'armour' }, sockets: ['Soul Core of Tacati'] },
    SAMPLE_UNIQUES.find(({ unique }) => unique === "Atziri's Splendour")!,
    PATCH,
    { corrupted: true, hinekorasLock: true },
    false,
    [{ id: 'UniqueMutatedVaalAtziriSplendourArmour1', values: [150] }],
  ),
  'item-lock.tsx': itemCode({ ...NO_ITEM, item: 'Gold Ring' }, PATCH, { hinekorasLock: true }),
  'tree-stats.tsx': treeStatsCode(PATCH, { classId: 1, allocated: [722], attributeChoices: { 722: 'str' } }),
  'tree-quest-rewards.tsx': questRewardsCode(PATCH),
  'tree-quest-reward.tsx': questRewardCode(34570, PATCH, { classId: 0, allocated: [] }),
  'tree-quest-reward-strength.tsx': questRewardCode(34570, PATCH, { classId: 0, allocated: [722], attributeChoices: { 722: 'str' } }),
  'tree-quest-reward-pick.tsx': questRewardCode(52660, PATCH, { classId: 0, allocated: [52660], variantChoices: { 52660: 51539 } }),
  'atlas-tree.tsx': atlasCode('Breach', null, { allocated: [] }, PATCH),
  'atlas-node.tsx': atlasCode('Abyss', 35469, { allocated: [] }, PATCH),
  'atlas-option.tsx': atlasCode('Abyss', 35469, { allocated: [35469], variantChoices: { 35469: 1400 } }, PATCH, 1400),
  'class-hub.tsx': classCode({ kind: 'hub' }, 1, PATCH),
  'class-class.tsx': classCode({ kind: 'class', classId: 1 }, 1, PATCH),
  'class-ascendancy.tsx': classCode({ kind: 'ascendancy', classId: 1, ascendancy: 'Deadeye' }, 1, PATCH),
  'gem-bundle.tsx': bundleCode(PATCH),
  ...Object.fromEntries(Object.entries(gemsJson()).flatMap(([key, gem], i) => [[`gem-${i}.tsx`, gemCode(key, gem, 1, i % 2 === 0, PATCH)]])),
  'tooltip-node.tsx': tooltipCode({ kind: 'node', skill: 53294 }, PATCH),
  'tooltip-keyword.tsx': tooltipCode({ kind: 'keyword', id: 'Ignite' }, PATCH),
  'tooltip-gem.tsx': tooltipCode({ kind: 'gem', key: 'Metadata/Items/Gem/SkillGemFireball', level: 5 }, PATCH),
  'tooltip-gem-range.tsx': tooltipCode({ kind: 'gem', key: 'Metadata/Items/Gem/SkillGemFireball', level: null }, PATCH),
  'tooltip-gem-levels.tsx': tooltipCode({ kind: 'gem', key: 'Metadata/Items/Gem/SkillGemFireball', level: 13, globalLevels: 3 }, PATCH),
  'tooltip-gem-corrupted.tsx': tooltipCode({ kind: 'gem', key: 'Metadata/Items/Gem/SkillGemFireball', level: 18, quality: 23, corruption: -1, twiceCorrupted: true, advanced: true }, PATCH),
  'tooltip-augment.tsx': tooltipCode({ kind: 'augment', id: RUNE.desert, socketed: true, bonded: true, slot: 'Armour' }, PATCH),
  'tooltip-item.tsx': tooltipCode({ kind: 'item', id: 'Metadata/Items/Armours/Shields/FourShieldStrInt3', advanced: true, quality: 20, showProblems: true }, PATCH),
  'tooltip-unique.tsx': tooltipCode({ kind: 'item', id: 'The Immortan', advanced: false, quality: 0 }, PATCH, true),
  'item-normal.tsx': itemCode({ ...NO_ITEM, item: 'Heavy Belt' }, PATCH),
  'item-sockets.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', rarity: 'rare', sockets: [RUNE.iron, null, RUNE.desert] }, PATCH),
  'item-jewel.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Jewels/JewelRadiusStr', rarity: 'rare', mods: [{ id: 'JewelRadiusWarcrySpeed', values: [2] }] }, PATCH, {}, true),
  'item-jewel-normal.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Jewels/JewelStr' }, PATCH, {}, true),
  'item-unknown-unique.tsx': itemCode({ ...NO_ITEM, item: 'The Immortan' }, PATCH, {}, false, true),
  'item-variant.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Rings/FourRing13b' }, PATCH),
  'item-variant-sockets.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre6b', rarity: 'magic', sockets: [RUNE.iron] }, PATCH),
  'item-unique.tsx': uniqueCode(
    { ...NO_ITEM, item: "Atziri's Splendour", picks: { defence: 'armour' }, sockets: ['Soul Core of Tacati'], jewels: [], quality: 20, advanced: true, showProblems: true },
    SAMPLE_UNIQUES.find(({ unique }) => unique === "Atziri's Splendour")!,
    PATCH,
  ),
  'item-jewel-worn.tsx': itemCode(
    { ...NO_ITEM, item: 'Metadata/Items/Jewels/JewelStr', rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }], quality: 20, qualityType: 'CurrencyJewelQualityMana' },
    PATCH,
    { corrupted: true, enchants: [{ id: 'CorruptionLife1', values: [5] }] },
    true,
  ),
  'item-spectrum-worn.tsx': uniqueCode(
    { ...NO_ITEM, item: 'Grand Spectrum', quality: 20, qualityType: 'CurrencyJewelQualityMana' },
    SAMPLE_UNIQUES.find(({ unique }) => unique === 'Grand Spectrum')!,
    PATCH,
    { corrupted: true },
    true,
  ),
  'item-spectrum.tsx': uniqueCode({ ...NO_ITEM, item: 'Grand Spectrum' }, SAMPLE_UNIQUES.find(({ unique }) => unique === 'Grand Spectrum')!, PATCH, {}, true),
  'item-tabula.tsx': uniqueCode({ ...NO_ITEM, item: 'Tabula Rasa', jewels: ['Metadata/Items/Jewels/JewelStr'] }, SAMPLE_UNIQUES[0]!, PATCH),
  'item-grasp.tsx': uniqueCode({ ...NO_ITEM, item: 'Grasp of Undeath' }, SAMPLE_UNIQUES.find(({ unique }) => unique === 'Grasp of Undeath')!, PATCH),
  'item-jewels.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Armours/Gloves/FourGlovesStr1', rarity: 'rare', sockets: [RUNE.epiphany], jewels: ['Metadata/Items/Jewels/JewelStr'] }, PATCH),
  'paperdoll-doll.tsx': paperdollCode(NO_PICK, null, PATCH, {}),
  'paperdoll-item.tsx': paperdollCode({ ...NO_PICK, slot: 'BodyArmour1', socket: null, set: 2 }, null, PATCH, { BodyArmour1: EXAMPLE_ARMOUR }),
  'paperdoll-jewels.tsx': paperdollCode({ ...NO_PICK, slot: 'BodyArmour1', socket: null, set: 1 }, null, PATCH, { BodyArmour1: EXAMPLE_TABULA }),
  'paperdoll-third.tsx': paperdollCode({ ...NO_PICK, set: 3, sets: 3, ring3: true, charm: true, rules: ['giantsBlood'] }, null, PATCH, {}),
  'paperdoll-tattoos.tsx': paperdollCode({ ...NO_PICK, tattoos: true, rules: ['giantsBlood'] }, null, PATCH, {}),
  'paperdoll-planner.tsx': paperdollCode({ ...NO_PICK, charm: true, show: ['charms', 'limbs'] }, null, PATCH, {}),
  'paperdoll-augment.tsx': paperdollCode({ ...NO_PICK, slot: 'BodyArmour1', socket: 1, set: 1 }, RUNE.ward, PATCH, { BodyArmour1: EXAMPLE_ARMOUR }),
  'skills-window.tsx': skillpanelCode(NO_SKILL, EXAMPLE_SKILLS, PATCH),
  'skills-skill.tsx': skillpanelCode({ skill: 0, socket: null }, EXAMPLE_SKILLS, PATCH),
  'skills-levels.tsx': skillpanelCode({ skill: 2, socket: null }, EXAMPLE_SKILLS, PATCH),
  'skills-socket.tsx': skillpanelCode({ skill: 0, socket: 1 }, EXAMPLE_SKILLS, PATCH),
  // A place the example has no skill at: the window alone.
  'skills-none.tsx': skillpanelCode({ skill: 9, socket: null }, EXAMPLE_SKILLS, PATCH),
  'skills-empty.tsx': skillpanelCode({ skill: 1, socket: null }, EXAMPLE_SKILLS, PATCH),
  'augment-base.tsx': augmentCode(RUNE.desert, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', PATCH),
  'augment-alone.tsx': augmentCode(RUNE.desert, null, PATCH),
  'mod-base.tsx': modCode('IncreasedMana1', [12], 'Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1', PATCH),
  'mod-alone.tsx': modCode('Hybrid1', [7, 6], null, PATCH),
  'item-marks.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1', rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11], fractured: true, crafted: true }, { id: 'CastSpeed1', values: [9], desecrated: true }] }, PATCH),
  'item-rare.tsx': itemCode({ ...NO_ITEM, item: 'Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1', rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }], advanced: true, quality: 20 }, PATCH),
};

afterAll(() => rmSync(DIR, { recursive: true, force: true }));

describe('the Code tab of every sheet', () => {
  it('compiles as it stands, under strict settings', () => {
    rmSync(DIR, { recursive: true, force: true });
    mkdirSync(DIR, { recursive: true });
    writeFileSync(join(DIR, 'package.json'), '{ "type": "module" }\n');

    for (const [name, code] of Object.entries(SAMPLES)) {
      writeFileSync(join(DIR, name), code);
    }

    const program = ts.createProgram(
      Object.keys(SAMPLES).map((name) => join(DIR, name)),
      {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        jsx: ts.JsxEmit.ReactJSX,
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: true,
        noEmit: true,
        types: ['node'],
      },
    );
    const errors = ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) => `${diagnostic.file?.fileName.split('/').at(-1)}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`);

    expect(errors).toEqual([]);
  }, 60_000);
});
