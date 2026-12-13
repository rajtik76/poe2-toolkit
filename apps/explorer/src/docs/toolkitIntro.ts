/**
 * The short tour of the toolkit the detail panel shows before anything is picked. It walks the stage tabs in order,
 * since they are the chain of packages a node passes through, and points to the README's overview for the rest.
 */

import type { StageKey } from '../inspector/StagePanel';
import { TOOLKIT_REPO } from '../shell/links';

export const INTRO_TEXT =
  "The toolkit reads the game straight from GGG's patch server and ships none of its data. Pick a node and its tabs follow it down the chain of packages:";

/** What each stage tab shows, one line per tab. */
export const STAGE_INTRO: Record<StageKey, string> = {
  extractor: 'tree-extractor pulls the passive tree and its sprite atlases out of the game files, through ggpk.',
  core: "normalizeGggTree turns that export into tree-core's typed model.",
  scene: 'buildScene places and sizes every node, edge and background pattern. tree-react only draws this scene.',
  code: 'The calls that produce each stage.',
  docs: 'How the toolkit gets the object, with the README section and the source file behind it.',
};

/** The root README's section that draws the whole toolkit. */
export const INTRO_README = { anchor: 'how-it-fits-together', label: 'How it fits together' } as const;

export function introReadmeUrl(): string {
  return `${TOOLKIT_REPO}#${INTRO_README.anchor}`;
}
