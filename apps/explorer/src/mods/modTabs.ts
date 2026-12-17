/** A mod's tabs: its entry, what the toolkit computes of it, then the code and the docs. */
export const MOD_TABS = [
  { key: 'mod', number: '01', label: 'Mod' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'code', number: '03', label: 'Code' },
  { key: 'docs', number: '04', label: 'Docs' },
] as const;

export type ModTabKey = (typeof MOD_TABS)[number]['key'];
