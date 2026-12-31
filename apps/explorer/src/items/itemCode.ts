import type { ItemMod, UniqueDefinition } from '@poe2-toolkit/item-core';
import { sourceSetup } from '../inspector/sourceSetup';
import type { ItemInput } from './itemBuild';
import type { ItemsPick } from './urlState';

/** The explicits of the pick, as the input spells them. */
function explicitsOf(pick: ItemsPick): string {
  return pick.mods
    .map(({ id, values, ...marks }) => `{ id: ${JSON.stringify(id)}, values: [${values.join(', ')}]${Object.keys(marks).map((mark) => `, ${mark}: true`).join('')} }`)
    .join(', ');
}

/** The pick's quality as the tooltip's input spells it, its kind an entry of item-extractor's `qualityTypes`. */
function qualityCode({ quality, qualityType }: ItemsPick): string {
  return quality === 0 ? '' : `, quality: ${quality}${qualityType === null ? '' : `, qualityType: qualityTypes[${JSON.stringify(qualityType)}]!`}`;
}

/** What the sample writes of the item's marks and enchantments. */
export type ItemMarks = Pick<ItemInput, 'corrupted' | 'twiceCorrupted' | 'mirrored' | 'hinekorasLock' | 'foil' | 'enchants' | 'passives'>;

/** The item's marks and enchantments as the tooltip's input has them; a notable is named by its passive, as tree-core's nodes do. */
function marksCode({ corrupted, twiceCorrupted, mirrored, hinekorasLock, foil, enchants, passives }: ItemMarks): string {
  const names = Object.entries(passives ?? {}).map(([skill, { name }]) => `${skill}: { name: ${JSON.stringify(name)} }`);

  return [
    ...(corrupted ? [', corrupted: true'] : []),
    ...(twiceCorrupted ? [', twiceCorrupted: true'] : []),
    ...(mirrored ? [', mirrored: true'] : []),
    ...(hinekorasLock ? [', hinekorasLock: true'] : []),
    ...(foil ? [', foil: true'] : []),
    ...(enchants === undefined ? [] : [`, enchants: ${JSON.stringify(enchants)}`]),
    ...(names.length === 0 ? [] : [`, passives: { ${names.join(', ')} }`]),
  ].join('');
}

/** What the sample takes of item-extractor: the kinds of quality too where the pick has one (the mods a Catalyst raises). */
const itemsExtracted = ({ qualityType }: ItemsPick): string => `{ data: items${qualityType === null ? '' : ', qualityTypes'} }`;

/** The pieces of the sample for the augments in the item's sockets, all empty when it has none. */
function socketsCode(pick: ItemsPick & { item: string }, name: string, { corrupted, twiceCorrupted, enchants }: ItemMarks) {
  const held = pick.sockets.flatMap((rune, at) => (rune === null ? [] : [[at, rune] as const]));

  if (held.length === 0) {
    return { imports: '', core: [], columns: '', extract: '', make: '', input: '', descriptions: 'descriptions', data: '', sockets: '[]' };
  }

  const jewels = pick.jewels.map((jewel) => (jewel === null ? 'null' : `{ base: ${JSON.stringify(jewel)}, rarity: 'rare' }`));
  const parts = [
    `base: ${name}`,
    ...(pick.baseVariant === null ? [] : [`baseVariant: ${JSON.stringify(pick.baseVariant)}`]),
    `rarity: '${pick.rarity}'`,
    `itemLevel: ${pick.itemLevel}`,
    ...(pick.rarity === 'normal' ? [] : [`explicits: [${explicitsOf(pick)}]`]),
    // The socket a corruption adds and the mods it lets on are there only on the corrupted item.
    ...(corrupted ? ['corrupted: true'] : []),
    ...(twiceCorrupted ? ['twiceCorrupted: true'] : []),
    ...(enchants === undefined ? [] : [`enchants: ${JSON.stringify(enchants)}`]),
    `sockets: ${JSON.stringify(pick.sockets)}`,
    ...(jewels.length > 0 ? [`jewels: [${jewels.join(', ')}]`] : []),
  ];

  return {
    imports: "\nimport { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';",
    core: ['assembleItem', 'socketedAugments'],
    columns: ', ...RUNE_COLUMNS',
    extract: '\nconst { data: runes, descriptions: runeDescriptions } = await extractRunes(source);',
    make: [
      '',
      "// item-core: the item put together from its parts, each checked by the game's rules (Cadigan's Epiphany destroys",
      "// the sockets of gloves to make a jewel socket); for an item the game cannot have it throws ItemPartsError, every",
      '// problem listed',
      `const made = assembleItem({ items, augments: runes, mods, modSources: [...essenceSources(mods), ...genesisTreeSources(mods), ...liquidEmotionSources(mods), ...stonefistSources(mods)], bones }, { ${parts.join(', ')} });`,
      'const { augments, augmentSlots } = socketedAugments({ items, augments: runes, mods }, made);',
      '',
      '// Back from its copied text (Ctrl+C), which names no augment: every way to fill its sockets that makes its "(rune)"',
      '// lines, as tooltip-core sums them; [made.sockets emptied] for none given',
      "const copied: string[] = []; // its copied text's lines that end in \"(rune)\"",
      'const ways = augmentsFromLines({ items, augments: runes, mods, descriptions: [descriptions, runeDescriptions] }, made, copied);',
      '',
    ].join('\n'),
    input: ', augments, augmentData: runes, augmentSlots',
    // The augments' lines, summed with the item's mods, are written by their own description file too.
    descriptions: 'descriptions: [descriptions, runeDescriptions]',
    // What the augments add to the item's prefixes and suffixes (Serle's Triumph).
    data: ', augments: runes',
    sockets: JSON.stringify(pick.sockets),
  };
}

