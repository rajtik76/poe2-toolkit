/** An item's tabs: its entry, the mods on it, its tooltip, its stats, then the code and the docs. */
export const ITEM_TABS = [
  { key: 'item', number: '01', label: 'Item' },
  { key: 'mods', number: '02', label: 'Mods' },
  { key: 'tooltip', number: '03', label: 'Tooltip' },
  { key: 'stats', number: '04', label: 'Stats' },
  { key: 'code', number: '05', label: 'Code' },
  { key: 'docs', number: '06', label: 'Docs' },
] as const;
