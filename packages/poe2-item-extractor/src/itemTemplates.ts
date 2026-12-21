/**
 * The item templates, `Metadata/Items/**\/*.it`: what an item is made of that no table holds, the tags it rolls mods by,
 * the sockets it can have, the slot it goes in, its rarities and its quality. A base names its template in
 * `BaseItemTypes.InheritsFrom`; a template extends another, up to `Metadata/Items/Item`, and each component merges down
 * the chain: a field the child sets replaces the parent's, an empty component (`Sockets {}` of a shield) keeps them.
 */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

/** The rarities an item can have, in the game's order: its `Rarity` table's rows, which a test holds them to. */
export const ITEM_RARITIES = ['normal', 'magic', 'rare', 'unique'] as const;

export type ItemRarity = (typeof ITEM_RARITIES)[number];

/** One template file as written: the template it extends and its components' fields, a repeated field's values in order. */
export interface ItemTemplateFile {
  extends: string | null;
  components: Record<string, Record<string, string[]>>;
}

/** What a base takes from its template chain. */
export interface ItemTemplate {
  /**
   * `Base { tag }` of every template in the chain, root first, less those a `remove_tag` drops: a file's removals apply
   * after its own tags, to every tag the chain has by then (a fishing rod's `remove_tag = "weapon"` drops its parent's).
   */
  tags: string[];
  /** The most sockets `Sockets { socket_info }` rolls: its entries below the level `9999`, which never rolls. */
  maxSockets: number;
  /** `Mods { inventory_type }`: the slot the item goes in, `Weapon`, `Offhand`, `Helm`, `Ring`, `Flask`; `null` for none. */
  inventoryType: string | null;
  /**
   * `Mods { enable_rarity, disable_rarity }` applied down the chain, root first, a file's enables before its disables (no
   * template of the game enables in the same file a rarity it disables); in the game's order.
   */
  rarities: ItemRarity[];
  /** `Quality { max_quality }`; `0` without a `Quality` component, which rings, amulets and belts lack. */
  maxQuality: number;
}

/** The chain's end: `extends "nothing"`. */
const ROOT = 'nothing';

/** The level a `socket_info` entry gives a count that never rolls. */
const NEVER = 9999;

/** Client-side components, which say how the item is drawn, not what it is. */
const CLIENT = 'client';

const TOKEN = /"[^"]*"|[{}=]|[^\s{}="]+/g;

function unquote(token: string): string {
  return token.startsWith('"') ? token.slice(1, -1) : token;
}

/** Reads a template file's text: `extends`, then each component's `field = value` lines, nested and client blocks skipped. */
export function parseItemTemplate(text: string): ItemTemplateFile {
  const tokens = text.replace(/^\uFEFF/, '').match(TOKEN) ?? [];
  const file: ItemTemplateFile = { extends: null, components: {} };
  let depth = 0;
  let component: Record<string, string[]> | null = null;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]!;

    if (token === '{') {
      depth += 1;
    } else if (token === '}') {
      depth -= 1;
      component = depth === 0 ? null : component;
    } else if (depth === 0 && token === 'extends') {
      file.extends = unquote(tokens[(i += 1)] ?? ROOT);
    } else if (depth === 0 && tokens[i + 1] === '{') {
      component = token === CLIENT ? null : (file.components[token] ??= {});
    } else if (depth === 1 && component !== null && tokens[i + 1] === '=') {
      (component[token] ??= []).push(unquote(tokens[i + 2] ?? ''));
      i += 2;
    }
  }

  return file;
}

/** A template's path in the bundles: its id, as `InheritsFrom` and `extends` write it, plus `.it`. */
export function templatePath(id: string): string {
  return `${id}.it`;
}

/** A template file's text: UTF-16LE behind a byte order mark, as the game writes them, else UTF-8. */
function decodeTemplate(bytes: Uint8Array): string {
  return bytes[0] === 0xff && bytes[1] === 0xfe ? new TextDecoder('utf-16le').decode(bytes.subarray(2)) : new TextDecoder().decode(bytes);
}

