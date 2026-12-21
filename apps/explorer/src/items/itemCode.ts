import type { UniqueDefinition } from '@poe2-toolkit/item-core';
import { sourceSetup } from '../inspector/sourceSetup';
import type { ItemsPick } from './urlState';

/** The explicits of the pick, as the input spells them. */
function explicitsOf(pick: ItemsPick): string {
  return pick.mods.map(({ id, values }) => `{ id: ${JSON.stringify(id)}, values: [${values.join(', ')}] }`).join(', ');
}

/** The pieces of the sample for the augments in the item's sockets, all empty when it has none. */
function socketsCode(pick: ItemsPick & { item: string }, name: string) {
  const held = pick.sockets.flatMap((rune, at) => (rune === null ? [] : [[at, rune] as const]));

  if (held.length === 0) {
    return { imports: '', columns: '', extract: '', make: '', input: '', descriptions: 'descriptions' };
  }

  const jewels = pick.jewels.map((jewel) => (jewel === null ? 'null' : `{ base: ${JSON.stringify(jewel)}, rarity: 'rare' }`));
  const parts = [
    `base: ${name}`,
    ...(pick.baseVariant === null ? [] : [`baseVariant: ${JSON.stringify(pick.baseVariant)}`]),
    `rarity: '${pick.rarity}'`,
    `itemLevel: ${pick.itemLevel}`,
    ...(pick.rarity === 'normal' ? [] : [`explicits: [${explicitsOf(pick)}]`]),
    `sockets: ${JSON.stringify(pick.sockets)}`,
    ...(jewels.length > 0 ? [`jewels: [${jewels.join(', ')}]`] : []),
  ];

  return {
    imports: "\nimport { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';\nimport { assembleItem, socketedAugments } from '@poe2-toolkit/item-core';",
    columns: ', ...RUNE_COLUMNS',
    extract: '\nconst { data: runes, descriptions: runeDescriptions } = await extractRunes(source);',
    make: [
      '',
      "// item-core: the item put together from its parts, each checked by the game's rules (Cadigan's Epiphany destroys",
      "// the sockets of gloves to make a jewel socket); for an item the game cannot have it throws ItemPartsError, every",
      '// problem listed',
      `const made = assembleItem({ items, augments: runes, mods }, { ${parts.join(', ')} });`,
      'const { augments, augmentSlots } = socketedAugments({ items, augments: runes }, made);',
      '',
    ].join('\n'),
    input: ', augments, augmentSlots',
    // The augments' lines, summed with the item's mods, are written by their own description file too.
    descriptions: 'descriptions: [descriptions, runeDescriptions]',
  };
}

/** The calls that produce each tab of a pick: the item and the mods, the mods that can go on it, and its tooltip. */
export function itemCode(pick: ItemsPick & { item: string }, patch: string): string {
  const name = JSON.stringify(pick.item);
  const made = pick.rarity === 'normal' ? '' : `, rarity: '${pick.rarity}', explicits: [${explicitsOf(pick)}]`;
  const options = `${pick.advanced ? ', advanced: true' : ''}${pick.quality > 0 ? `, quality: ${pick.quality}` : ''}`;
  const sockets = socketsCode(pick, name);
  // The row of the base's name picked, read as the base (item-core's itemBase), else the base itself.
  const row =
    pick.baseVariant === null
      ? { imports: '', item: `items[${name}]!` }
      : { imports: "\nimport { itemBase } from '@poe2-toolkit/item-core';", item: `itemBase({ items }, { base: ${name}, baseVariant: ${JSON.stringify(pick.baseVariant)} })!` };

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { addableMods, gameTier, spawnWeight } from '@poe2-toolkit/mod-extractor/rolls';${row.imports}${sockets.imports}
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

${sourceSetup(patch, `[...ITEM_COLUMNS, ...MOD_COLUMNS${sockets.columns}, ...TOOLTIP_COLUMNS]`)}

// Extractors: the items (icons too: the items' and their granted skills'), the mods, the tooltip data
const { data: items } = await extractItems(source);
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: tooltipData } = await extractTooltips(source);${sockets.extract}
const baseVariants = items[${name}]!.baseVariants; // the rows of the base's name, each a base of its own (Shrine Sceptre's three Purities); null for one
const item = ${row.item}; // undefined for a name the data lacks; item.gearCategory: its slot, the sheet's filter
const variants = item.variants; // a unique's art variants, the first its icon; null on a base
const showIfEmpty = item.showIfEmpty; // whether the unique stash tab shows its empty slot, { standard, league }; null on a base
const internalName = item.internalName; // a unique's name in the game's data, which stays when the game renames it; null on a base

