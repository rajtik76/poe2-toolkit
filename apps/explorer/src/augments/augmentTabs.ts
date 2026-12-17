/** An augment's tabs: its entry, what item-core says of it, its tooltip, then the code and the docs. */
export const AUGMENT_TABS = [
  { key: 'augment', number: '01', label: 'Augment' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'tooltip', number: '03', label: 'Tooltip' },
  { key: 'code', number: '04', label: 'Code' },
  { key: 'docs', number: '05', label: 'Docs' },
] as const;

export type AugmentTabKey = (typeof AUGMENT_TABS)[number]['key'];
