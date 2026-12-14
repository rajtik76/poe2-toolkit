/** The tooltips sheet's "How it works" notes: one per package of the chain, each pointing at its README and source. */

import type { HowItWorks } from './howItWorks';

export const TOOLTIP_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "tooltip-extractor reads what every tooltip shares: the game's text colours from uisettings.xml, the keyword popups from KeywordPopups, the header art as UI sprites and the anointment oils with their icons.",
  pkg: 'poe2-tooltip-extractor',
  readme: 'the-contract',
  source: 'index.ts',
  also: [
    { label: 'Where the data lives (DATA.md)', path: 'packages/poe2-tooltip-extractor/DATA.md' },
    { label: 'Anointment oils (DATA.md)', path: 'packages/poe2-tooltip-extractor/DATA.md#anointment-items' },
  ],
};

export const TOOLTIP_CORE_HOW_IT_WORKS: HowItWorks = {
  text: "buildTooltip reads a node's name and stat lines with the game's markup into runs of text, each with the colour of its part and, for an underlined word, the key of its popup. It picks the header by the node's kind and the oils shown by the title from the node's anointment recipe; a popup is built the same way, when it opens.",
  pkg: 'poe2-tooltip-core',
  readme: 'usage',
  source: 'buildTooltip.ts',
  also: [{ label: 'The game markup', path: 'packages/poe2-tooltip-core/README.md#the-games-markup' }],
};

export const TOOLTIP_REACT_HOW_IT_WORKS: HowItWorks = {
  text: 'TooltipView draws it: the header art with the title over it, every run in its colour through a CSS variable, a popup on hover or focus kept inside the window, and the pin. Holding Alt freezes the tooltip so the pointer can reach it.',
  pkg: 'poe2-tooltip-react',
  readme: 'usage',
  source: 'TooltipView.tsx',
  also: [{ label: 'Keeping a tooltip open', path: 'packages/poe2-tooltip-react/README.md#keeping-a-tooltip-open' }],
};

export const TOOLTIP_HOW_IT_WORKS = [TOOLTIP_EXTRACTOR_HOW_IT_WORKS, TOOLTIP_CORE_HOW_IT_WORKS, TOOLTIP_REACT_HOW_IT_WORKS] as const;
