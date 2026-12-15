import type { TooltipPick } from './urlState';

/** The Core step of a pick: what buildTooltip is given, and where that comes from. */
function coreStep(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return `// The node as a build shows it: a whole TreeNode, or only the fields a tooltip reads
const node = shownNode(data, ${pick.skill}, allocation);
const tooltip = buildTooltip({ kind: 'node', node }, tooltipData); // Tooltip`;
    case 'gem': {
      const key = JSON.stringify(pick.key);
      const level = pick.level === null ? '' : `, level: ${pick.level}`;

      return `// The gem's three entries under its key; no level spans the gem's levels
const { data: gemData, icons: gemIcons } = await extractGems(source); // its hover image is in gemIcons
const tooltip = buildTooltip(
  { kind: 'gem', gem: gemData.gems[${key}], scaling: gemData.scaling[${key}], requirement: gemData.requirements[${key}]${level} },
  tooltipData,
); // Tooltip

// A support gem's boxes under it ("Supportable Skills"): the player's skills, split by gem-extractor
// import { supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
// const skills = build.skills.map((key) => ({ name: gemData.gems[key].name, icon: gemData.gems[key].icon,
//   skillTypes: gemData.gems[key].skillTypes, grantedSkills: gemData.scaling[key].grantedSkills }));
// buildTooltip({ kind: 'gem', gem, scaling, supportPanel: supportPanel(gem.supportRule, skills) }, tooltipData);`;
    }
    case 'augment': {
      const name = JSON.stringify(pick.name);
      const socket = pick.slot === null ? 'true' : `{ slots: [${JSON.stringify(pick.slot)}] }`;
      const options = `${pick.socketed ? `, socketed: ${socket}` : ''}${pick.bonded ? ', bonded: true' : ''}`;

      return `// The augment's entry under its name; socketed shows it as in an item's socket (with its slots, their lines only),
// bonded adds its bonded effects
const runes = await buildRunes(source);
const tooltip = buildTooltip({ kind: 'augment', name: ${name}, augment: runes[${name}]${options} }, tooltipData); // Tooltip`;
    }
    default:
      return `// A keyword popup, by the key an underlined word carries
const tooltip = buildTooltip({ kind: 'keyword', id: ${JSON.stringify(pick.id)} }, tooltipData); // Tooltip`;
  }
}

const EXTRA_IMPORTS: Record<TooltipPick['kind'], string> = {
  node: "\nimport { shownNode } from '@poe2-toolkit/tree-core';",
  gem: "\nimport { extractGems } from '@poe2-toolkit/gem-extractor';",
  augment: "\nimport { buildRunes } from '@poe2-toolkit/rune-extractor';",
  keyword: '',
};

/** The calls that produce each tab of a pick: the data, the tooltip, and the component that draws it. */
export function tooltipCode(pick: TooltipPick, patch: string): string {
  return `import { createCdnSource, iconFile } from '@poe2-toolkit/ggpk';
import { extractTooltips } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';${EXTRA_IMPORTS[pick.kind]}

// Extractor: colours, keyword popups, art and the game's UI texts, once per patch
const source = await createCdnSource({ patch: '${patch}', tablesDir, cacheDir });
const { data: tooltipData, icons } = await extractTooltips(source); // TooltipData, PNGs by iconFile

// Core: the tooltip as data
${coreStep(pick)}

// React: draw it; Alt holds it, the pin keeps it open
const pin = useTooltipPin();
<TooltipView
  tooltip={tooltip}
  data={tooltipData}
  artUrl={(reference) => \`/icons/\${iconFile(reference)}\`}
  pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
/>;`;
}
