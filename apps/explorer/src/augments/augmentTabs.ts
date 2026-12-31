/** An augment's tabs: its entry, what item-core says of it, its tooltip, then the code and the docs. */
export const AUGMENT_TABS = [
  { key: 'augment', label: 'Augment' },
  { key: 'core', label: 'Core' },
  { key: 'tooltip', label: 'Tooltip' },
  { key: 'code', label: 'Code' },
  { key: 'docs', label: 'Docs' },
] as const;

export type AugmentTabKey = (typeof AUGMENT_TABS)[number]['key'];
