import type { Equipment } from '@poe2-toolkit/paperdoll-scene';
import { sourceSetup } from '../inspector/sourceSetup';
import { SAMPLE_TATTOOS } from './sampleEquipment';
import { SHOWN_SLOTS } from './shownKinds';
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

  const id = JSON.stringify(augment);

  return `${picked}
const augment = augments[${id}]!;
// The augment as the game shows it in that item's socket: its lines for the item's slots
const slots = picked ? itemAugmentSlots(data, picked.item, augment) : [];
const tooltip = buildTooltip({ kind: 'augment', id: ${id}, augmentData: augments, socketed: { slots } }, tooltipData); // Tooltip`;
}

/** What the character has of what only some have, as an options object's fields. */
function characterOptions(pick: PaperdollPick): string[] {
  return [
    ...(pick.sets === 3 ? ['weaponSets: 3'] : []),
    ...(pick.ring3 ? ['thirdRing: true'] : []),
    ...(pick.charm ? ['charmSlots: 1'] : []),
    ...(pick.tattoos ? ['tattoos: true'] : []),
    ...(pick.rules.length > 0 ? [`offHandRules: [${pick.rules.map((rule) => `'${rule}'`).join(', ')}]`] : []),
  ];
}

/** The same after another field, with the runes on the body: what `equipmentStats` takes. */
const statsOptions = (pick: PaperdollPick): string => withRunes(characterOptions(pick).map((option) => `, ${option}`).join(''));

/**
 * `buildScene`'s options for what the character has of what only some have, and the slots shown on request beside those
 * the game would show; none for the common two sets and two rings.
 */
function sceneOptions(pick: PaperdollPick): string {
  const options = characterOptions(pick);
  const has = options.length === 0 ? '' : `, { ${options.join(', ')} }`;

  if (pick.show.length === 0) {
    return has;
  }

  const asked = pick.show.flatMap((kind) => SHOWN_SLOTS[kind]).map((slot) => `'${slot}'`);

  return `, { ${[...options, `slots: [...shownSlots(data, equipment${has}), ${asked.join(', ')}]`].join(', ')} }`;
}

/** The options with the example's runes on the body, which the scene draws. */
function withRunes(options: string): string {
  return options.replace('tattoos: true', `tattoos: true, tattooedRunes: ${JSON.stringify(SAMPLE_TATTOOS)}`);
}

/** The calls that produce each tab: the extractors' data, the example's items, the scene, a tooltip, the drawn doll. */
export function paperdollCode(pick: PaperdollPick, augment: string | null, patch: string, equipment: Equipment): string {
  const items = Object.entries(equipment)
    .map(([slot, item]) => `  ${slot}: ${JSON.stringify(item)},`)
    .join('\n');

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import { itemAugmentSlots, statTotals } from '@poe2-toolkit/item-core';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';
import { characterResistances, equipmentStats, wornEquipment } from '@poe2-toolkit/paperdoll-core';
import type { Equipment } from '@poe2-toolkit/paperdoll-core';
import { extractPaperdoll, GGPK_COLUMNS as PAPERDOLL_COLUMNS } from '@poe2-toolkit/paperdoll-extractor';
import { PaperdollView } from '@poe2-toolkit/paperdoll-react';
import { buildScene${pick.show.length > 0 ? ', shownSlots' : ''} } from '@poe2-toolkit/paperdoll-scene';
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

// item-core's items, as the sheet's example made them: newItem (newUnique for a unique, its jewel sockets with it),
// withAugments and withJewels (each augment and jewel where the game's rules let it in), the mods rolled by
// mod-extractor's rollMods (the slots of its rarity filled by spawn weight)
const equipment: Equipment = {
${items}
};

// Core: every slot of the character, what is worn in it, and why an item is not
const worn = wornEquipment(data, equipment${sceneOptions(pick)});

// Core: what everything worn gives, each value with its slot and what of the item gives it, and the sums by stat id;
// characterAttributes makes Strength, Dexterity and Intelligence of these and tree-core's treeStats
const stats = equipmentStats(data, equipment, { weaponSet: ${pick.set}${statsOptions(pick)} }); // EquipmentStat[]
const totals = statTotals(stats); // Record<string, number>
// The resistances of these alone, in an area of Act 5; for a whole character add tree-core's treeStats to them
const { resistances, notApplied } = characterResistances(stats, { areaPenalty: 40 });

// Scene: the panel with the items in it, weapon set ${pick.set} shown
const scene = buildScene(data, equipment, ${pick.set}${pick.tattoos ? withRunes(sceneOptions(pick)) : sceneOptions(pick)});
${tooltipCode(pick, augment)}

// React: the doll drawn (its tooltips prop shows an item's and an augment's tooltip on hover)
export function Doll() {
  const art = (reference: string) => \`/art/\${iconFile(reference)}\`;

  return <PaperdollView scene={scene} artUrl={art} width={490} />;
}`;
}