/** What a jewel's instance holds beside its base and mods that its lines read: its quality, its corruption. */
function jewelMarks({ quality, qualityType }: ItemsPick, { corrupted, enchants }: ItemMarks): string {
  return [
    ...(quality === 0 ? [] : [`, quality: ${quality}${qualityType === null ? '' : `, qualityType: ${JSON.stringify(qualityType)}`}`]),
    ...(corrupted ? [', corrupted: true'] : []),
    ...(enchants === undefined ? [] : [`, enchants: ${JSON.stringify(enchants)}`]),
  ].join('');
}

/** The call that makes a jewel of `item` for a socket of the passive tree. */
const jewelCode = (data: string, item: string): string => `

// The jewel as a socket of the passive tree holds it (tree-core's allocation.jewels): its lines, and its circle's size from its mods
const jewel = jewelInfo(${data}, tooltipData, ${item}); // JewelInfo | null`;

/** The call that lists what `item` gives, and its totals. */
const statsCode = (data: string, item: string): string => `

// item-core: what the item gives, each value with the mod, the augment or the jewel it comes from, and the sums by stat id
const stats = itemStats(${data}, ${item}); // ItemStat[]
const totals = statTotals(stats); // Record<string, number>`;

/** `made` with the marks its parts did not have. */
const madeCode = (marks: string): string => (marks === '' ? 'made' : `{ ...made${marks} }`);

