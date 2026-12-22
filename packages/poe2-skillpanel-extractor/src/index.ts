/** `@poe2-toolkit/skillpanel-extractor`: builds the skills window, its art and where each piece sits, from a GGPK source. It downloads nothing itself. */

import type { SpriteSource } from '@poe2-toolkit/ggpk';

import { buildSkillPanelIcons } from './buildIcons.js';
import type { SkillPanelIconsResult } from './buildIcons.js';
import { buildSkillPanel } from './buildSkillPanel.js';
import type { SkillPanelSource } from './buildSkillPanel.js';
import type { SkillPanelData } from './types.js';

export { buildSkillPanel, MEASURED, skillPanelArt } from './buildSkillPanel.js';
export type { SkillPanelSource } from './buildSkillPanel.js';
export { buildSkillPanelIcons } from './buildIcons.js';
export type { SkillPanelIconsResult } from './buildIcons.js';
export type {
  SkillPanelBox,
  SkillPanelButton,
  SkillPanelCommand,
  SkillPanelData,
  SkillPanelOrigin,
  SkillPanelPiece,
  SkillPanelPoint,
  SkillPanelRow,
  SkillPanelSockets,
} from './types.js';

export interface SkillPanelBundle {
  data: SkillPanelData;
  /** The art as PNGs, each under its sprite name with `.png`. */
  icons: SkillPanelIconsResult;
}

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractSkillPanel(source: SkillPanelSource & SpriteSource): Promise<SkillPanelBundle> {
  return { data: await buildSkillPanel(source), icons: await buildSkillPanelIcons(source) };
}
