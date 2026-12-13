/** A gem's tabs: the three maps the extractor files it in, then the code and the docs. */
export const GEM_TABS = [
  { key: 'gem', number: '01', label: 'Gem' },
  { key: 'requirements', number: '02', label: 'Requirements' },
  { key: 'scaling', number: '03', label: 'Scaling' },
  { key: 'code', number: '04', label: 'Code' },
  { key: 'docs', number: '05', label: 'Docs' },
] as const;

export type GemTabKey = (typeof GEM_TABS)[number]['key'];
