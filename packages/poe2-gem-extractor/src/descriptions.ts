/** Stat description files: which scope a skill's stat set renders through, and rendering stats through it. */

import { buildStatIndex, csdInclude, renderBlock } from '@poe2-toolkit/ggpk';
import type { GgpkSource, StatIndex } from '@poe2-toolkit/ggpk';

import type { ActiveSkillRow, GrantedEffectRow } from './rows.js';
import { markupOf, plainText } from './text.js';

/** A rendered stat line with the values it was rendered from. */
export interface GemStatLine {
  /** As the player reads it. */
  text: string;
  /** With the game's keyword links (`[Hit|Hits]`), only when the line carries one. */
  markup?: string;
  /** Sole value for a single-value stat, or the first of a min/max pair. */
  min: number;
  max: number;
}

export interface Descriptions {
  /** Scope a set renders through, as PoB picks it: the gem (or meta gem) file for a support, else the skill's file with `statset_0` swapped for the set's number. */
  statSetScope(granted: GrantedEffectRow, active: ActiveSkillRow | undefined, setIndex: number, isMeta: boolean): Promise<StatIndex[] | null>;
  /** The first scope that knows the stat, even one that hides it (`no_description`). Undefined when none does. */
  describingScope(id: string, candidates: (StatIndex[] | null | undefined)[]): StatIndex[] | undefined;
  renderStats(chain: StatIndex[], stats: Map<string, number>, quality?: boolean): GemStatLine[];
}

const GEM_SCOPE = 'Data/StatDescriptions/gem_stat_descriptions.csd';
const META_GEM_SCOPE = 'Data/StatDescriptions/meta_gem_stat_descriptions.csd';

async function readCsd(source: GgpkSource, path: string): Promise<string | null> {
  const bytes = await source.file(path);

  return bytes ? Buffer.from(bytes).toString('utf16le') : null;
}

export function createDescriptions(source: GgpkSource): Descriptions {
  // stat_descriptions.csd alone is tens of MB: read and parse each description file once.
  const csdFiles = new Map<string, Promise<{ index: StatIndex; include: string | null } | null>>();
  const csdKey = (path: string): string => path.replace(/\\/g, '/').toLowerCase();

  function loadCsd(path: string): Promise<{ index: StatIndex; include: string | null } | null> {
    const key = csdKey(path);
    let file = csdFiles.get(key);

    if (!file) {
      file = readCsd(source, key).then((text) => (text === null ? null : { index: buildStatIndex(text), include: csdInclude(text) }));
      csdFiles.set(key, file);
    }

    return file;
  }

  async function scopeChain(path: string): Promise<StatIndex[] | null> {
    const chain: StatIndex[] = [];
    const seen = new Set<string>();

    // A file that includes itself, directly or through others, would loop forever.
    for (let next: string | null = path; next !== null && !seen.has(csdKey(next));) {
      seen.add(csdKey(next));
      const file = await loadCsd(next);

      if (!file) {
        break;
      }

      chain.push(file.index);
      next = file.include;
    }

    return chain.length ? chain : null;
  }

  return {
    async statSetScope(granted, active, setIndex, isMeta) {
      if (granted.IsSupport) {
        return scopeChain(isMeta ? META_GEM_SCOPE : GEM_SCOPE);
      }

      const path = active?.StatDescription;

      if (!path) {
        return null;
      }

      return (await scopeChain(path.replace('statset_0', `statset_${setIndex}`))) ?? scopeChain(path);
    },

    describingScope(id, candidates) {
      return candidates.find((scope): scope is StatIndex[] => scope != null && renderBlock(scope, [id], [1]).unresolved.length === 0);
    },

    renderStats(chain, stats, quality = false) {
      const ids = [...stats.keys()];
      const { lines, lineStatIds } = renderBlock(chain, ids, ids.map((id) => stats.get(id)!), {
        descriptionOrder: true,
        quality,
        markup: true,
      });

      return lines.map((written, i) => {
        const used = lineStatIds[i]!;
        const markup = markupOf(written);

        return {
          text: plainText(written),
          ...(markup !== undefined && { markup }),
          // renderBlock supplies only ids of the stats passed in.
          min: stats.get(used[0]!)!,
          max: stats.get(used[used.length - 1]!)!,
        };
      });
    },
  };
}
