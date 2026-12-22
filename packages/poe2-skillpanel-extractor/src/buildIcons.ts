/** Decodes the skills window's art to PNGs, each under its sprite name with `.png`. One the patch cannot serve is skipped and reported. */

import { decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { SpriteSource } from '@poe2-toolkit/ggpk';

import { skillPanelArt } from './buildSkillPanel.js';

export type SkillPanelIconsResult = Awaited<ReturnType<typeof decodeSpriteIcons>>;

export function buildSkillPanelIcons(source: SpriteSource): Promise<SkillPanelIconsResult> {
  return decodeSpriteIcons(source, skillPanelArt());
}
