import type { TooltipPick } from './urlState';

/** The calls that produce each tab of a pick: the data, the tooltip, and the component that draws it. */
export function tooltipCode(pick: TooltipPick, patch: string): string {
  const input =
    pick.kind === 'node'
      ? `// The node as a build shows it: a whole TreeNode, or only the fields a tooltip reads
const node = shownNode(data, ${pick.skill}, allocation);
const tooltip = buildTooltip({ kind: 'node', node }, tooltipData); // Tooltip`
      : `// A keyword popup, by the key an underlined word carries
const tooltip = buildTooltip({ kind: 'keyword', id: ${JSON.stringify(pick.id)} }, tooltipData); // Tooltip`;

  return `import { createCdnSource, iconFile } from '@poe2-toolkit/ggpk';
import { extractTooltips } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';${pick.kind === 'node' ? "\nimport { shownNode } from '@poe2-toolkit/tree-core';" : ''}

// Extractor: colours, keyword popups and art, once per patch
const source = await createCdnSource({ patch: '${patch}', tablesDir, cacheDir });
const { data: tooltipData, icons } = await extractTooltips(source); // TooltipData, PNGs by iconFile

// Core: the tooltip as data
${input}

// React: draw it; Alt holds it, the pin keeps it open
const pin = useTooltipPin();
<TooltipView
  tooltip={tooltip}
  data={tooltipData}
  artUrl={(reference) => \`/icons/\${iconFile(reference)}\`}
  pin={{ pinned: pin.pinned, onToggle: pin.toggle }}
/>;`;
}
