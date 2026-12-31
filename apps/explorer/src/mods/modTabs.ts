/** A mod's tabs: its entry, what the toolkit computes of it, then the code and the docs. */
export const MOD_TABS = [
  { key: 'mod', label: 'Mod' },
  { key: 'core', label: 'Core' },
  { key: 'code', label: 'Code' },
  { key: 'docs', label: 'Docs' },
] as const;

export type ModTabKey = (typeof MOD_TABS)[number]['key'];
