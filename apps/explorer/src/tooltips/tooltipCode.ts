import { sourceSetup } from '../inspector/sourceSetup';
import type { TooltipPick } from './urlState';

/** The Core step of a pick: what buildTooltip is given, and where that comes from. */
function coreStep(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return `// The node as the tree shows it: a whole TreeNode, or only the fields a tooltip reads
const { data: raw } = await extractTree(source);
const data = normalizeGggTree(raw, patch);
const node = shownNode(data, ${pick.skill})!; // undefined for an id the tree does not have
const tooltip = buildTooltip({ kind: 'node', node }, tooltipData); // Tooltip`;
    case 'gem': {
      const key = JSON.stringify(pick.key);
      const options = [
        ...(pick.level === null ? [] : [`, level: ${pick.level}`]),
        ...(pick.quality === undefined ? [] : [`, quality: ${pick.quality}`]),
        ...(pick.corruption === undefined ? [] : [', corrupted: true']),
        ...(pick.twiceCorrupted ? [', twiceCorrupted: true'] : []),
        ...(pick.corruption ? [`, levelFromCorruption: ${pick.corruption}`] : []),
        ...(pick.globalLevels === undefined ? [] : [`, levelFromGlobalModifiers: ${pick.globalLevels}`]),
        ...(pick.advanced ? [', advanced: true'] : []),
      ].join('');

      return `// The gem's three entries under its key; no level spans the gem's levels, no quality shows its bonus from 0 to 20;
// in the component, advanced: pin.frozen switches to the game's advanced view while Alt is held
const { data: gemData, icons: gemIcons } = await extractGems(source); // its hover image is in gemIcons
const gem = gemData.gems[${key}]!; // undefined for a key the data lacks
const scaling = gemData.scaling[${key}]; // a gem without levels has none
const requirement = gemData.requirements[${key}];
const tooltip = buildTooltip(
  { kind: 'gem', gem, ...(scaling && { scaling }), ...(requirement && { requirement })${options} },
  tooltipData,
); // Tooltip

// A support gem's boxes under it ("Supportable Skills"): the player's skills, split by gem-extractor
// import { panelSkill, supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
// const skills = build.map(({ gem, supports }) => panelSkill(gemData, gem, supports)!); // build: each skill gem's key and its supports' keys
// buildTooltip({ kind: 'gem', gem, ...(scaling && { scaling }), supportPanel: supportPanel(gem.supportRule!, skills) }, tooltipData);`;
    }
    case 'augment': {
      const id = JSON.stringify(pick.id);
      const socket = pick.slot === null ? 'true' : `{ slots: [${JSON.stringify(pick.slot)}] }`;
      const options = `${pick.socketed ? `, socketed: ${socket}` : ''}${pick.bonded ? ', bonded: true' : ''}`;

      return `// The augment's entry under its id; socketed shows it as in an item's socket (with its slots, their lines only),
// bonded adds its bonded effects
const runes = await buildRunes(source);
const augment = runes[${id}]!;
const tooltip = buildTooltip({ kind: 'augment', name: augment.name, augment${options} }, tooltipData); // Tooltip`;
    }
    case 'item': {
      const name = JSON.stringify(pick.name);
      const options = `${pick.advanced ? ', advanced: true' : ''}${pick.quality > 0 ? `, quality: ${pick.quality}` : ''}`;

      return `// The item's entry under its name, and the mods to look its implicits up in; descriptions write a mod at its values
const { data: items, icons: itemIcons } = await extractItems(source); // itemIcons: the items' and their granted skills'
const { data: mods, descriptions, ladders } = await extractMods(source);
const tooltip = buildTooltip({ kind: 'item', name: ${name}, item: items[${name}]!, mods, descriptions${options} }, tooltipData); // Tooltip

// A rolled item: its mods with the values they rolled, the tiers of the advanced view counted over the ladders;
// in the component, advanced: pin.frozen switches to it while Alt is held, as the game does
// buildTooltip({ kind: 'item', name, item, mods, descriptions, rarity: 'rare', title: 'Doom Visage',
//   explicits: [{ id: 'IncreasedLife10', values: [174] }], advanced: true, modLadders: ladders, itemLevel: 81 }, tooltipData);`;
    }
    default:
      return `// A keyword popup, by the key an underlined word carries
const tooltip = buildTooltip({ kind: 'keyword', id: ${JSON.stringify(pick.id)} }, tooltipData); // Tooltip`;
  }
}

/** Per kind, what else the sample imports, and the tables it decodes besides the tooltip extractor's. */
const EXTRA: Record<TooltipPick['kind'], { imports: string; tables: string }> = {
  node: {
    imports: `
import { extractTree, GGPK_COLUMNS as TREE_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { shownNode } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';`,
    tables: '[...TOOLTIP_COLUMNS, ...TREE_COLUMNS]',
  },
  gem: {
    imports: "\nimport { extractGems, GGPK_COLUMNS as GEM_COLUMNS } from '@poe2-toolkit/gem-extractor';",
    tables: '[...TOOLTIP_COLUMNS, ...GEM_COLUMNS]',
  },
  augment: {
    imports: "\nimport { buildRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';",
    tables: '[...TOOLTIP_COLUMNS, ...RUNE_COLUMNS]',
  },
  item: {
    imports: `
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractMods, GGPK_COLUMNS as MOD_COLUMNS } from '@poe2-toolkit/mod-extractor';`,
    tables: '[...TOOLTIP_COLUMNS, ...ITEM_COLUMNS, ...MOD_COLUMNS]',
  },
  keyword: { imports: '', tables: 'TOOLTIP_COLUMNS' },
};

/** The calls that produce each tab of a pick: the data, the tooltip, and the component that draws it. */
export function tooltipCode(pick: TooltipPick, patch: string): string {
  const { imports, tables } = EXTRA[pick.kind];

  return `import { createCdnSource, exportTables, iconFile } from '@poe2-toolkit/ggpk';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';${imports}

${sourceSetup(patch, tables)}

// Extractor: colours, keyword popups, art and the game's UI texts, once per patch
const { data: tooltipData, icons } = await extractTooltips(source); // TooltipData, PNGs by iconFile

// Core: the tooltip as data
${coreStep(pick)}

// React: draw it in a component, where a hook can run; Alt holds it, the pin keeps it open
export function PinnedTooltip() {
  const pin = useTooltipPin();

  return (
    <TooltipView
      tooltip={tooltip}
      data={tooltipData}
      artUrl={(reference) => \`/icons/\${iconFile(reference)}\`}
      pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
    />
  );
}`;
}
