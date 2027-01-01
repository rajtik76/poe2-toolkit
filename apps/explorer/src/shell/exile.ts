import type { DataSheetKey } from './sheets';

/** exile2exile, the toolkit's main consumer: the live app and its source. */
export const EXILE_SITE = 'https://poe2.rajtik.com';
export const EXILE_REPO = 'https://github.com/rajtik76/exile2exile';

/** Its own preview picture, served by the app, so it changes with it. */
export const EXILE_PICTURE = `${EXILE_SITE}/og-image.png`;

/** Its logo, a copy in `public/`. */
export const EXILE_LOGO = 'brand/exile2exile.svg';

const TREE = { href: `${EXILE_SITE}/tree`, open: 'Open tree planner' } as const;
const PLANNER = { href: `${EXILE_SITE}/build-planner`, open: 'Open build planner' } as const;

/** Where exile2exile uses what a sheet shows. */
export interface ExileUse {
  href: string;
  /** What the link to it says. */
  open: string;
  /** The place in the app, for the overview's list. */
  place: string;
  /** What players do with it there, for the strip under the sheet's drawing. */
  line: string;
}

/** Null for a sheet exile2exile has no use of yet. */
export const EXILE_USES: Record<DataSheetKey, ExileUse | null> = {
  tree: { ...TREE, place: 'The tree planner', line: 'Players plan their passives on this same tree.' },
  atlas: null,
  classes: { ...TREE, place: 'Class and ascendancy of a tree', line: 'Players pick their class and ascendancy on this hub.' },
  paperdoll: { ...PLANNER, place: 'Gear in the build planner', line: 'Players dress their build on this same panel.' },
  skills: { ...PLANNER, place: 'Skills in the build planner', line: 'Players set up their skills in this same window.' },
  items: { ...PLANNER, place: 'Picking a base or a unique', line: 'Players pick the gear of a build from these items.' },
  mods: { ...PLANNER, place: 'Modifiers and rolls on gear', line: 'Players put these modifiers on their gear.' },
  gems: { ...PLANNER, place: 'Picking skills and supports', line: 'Players pick their skills and supports from these gems.' },
  augments: { ...PLANNER, place: 'Runes in sockets', line: 'Players socket these runes in their gear.' },
  tooltips: { ...PLANNER, place: 'Tooltips of the whole app', line: 'Players read these same tooltips over a build.' },
};