/**
 * The template files of a chain, root first.
 * @throws When the bundles lack a template the chain names: a base read without it would lose its tags, sockets and slot
 * with no word of it.
 */
async function chainOf(source: GgpkSource, id: string, files: Map<string, Promise<ItemTemplateFile | null>>): Promise<ItemTemplateFile[]> {
  const chain: ItemTemplateFile[] = [];
  const seen = new Set<string>();

  // An empty id (a base with no `InheritsFrom`) and `nothing` end the chain, as does a template met twice.
  for (let next: string | null = id; next && next !== ROOT && !seen.has(next.toLowerCase()); ) {
    const key: string = next.toLowerCase();

    seen.add(key);

    if (!files.has(key)) {
      files.set(key, source.file(templatePath(next)).then((bytes) => (bytes === null ? null : parseItemTemplate(decodeTemplate(bytes)))));
    }

    const file: ItemTemplateFile | null = await files.get(key)!;

    if (file === null) {
      throw new Error(`item template not found: ${templatePath(next)}, in the chain of ${id}`);
    }

    chain.unshift(file);
    next = file.extends;
  }

  return chain;
}

/** The last value of a field along the chain, the child's over the parent's. */
function last(chain: ItemTemplateFile[], component: string, field: string): string | undefined {
  return chain.flatMap((file) => file.components[component]?.[field] ?? []).at(-1);
}

function maxSocketsOf(socketInfo: string | undefined): number {
  const counts = (socketInfo ?? '').split(/\s+/).flatMap((entry) => {
    const [count, level] = entry.split(':').map(Number);

    return count !== undefined && level !== undefined && level < NEVER ? [count] : [];
  });

  return Math.max(0, ...counts.filter(Number.isFinite));
}

function isRarity(value: string): value is ItemRarity {
  return (ITEM_RARITIES as readonly string[]).includes(value);
}

/** Rarities enabled and disabled down the chain, root first: a file's enables, then its disables. */
function raritiesOf(chain: ItemTemplateFile[]): ItemRarity[] {
  const rarities = new Set<ItemRarity>();

  for (const file of chain) {
    for (const rarity of file.components['Mods']?.['enable_rarity'] ?? []) {
      if (isRarity(rarity)) {
        rarities.add(rarity);
      }
    }

    for (const rarity of file.components['Mods']?.['disable_rarity'] ?? []) {
      if (isRarity(rarity)) {
        rarities.delete(rarity);
      }
    }
  }

  return ITEM_RARITIES.filter((rarity) => rarities.has(rarity));
}

function tagsOf(chain: ItemTemplateFile[]): string[] {
  let tags: string[] = [];

  for (const file of chain) {
    tags.push(...(file.components['Base']?.['tag'] ?? []));
    const removed = new Set(file.components['Base']?.['remove_tag'] ?? []);
    tags = tags.filter((tag) => !removed.has(tag));
  }

  return [...new Set(tags)];
}

/**
 * Reads a base's template chain from the bundles. `files` caches the template files across bases, which share most of
 * their chain.
 */
export async function loadItemTemplate(
  source: GgpkSource,
  id: string,
  files: Map<string, Promise<ItemTemplateFile | null>> = new Map(),
): Promise<ItemTemplate> {
  const chain = await chainOf(source, id, files);
  const quality = last(chain, 'Quality', 'max_quality');

  return {
    tags: tagsOf(chain),
    maxSockets: maxSocketsOf(last(chain, 'Sockets', 'socket_info')),
    inventoryType: last(chain, 'Mods', 'inventory_type') ?? null,
    rarities: raritiesOf(chain),
    maxQuality: quality !== undefined && Number.isFinite(Number(quality)) ? Number(quality) : 0,
  };
}
