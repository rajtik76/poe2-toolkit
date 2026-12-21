/** The paper doll sheet's tabs: one per package a slot passes through, then Code and Docs. */
export const PAPERDOLL_TABS = [
  { key: 'extractor', number: '01', label: 'Extractor' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'react', number: '03', label: 'React' },
  { key: 'code', number: '04', label: 'Code' },
  { key: 'docs', number: '05', label: 'Docs' },
] as const;

export type PaperdollTabKey = (typeof PAPERDOLL_TABS)[number]['key'];

/** What PaperdollView is handed, and the CSS an app sets to restyle it: what the React tab shows. */
export const PAPERDOLL_REACT_STAGE = {
  component: 'PaperdollView',
  props: {
    scene: 'the Core tab: buildScene(data, equipment, weaponSet)',
    artUrl: '(reference) => URL of iconFile(reference): the panel, the items and the augments',
    width: "the panel's width on the page; every box scales alike",
    onWeaponSet: '(set) => build the scene again with it',
    onSelect: '(target) => the item or the socketed augment clicked',
    tooltips: '{ data: tooltips.json, artUrl, tooltip(target) }: itemInstanceInput (an item, a jewel in its jewel socket beside it) or an augment socketed in the item, through buildTooltip',
  },
  css: {
    '.poe2-paperdoll': 'the panel; -item, -socket, -tab, -other, -tooltip its parts',
    '--poe2-paperdoll-icon-inset': "18%: how far in from the ring an augment's own art is drawn",
  },
} as const;