// The mods that can still go on it, by the game's rules, each with its tier and the weight it rolls with
const options = addableMods(item, mods, [${pick.mods.map(({ id }) => JSON.stringify(id)).join(', ')}], { rarity: '${pick.rarity === 'normal' ? 'rare' : pick.rarity}', itemLevel: ${pick.itemLevel} });
const offered = options.map((id) => ({ id, tier: gameTier(item, ladders, id), weight: spawnWeight(item, mods[id]!) }));
${sockets.make}
// Core: the tooltip as data; advanced: pin.frozen in a component switches to the Alt view while Alt is held
const tooltip = buildTooltip(
  { kind: 'item', name: ${name}, item, mods, ${sockets.descriptions}, modLadders: ladders, itemLevel: ${pick.itemLevel}${made}${options}${sockets.input} },
  tooltipData,
); // Tooltip`;
}

/**
 * The calls for a unique the explorer defines: its definition as an app supplies it, the item item-core makes of it at
 * the options picked, with the augments and the jewels in its sockets, and its tooltip.
 */
export function uniqueCode(pick: ItemsPick & { item: string }, definition: UniqueDefinition, patch: string): string {
  const name = JSON.stringify(pick.item);
  const picks = Object.keys(pick.picks).length === 0 ? '' : `, ${JSON.stringify(pick.picks)}`;
  const puts = pick.sockets.flatMap((rune, at) => (rune === null ? [] : [`made = socket(data, made, ${at}, ${JSON.stringify(rune)});`]));
  const jewels = pick.jewels.flatMap((jewel, at) =>
    jewel === null ? [] : [`made = socketJewel(data, made, ${at}, { base: ${JSON.stringify(jewel)}, rarity: 'rare', sockets: [] });`],
  );
  const options = `${pick.advanced ? ', advanced: true' : ''}${pick.quality > 0 ? `, quality: ${pick.quality}` : ''}`;

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { checkUniqueDefinitions, newUnique, socket, socketJewel, withQuality } from '@poe2-toolkit/item-core';
import type { UniqueDefinition } from '@poe2-toolkit/item-core';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';

${sourceSetup(patch, '[...ITEM_COLUMNS, ...MOD_COLUMNS, ...RUNE_COLUMNS, ...TOOLTIP_COLUMNS]')}

// Extractors: the items, the mods, the augments, the tooltip data
const { data: items } = await extractItems(source);
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: runes, descriptions: runeDescriptions } = await extractRunes(source);
const { data: tooltipData } = await extractTooltips(source);

// The game's data has no unique's base, mods or sockets: the app defines it (here from Path of Building), under the key
// item-extractor's uniqueList gives
const definition: UniqueDefinition = ${JSON.stringify(definition, null, 2)};
const data = { items, augments: runes, mods, uniques: [definition] };

console.log(checkUniqueDefinitions(data)); // []: it fits the data

// item-core: the unique at the options picked, its mods at the top of their ranges, its sockets and jewel sockets
let made = withQuality(data, newUnique(data, ${name}${picks}), ${pick.quality});
${[...puts, ...jewels].join('\n')}

// Core: its tooltip, its properties computed from its mods; its definition's ranges and text lines
const input = itemInstanceInput({ ...data, descriptions: [descriptions, runeDescriptions] }, made)!;
const tooltip = buildTooltip({ ...input, modLadders: ladders, itemLevel: ${pick.itemLevel}${options} }, tooltipData); // Tooltip
`;
}