/** The calls that produce each tab of a pick: the item and the mods, the mods that can go on it, and its tooltip. */
export function itemCode(pick: ItemsPick & { item: string }, patch: string, marks: ItemMarks = {}, jewel = false): string {
  const name = JSON.stringify(pick.item);
  const made = pick.rarity === 'normal' ? '' : `, rarity: '${pick.rarity}', explicits: [${explicitsOf(pick)}]`;
  const options = `${pick.advanced ? ', advanced: true' : ''}${qualityCode(pick)}${marksCode(marks)}`;
  const sockets = socketsCode(pick, name, marks);
  // The row of the base's name picked, read as the base (item-core's itemBase), else the base itself.
  const row =
    pick.baseVariant === null
      ? { core: [], item: `items[${name}]!`, read: `base: ${name}` }
      : { core: ['itemBase'], item: `itemBase({ items }, { base: ${name}, baseVariant: ${JSON.stringify(pick.baseVariant)} })!`, read: `base: ${name}, baseVariant: ${JSON.stringify(pick.baseVariant)}` };
  const core = ['affixLimits', 'itemStats', 'statTotals', ...row.core, ...sockets.core].sort();
  const kinds = pick.qualityType === null ? '' : ', qualityTypes';
  const literal = `{ ${row.read}, rarity: '${pick.rarity}', sockets: []${pick.rarity === 'normal' ? '' : `, explicits: [${explicitsOf(pick)}]`}${jewelMarks(pick, marks)} }`;
  const rarity = pick.rarity === 'normal' ? 'rare' : pick.rarity;

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { addableMods, essenceSources, gameTier, genesisTreeSources, liquidEmotionSources, rollWeight, stonefistSources } from '@poe2-toolkit/mod-extractor/rolls';
import { ${core.join(', ')} } from '@poe2-toolkit/item-core';${sockets.imports}
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { ${sockets.imports === '' ? '' : 'augmentsFromLines, '}buildTooltip${jewel ? ', jewelInfo' : ''} } from '@poe2-toolkit/tooltip-core';

${sourceSetup(patch, `[...ITEM_COLUMNS, ...MOD_COLUMNS${sockets.columns}, ...TOOLTIP_COLUMNS]`)}

// Extractors: the items (icons too: the items' and their granted skills'), the mods, the tooltip data
const ${itemsExtracted(pick)} = await extractItems(source);
const { data: mods, descriptions, ladders, bones } = await extractMods(source);
const { data: tooltipData } = await extractTooltips(source);${sockets.extract}
const baseVariants = items[${name}]!.baseVariants; // the rows of the base's name, each a base of its own (Shrine Sceptre's three Purities); null for one
const item = ${row.item}; // undefined for a name the data lacks; item.gearCategory: its slot, the sheet's filter
const variants = item.variants; // a unique's art variants, the first its icon; null on a base
const showIfEmpty = item.showIfEmpty; // whether the unique stash tab shows its empty slot, { standard, league }; null on a base
const internalName = item.internalName; // a unique's name in the game's data, which stays when the game renames it; null on a base

// The mods that can still go on it, by the game's rules, each with its tier and the weight it rolls with (0: a bone or an essence alone puts it on)
// limits: the prefixes and suffixes its rarity takes, with what its implicits and augments allow (a Dusk Amulet's 4 + 2, one suffix more with Serle's Triumph, a rare jewel's 2 + 2)
// sources: the ways mods go on items their spawn weights keep them off; an essence's, the Genesis Tree's, a Liquid Emotion's and Fists of Stone's here, the last two by the base's name; an app adds its own
// bones: what desecrates a rare item; an Altered Collarbone's mods go on jewellery only with them
const limits = affixLimits({ items, mods${sockets.data} }, { ${row.read}, rarity: '${rarity}', sockets: ${sockets.sockets}${marks.corrupted ? ', corrupted: true' : ''} }, '${rarity}');
const options = addableMods({ ...item, base: ${name} }, mods, [${pick.mods.map(({ id }) => JSON.stringify(id)).join(', ')}], { rarity: '${rarity}', itemLevel: ${pick.itemLevel}, limits, sources: [...essenceSources(mods), ...genesisTreeSources(mods), ...liquidEmotionSources(mods), ...stonefistSources(mods)], bones${pick.mods.some(({ desecrated }) => desecrated) ? ', desecrated: true' : ''} });
const offered = options.map((id) => ({ id, tier: gameTier(item, ladders, id, bones), weight: rollWeight(item, mods[id]!, ${pick.itemLevel}) }));
${sockets.make}
// Core: the tooltip as data; advanced: pin.frozen in a component switches to the Alt view while Alt is held
const tooltip = buildTooltip(
  { kind: 'item', name: ${name}, item, mods, ${sockets.descriptions}, modLadders: ladders, bones, itemLevel: ${pick.itemLevel}${made}${options}${sockets.input} },
  tooltipData,
); // Tooltip${jewel ? jewelCode(`{ items, augments: {}, mods, descriptions${kinds} }`, literal) : ''}${statsCode(`{ items, augments: ${sockets.imports === '' ? '{}' : 'runes'}, mods${kinds} }`, sockets.imports === '' ? literal : madeCode(jewelMarks(pick, marks)))}`;
}

/**
 * The calls for a unique the explorer defines: its definition as an app supplies it, the item item-core makes of it at
 * the options picked, with the augments and the jewels in its sockets, and its tooltip. With `explicits`, those of a unique
 * with Vaal unique modifiers, it is put together from its parts.
 */
