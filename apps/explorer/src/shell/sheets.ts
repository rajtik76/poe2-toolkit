/** The screens of the explorer, numbered like the sheets of a drawing set. A sheet with an `href` is built. */
export const SHEETS = [
  { key: 'tree', number: '01', label: 'Tree', title: 'Passive tree', href: './' },
  { key: 'classes', number: '02', label: 'Classes', title: 'Classes and the hub', href: './?sheet=classes' },
  { key: 'gems', number: '03', label: 'Gems', title: 'Gems and skills', href: './?sheet=gems' },
  { key: 'tooltips', number: '04', label: 'Tooltips', title: 'Tooltips', href: './?sheet=tooltips' },
  { key: 'items', number: '05', label: 'Items', title: 'Item database', href: './?sheet=items' },
  { key: 'paperdoll', number: '06', label: 'Paper doll', title: 'Paper doll', href: './?sheet=paperdoll' },
  { key: 'skills', number: '07', label: 'Skills', title: 'Skills window', href: './?sheet=skills' },
  { key: 'augments', number: '08', label: 'Augments', title: 'Runes, soul cores and idols', href: './?sheet=augments' },
  { key: 'mods', number: '09', label: 'Mods', title: 'Mod database', href: './?sheet=mods' },
  { key: 'search', number: '10', label: 'Search', title: 'Search everything', href: './?sheet=search' },
] as const;

type Sheet = (typeof SHEETS)[number];

/** A sheet that is built. */
export type BuiltSheet = Extract<Sheet, { href: string }>;

export type SheetKey = BuiltSheet['key'];

const SHEET_PARAM = 'sheet';

export function sheetOf(key: SheetKey): BuiltSheet {
  return SHEETS.find((sheet): sheet is BuiltSheet => sheet.key === key)!;
}

/** Whether a query string asks for the legal page (`?sheet=legal`), which is no sheet of the set. */
export function isLegal(search: string): boolean {
  return new URLSearchParams(search).get(SHEET_PARAM) === 'legal';
}

/** The sheet a query string asks for (`?sheet=gems`); the tree when it names none or one not built. */
export function readSheet(search: string): SheetKey {
  const value = new URLSearchParams(search).get(SHEET_PARAM);
  const sheet = SHEETS.find((candidate): candidate is BuiltSheet => 'href' in candidate && candidate.key === value);

  return sheet?.key ?? 'tree';
}
