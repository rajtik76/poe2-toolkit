/** Decodes the icons {@link ModData} names to PNGs keyed by their DDS path with a `.png` extension: each granted skill's. */

import { decodeDdsIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource } from '@poe2-toolkit/ggpk';

import type { ModData } from './buildMods.js';

export type ModIconsResult = DdsIconsResult;

/** The icon an item's tooltip draws by each skill a mod grants ("Grants Skill: Herald of Ash"). */
export async function buildModIcons(source: DdsSource, data: ModData): Promise<ModIconsResult> {
  const ddsPaths = Object.values(data).flatMap((mod) =>
    (mod.grantedSkills ?? []).flatMap((skill) => (skill.icon && skill.icon.toLowerCase().endsWith('.dds') ? [skill.icon] : [])),
  );

  return decodeDdsIcons(source, ddsPaths);
}
