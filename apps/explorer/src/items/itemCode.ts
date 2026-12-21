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

  const puts = held.map(([at, rune]) => `made = socket({ items, augments: runes }, made, ${at}, ${JSON.stringify(rune)});`);
  // The jewel sockets an augment made (Cadigan's Epiphany), each jewel a rare one of its base.
  const jewels = pick.jewels.flatMap((jewel, at) =>
    jewel === null ? [] : [`made = socketJewel({ items, augments: runes }, made, ${at}, { base: ${JSON.stringify(jewel)}, rarity: 'rare', sockets: [] });`],
  );

  return {
    imports: `\nimport { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';\nimport { newItem, socket, socketedAugments${jewels.length > 0 ? ', socketJewel' : ''} } from '@poe2-toolkit/item-core';`,
    columns: ', ...RUNE_COLUMNS',
    extract: '\nconst { data: runes, descriptions: runeDescriptions } = await extractRunes(source);',
    make: [
      '',
      "// item-core: the item with the augments in its sockets, each where the game's rules let it in",
      `let made = newItem({ items, augments: runes }, ${name}, '${pick.rarity}');`,
      ...puts,
      ...jewels,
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

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { addableMods, gameTier, spawnWeight } from '@poe2-toolkit/mod-extractor/rolls';${sockets.imports}
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

${sourceSetup(patch, `[...ITEM_COLUMNS, ...MOD_COLUMNS${sockets.columns}, ...TOOLTIP_COLUMNS]`)}

// Extractors: the items (icons too: the items' and their granted skills'), the mods, the tooltip data
const { data: items } = await extractItems(source);
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: tooltipData } = await extractTooltips(source);${sockets.extract}
const item = items[${name}]!; // undefined for a name the data lacks; item.gearCategory: its slot, the sheet's filter
const variants = item.variants; // a unique's art variants, the first its icon; null on a base
const showIfEmpty = item.showIfEmpty; // whether the unique stash tab shows its empty slot, { standard, league }; null on a base
const internalName = item.internalName; // a unique's name in the game's data, which stays when the game renames it; null on a base
const jewelSockets = item.jewelSockets; // a unique's own jewel sockets, { count, only }: Tabula Rasa's six; null on a base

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