export function uniqueCode(pick: ItemsPick & { item: string }, definition: UniqueDefinition, patch: string, marks: ItemMarks = {}, jewel = false, explicits: readonly ItemMod[] | null = null): string {
  const name = JSON.stringify(pick.item);
  const picks = Object.keys(pick.picks).length === 0 ? '' : `, ${JSON.stringify(pick.picks)}`;
  const held = pick.sockets.flatMap((rune, at) => (rune === null ? [] : [`made = socket(data, made, ${at}, ${JSON.stringify(rune)});`]));
  // A corrupted item holds augments that went in before, which socket lets in no more: withAugments keeps them.
  const corrupted = marks.corrupted === true && held.length > 0;
  const puts = corrupted
    ? [
        `made = withSockets({ ...made, corrupted: true, enchants: ${JSON.stringify(marks.enchants ?? [])} }, ${pick.sockets.length});`,
        `made = withAugments(data, made, ${JSON.stringify(pick.sockets)}); // the augments that went in before it was corrupted too`,
      ]
    : held;
  const jewels = pick.jewels.flatMap((jewel, at) =>
    jewel === null ? [] : [`made = socketJewel(data, made, ${at}, { base: ${JSON.stringify(jewel)}, rarity: 'rare', sockets: [] });`],
  );
  const options = `${pick.advanced ? ', advanced: true' : ''}${qualityCode(pick)}${marksCode(marks)}`;
  const kinds = pick.qualityType === null ? '' : ', qualityTypes';
  // A skill line names a gem: gem-extractor's gems name it in the tooltip.
  const skills = [...(definition.implicits ?? []), ...definition.explicits].some((line) => line.skill !== undefined);
  const gems = skills
    ? {
        imports: "\nimport { extractGems, GGPK_COLUMNS as GEM_COLUMNS } from '@poe2-toolkit/gem-extractor';",
        columns: ', ...GEM_COLUMNS',
        extract: '\nconst { data: gemData } = await extractGems(source); // the skill gems its skill lines name',
        data: ', gems: gemData.gems',
      }
    : { imports: '', columns: '', extract: '', data: '' };

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';${gems.imports}
import { ${explicits === null ? '' : 'assembleItem, '}checkUniqueDefinitions, itemStats, ${explicits === null ? 'newUnique, ' : ''}${corrupted ? '' : 'socket, '}socketJewel, statTotals, ${corrupted ? 'withAugments, ' : ''}withQuality${corrupted ? ', withSockets' : ''} } from '@poe2-toolkit/item-core';
import type { UniqueDefinition } from '@poe2-toolkit/item-core';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';
import { buildTooltip, itemInstanceInput, itemSkillLines${jewel ? ', jewelInfo' : ''} } from '@poe2-toolkit/tooltip-core';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';

${sourceSetup(patch, `[...ITEM_COLUMNS, ...MOD_COLUMNS, ...RUNE_COLUMNS, ...TOOLTIP_COLUMNS${gems.columns}]`)}

// Extractors: the items, the mods, the augments, the tooltip data
const ${itemsExtracted(pick)} = await extractItems(source);
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: runes, descriptions: runeDescriptions } = await extractRunes(source);
const { data: tooltipData } = await extractTooltips(source);${gems.extract}

// The game's data has no unique's base, mods or sockets: the app defines it (here from Path of Building), under the key
// item-extractor's uniqueList gives
const definition: UniqueDefinition = ${JSON.stringify(definition, null, 2)};
const data = { items, augments: runes, mods, uniques: [definition]${gems.data} };

console.log(checkUniqueDefinitions(data)); // []: it fits the data

// item-core: the unique at the options picked, ${explicits === null ? 'its mods at the top of their ranges' : 'up to two of its mods replaced by a Vaal Cultivation Orb (ItemPartsError for what the orb does not do)'}, its sockets and jewel sockets
let made = withQuality(data, ${explicits === null ? `newUnique(data, ${name}${picks})` : `assembleItem(data, { unique: ${name}${picks === '' ? '' : `, picks: ${JSON.stringify(pick.picks)}`}, corrupted: true, explicits: ${JSON.stringify(explicits)} })`}, ${pick.quality});
${[...puts, ...jewels].join('\n')}

// Core: its tooltip, its properties computed from its mods; its definition's ranges, text lines and skills
const input = itemInstanceInput({ ...data, descriptions: [descriptions, runeDescriptions] }, made)!;
const tooltip = buildTooltip({ ...input, modLadders: ladders, itemLevel: ${pick.itemLevel}${options} }, tooltipData); // Tooltip

// Its "Grants Skill" lines on their own, as its tooltip draws them, for a text of the item outside the tooltip
const skillLines = itemSkillLines(input, tooltipData).map((line) => line.filter((span) => !span.image).map((span) => span.text).join('').trim());${jewel ? jewelCode(`{ ...data, descriptions${kinds} }`, madeCode(jewelMarks(pick, marks))) : ''}${statsCode(kinds === '' ? 'data' : `{ ...data${kinds} }`, madeCode(jewelMarks(pick, marks)))}
`;
}
