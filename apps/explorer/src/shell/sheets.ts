/** The groups of the menu, in its order. */
export const SHEET_GROUPS = ['Character', 'Database', 'Display'] as const;

export type SheetGroup = (typeof SHEET_GROUPS)[number];

/** The screens of the explorer. One without a group is no line of a group in the menu: the overview heads it, the search is its box. */
export const SHEETS = [
  { key: 'overview', group: null, label: 'Overview', title: 'Overview' },
  { key: 'tree', group: 'Character', label: 'Passive tree', title: 'Passive tree' },
  { key: 'atlas', group: 'Character', label: 'Atlas tree', title: 'Atlas tree' },
  { key: 'classes', group: 'Character', label: 'Classes', title: 'Classes and the hub' },
  { key: 'paperdoll', group: 'Character', label: 'Paper doll', title: 'Paper doll' },
  { key: 'skills', group: 'Character', label: 'Skills window', title: 'Skills window' },
  { key: 'items', group: 'Database', label: 'Items', title: 'Item database' },
  { key: 'mods', group: 'Database', label: 'Mods', title: 'Mod database' },
  { key: 'gems', group: 'Database', label: 'Gems', title: 'Gems and skills' },
  { key: 'augments', group: 'Database', label: 'Augments', title: 'Runes, soul cores and idols' },
  { key: 'tooltips', group: 'Display', label: 'Tooltips', title: 'Tooltips' },
  { key: 'search', group: null, label: 'Search', title: 'Search everything' },
] as const satisfies readonly { key: string; group: SheetGroup | null; label: string; title: string }[];

export type Sheet = (typeof SHEETS)[number];

export type SheetKey = Sheet['key'];

/** A sheet that shows the toolkit's data: every one but the overview and the search over all of them. */
export type DataSheetKey = Exclude<SheetKey, 'overview' | 'search'>;

const SHEET_PARAM = 'sheet';

/** A picked passive, whose links are from before the tree had a sheet parameter of its own. */
const NODE_PARAM = 'node';

export function sheetOf(key: SheetKey): Sheet {
  return SHEETS.find((sheet) => sheet.key === key)!;
}

/** A sheet's address, relative to the page. */
export function sheetHref(key: SheetKey): string {
  return key === 'overview' ? './' : `./?${SHEET_PARAM}=${key}`;
}

/** Whether a query string asks for the legal page (`?sheet=legal`), which is no sheet of the set. */
export function isLegal(search: string): boolean {
  return new URLSearchParams(search).get(SHEET_PARAM) === 'legal';
}

/** The sheet a query string asks for (`?sheet=gems`). Without a known one, the tree for a passive (`?node=52`), else the overview. */
export function readSheet(search: string): SheetKey {
  const params = new URLSearchParams(search);
  const sheet = SHEETS.find(({ key }) => key === params.get(SHEET_PARAM));

  return sheet?.key ?? (params.has(NODE_PARAM) ? 'tree' : 'overview');
}
