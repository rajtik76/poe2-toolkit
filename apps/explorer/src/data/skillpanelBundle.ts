import type { GemData } from '@poe2-toolkit/gem-extractor';
import type { PanelLayout } from '@poe2-toolkit/skillpanel-scene';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { gemArt, gemArtUrl } from './gemBundle';
import type { GemSource } from './gemBundle';
import { tooltipArtUrl } from './tooltipBundle';

/** skillpanel-extractor's output, as `extract-data.mjs` writes it under `skillpanel/`, and the files of gem-extractor's only this sheet reads. */
export interface SkillpanelSource {
  /** Patch the extract came from. */
  patch: string;
  /** skillpanel.json, untouched: the skills window. */
  layout: PanelLayout;
  /** kalguuran_support_limits.json, untouched: how many Kalguuran supports a character may have, by its level. */
  kalguuranSupportLimits: GemData['kalguuranSupportLimits'];
  /** granted_skill_sockets.json, untouched: the support sockets of a skill an item or an ascendancy grants, by its level. */
  grantedSkillSockets: GemData['grantedSkillSockets'];
}

/** Loads the window, `base` being the data root that holds `skillpanel/` and `gems/`. */
export async function loadSkillpanelSource(base: string, fetchers: Fetchers): Promise<SkillpanelSource> {
  const [meta, layout, limits, grantedSkillSockets] = await Promise.all(
    ['skillpanel/meta', 'skillpanel/skillpanel', 'gems/kalguuran_support_limits', 'gems/granted_skill_sockets'].map((file) => fetchers.json(`${base}/${file}.json`)),
  );

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('skillpanel meta.json has no patch');
  }

  if (!isRecord(layout) || !isRecord(layout.row)) {
    throw new Error('skillpanel.json is not a window');
  }

  if (!Array.isArray(limits)) {
    throw new Error('kalguuran_support_limits.json is not a list');
  }

  if (!Array.isArray(grantedSkillSockets)) {
    throw new Error('granted_skill_sockets.json is not a list');
  }

  return {
    patch: meta.patch,
    layout: layout as unknown as PanelLayout,
    kalguuranSupportLimits: limits as SkillpanelSource['kalguuranSupportLimits'],
    grantedSkillSockets: grantedSkillSockets as SkillpanelSource['grantedSkillSockets'],
  };
}

/** Every image gem-extractor decodes for its gems. */
function allGemArt(gems: GemSource): Set<string | null> {
  return new Set(Object.values(gems.gems).flatMap(gemArt));
}

/** Where the window's images are served: a gem's from gem-extractor's icons, the window's own from skillpanel-extractor's. */
export function skillpanelArtUrl(base: string, gems: GemSource): (reference: string) => string {
  const own = allGemArt(gems);
  const urls = { gem: gemArtUrl(`${base}/gems`), panel: tooltipArtUrl(`${base}/skillpanel`) };

  return (reference) => (own.has(reference) ? urls.gem : urls.panel)(reference);
}

/** Where the images of any gem's tooltip are served: a gem's from gem-extractor's icons, the rest from tooltip-extractor's. */
export function skillTooltipArtUrl(base: string, gems: GemSource): (reference: string) => string {
  const own = allGemArt(gems);
  const urls = { gem: gemArtUrl(`${base}/gems`), tooltip: tooltipArtUrl(`${base}/tooltips`) };

  return (reference) => (own.has(reference) ? urls.gem : urls.tooltip)(reference);
}
