/** The tooltips sheet's tabs: one per package a tooltip passes through, then Code and Docs. */
export const TOOLTIP_TABS = [
  { key: 'extractor', number: '01', label: 'Extractor' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'react', number: '03', label: 'React' },
  { key: 'code', number: '04', label: 'Code' },
  { key: 'docs', number: '05', label: 'Docs' },
] as const;

export type TooltipTabKey = (typeof TOOLTIP_TABS)[number]['key'];

/** What TooltipView is handed, and the CSS variables it reads with their defaults: what an app sets to restyle it. */
export const REACT_STAGE = {
  component: 'TooltipView',
  props: {
    tooltip: 'the Core tab',
    data: "tooltip-extractor's tooltips.json",
    artUrl: '(reference) => URL of iconFile(reference)',
    pin: '{ pinned, onToggle } from useTooltipPin()',
  },
  cssVariables: {
    '--poe2-tooltip-colour-<tag>': "the game's colour of the tag",
    '--poe2-tooltip-scale': '1',
    '--poe2-tooltip-inset-top': '0px',
    '--poe2-tooltip-inset-bottom': '0px',
    '--poe2-tooltip-font': 'serif',
    '--poe2-tooltip-font-size': "the page's",
    '--poe2-tooltip-line-height': "the game's for each kind: 1.18 on an item",
    '--poe2-tooltip-title-size': '1.2em',
    '--poe2-tooltip-background': 'rgba(0, 0, 0, 0.85)',
    '--poe2-tooltip-header-height': '44px',
    '--poe2-tooltip-popup-width': '28em',
    '--poe2-tooltip-popup-gap': '4px',
    '--poe2-tooltip-popup-background': '#000',
    '--poe2-tooltip-pin-size': '24px',
    '--poe2-tooltip-max-width': '32em',
    '--poe2-tooltip-background-size': '80% auto',
    '--poe2-tooltip-separator-height': '0.49em',
    '--poe2-tooltip-icon-size': '3em',
    '--poe2-tooltip-tab-height': '1.6em',
    '--poe2-tooltip-tab-line-height': '3px',
    '--poe2-tooltip-tab-closed-opacity': '0.65',
  },
} as const;
