import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { ItemData, QualityTypes } from '@poe2-toolkit/item-extractor';
import type { Bone, ModData, ModLadders } from '@poe2-toolkit/mod-extractor';
import type { ItemTooltipInput } from '@poe2-toolkit/tooltip-core';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { tooltipArtUrl } from './tooltipBundle';

/** item-extractor's and mod-extractor's output, as `extract-data.mjs` writes them under `items/` and `mods/`. */
export interface ItemSource {
  /** Patch the extract came from. */
  patch: string;
  /** items.json, untouched: every base and unique by its name. */
  items: ItemData;
  /** quality-types.json, untouched: the kinds of quality Catalysts give, and the mods each raises. */
  qualityTypes: QualityTypes;
  /** mods.json, untouched: every mod by its id, which an item's `implicits` name. */
  mods: ModData;
  /** stat-descriptions.json, untouched: the bundle's `descriptions`, what writes a mod at its values. */
  descriptions: StatDescriptions;
  /** mod-ladders.json, untouched: the bundle's `ladders`, what the advanced view counts a mod's tier over. */
  ladders: ModLadders;
  /** bones.json, untouched: the bundle's `bones`, what says which desecrated mods an item takes. */
  bones: Bone[];
}

/** Loads the items and the mods, `base` being the data root that holds `items/` and `mods/`. */
export async function loadItemSource(base: string, fetchers: Fetchers): Promise<ItemSource> {
  const [meta, items, qualityTypes, mods, descriptions, ladders, bones] = await Promise.all([
    fetchers.json(`${base}/items/meta.json`),
    fetchers.json(`${base}/items/items.json`),
    fetchers.json(`${base}/items/quality-types.json`),
    fetchers.json(`${base}/mods/mods.json`),
    fetchers.json(`${base}/mods/stat-descriptions.json`),
    fetchers.json(`${base}/mods/mod-ladders.json`),
    fetchers.json(`${base}/mods/bones.json`),
  ]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('items meta.json has no patch');
  }

  if (!isRecord(items)) {
    throw new Error('items.json is not an object');
  }

  if (!isRecord(qualityTypes)) {
    throw new Error('quality-types.json is not an object');
  }

  if (!isRecord(mods)) {
    throw new Error('mods.json is not an object');
  }

  if (!isRecord(descriptions) || !Array.isArray(descriptions.blocks) || !isRecord(descriptions.stats)) {
    throw new Error('stat-descriptions.json is not stat descriptions');
  }

  if (!isRecord(ladders)) {
    throw new Error('mod-ladders.json is not an object');
  }

  if (!Array.isArray(bones)) {
    throw new Error('bones.json is not a list');
  }

  return {
    patch: meta.patch,
    items: items as ItemData,
    qualityTypes: qualityTypes as QualityTypes,
    mods: mods as ModData,
    descriptions: descriptions as unknown as StatDescriptions,
    ladders: ladders as ModLadders,
    bones: bones as Bone[],
  };
}

/** The images one bundle packs under `<base>/icons/`: the skill icons an item's tooltip draws from it. */
export interface PackedIcons {
  base: string;
  icons: readonly (string | null)[];
}

/**
 * Where an item tooltip's images are served: the icon of each skill it grants from the bundle that packs it (a base's
 * from item-extractor's icons, a mod's from mod-extractor's, a skill gem's from gem-extractor's), everything else (the
 * frame, the separator) from tooltip-extractor's.
 */
export function itemTooltipArtUrl(tooltipBase: string, packed: readonly PackedIcons[]): (reference: string) => string {
  const tooltipArt = tooltipArtUrl(tooltipBase);
  const owners = packed.map(({ base, icons }) => ({ art: tooltipArtUrl(base), icons: new Set(icons) }));

  return (reference) => (owners.find(({ icons }) => icons.has(reference))?.art ?? tooltipArt)(reference);
}

/** What {@link skillIcons} reads of an item's tooltip input. */
export type SkillIconsInput = Pick<ItemTooltipInput, 'mods' | 'implicits' | 'explicits' | 'grantedSkills' | 'gems'>;

/**
 * The icons an item's tooltip draws by the skills its mods grant (mod-extractor's `grantedSkills`, packed under
 * `mods/`) and by the gems its `grantedSkills` name from `gems` (a unique's own, packed under `gems/`).
 */
export function skillIcons({ mods, implicits = [], explicits = [], grantedSkills = [], gems = {} }: SkillIconsInput): { mods: (string | null)[]; gems: (string | null)[] } {
  const ids = [...implicits, ...explicits].flatMap((mod) => (typeof mod === 'string' ? [mod] : 'id' in mod ? [mod.id] : []));

  return {
    mods: ids.flatMap((id) => (Object.hasOwn(mods, id) ? (mods[id]!.grantedSkills ?? []).map((skill) => skill.icon) : [])),
    gems: grantedSkills.flatMap(({ gem }) => (gem !== undefined && Object.hasOwn(gems, gem) ? [gems[gem]!.icon] : [])),
  };
}
