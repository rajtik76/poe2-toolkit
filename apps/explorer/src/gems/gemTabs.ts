/** A gem's tabs: the three maps the extractor files it in, its tooltip, then the code and the docs. */
export const GEM_TABS = [
  { key: 'gem', label: 'Gem' },
  { key: 'requirements', label: 'Requirements' },
  { key: 'scaling', label: 'Scaling' },
  { key: 'tooltip', label: 'Tooltip' },
  { key: 'code', label: 'Code' },
  { key: 'docs', label: 'Docs' },
] as const;

export type GemTabKey = (typeof GEM_TABS)[number]['key'];
