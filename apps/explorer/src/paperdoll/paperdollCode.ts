import { sourceSetup } from '../inspector/sourceSetup';
import { SAMPLE } from './sampleEquipment';
import type { PaperdollPick } from './urlState';

/** The tooltip lines of the sample for the pick: the item's, or the augment's in its socket; none without a pick. */
function tooltipCode(pick: PaperdollPick, augment: string | null): string {
  if (pick.slot === null) {
    return '';
  }

  const slot = JSON.stringify(pick.slot);
  const picked = `
// The slot picked, and its tooltip
const picked = scene.slots.find((slot) => slot.id === ${slot})?.item; // SceneItem: its art and its sockets placed`;

  if (pick.socket === null || augment === null) {
    return `${picked}
const input = picked && itemInstanceInput(data, picked.item);
const tooltip = input ? buildTooltip(input, tooltipData) : null; // Tooltip`;
  }

  const name = JSON.stringify(augment);

  return `${picked}
const augment = augments[${name}]!;
// The augment as the game shows it in that item's socket: its lines for the item's slots
const slots = picked ? augmentSlots(items[picked.item.base]!, augment) : [];
const tooltip = buildTooltip({ kind: 'augment', name: ${name}, augment, socketed: { slots } }, tooltipData); // Tooltip`;
}

/** The calls that produce each tab: the extractors' data, the example's items, the scene, a tooltip, the drawn doll. */
export function paperdollCode(pick: PaperdollPick, augment: string | null, patch: string): string {
  const equipment = SAMPLE.map(({ slot, base, augments = [], implicits }) => {
    const made = `withAugments(data, newItem(data, ${JSON.stringify(base)}, 'rare'), ${JSON.stringify(augments)})`;
    const rolled = implicits === undefined ? made : `{ ...${made}, implicits: ${JSON.stringify(implicits)} }`;

    return `  ${slot}: ${rolled},`;
  }).join('\n');

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import { augmentSlots, newItem, withAugments } from '@poe2-toolkit/item-core';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { buildScene } from '@poe2-toolkit/paperdoll-core';
import { extractPaperdoll, GGPK_COLUMNS as PAPERDOLL_COLUMNS } from '@poe2-toolkit/paperdoll-extractor';
import { PaperdollView } from '@poe2-toolkit/paperdoll-react';
import { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';

${sourceSetup(patch, '[...PAPERDOLL_COLUMNS, ...ITEM_COLUMNS, ...MOD_COLUMNS, ...RUNE_COLUMNS, ...TOOLTIP_COLUMNS]')}

// Extractors: the panel, the items, the mods, the augments (their socket art too), the tooltip data; each with its icons
const { data: layout } = await extractPaperdoll(source);
const { data: items } = await extractItems(source);
const { data: mods, descriptions, ladders } = await extractMods(source);
const { data: augments, descriptions: augmentDescriptions } = await extractRunes(source);
const { data: tooltipData } = await extractTooltips(source);
const data = { layout, items, augments, mods, descriptions: [descriptions, augmentDescriptions], modLadders: ladders };

// item-core: the example's items, each a rare of its base, the augments where the game's rules let them in
const equipment = {
${equipment}
};

// Core: the panel with the items in it, weapon set ${pick.set} shown
const scene = buildScene(data, equipment, ${pick.set});
${tooltipCode(pick, augment)}

// React: the doll drawn (its tooltips prop shows an item's and an augment's tooltip on hover)
export function Doll() {
  const art = (reference: string) => \`/art/\${iconFile(reference)}\`;

  return <PaperdollView scene={scene} artUrl={art} width={490} />;
}`;
}
