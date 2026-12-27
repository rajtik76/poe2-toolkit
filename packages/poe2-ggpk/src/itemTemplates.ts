/**
 * The item templates, `Metadata/Items/**\/*.it`: what an item is made of that no table holds. A base names its template
 * in `BaseItemTypes.InheritsFrom`; a template extends another, up to `Metadata/Items/Item`, and each component merges
 * down the chain: a field the child sets replaces the parent's, an empty component (`Sockets {}` of a shield) keeps them.
 */

import type { GgpkSource } from './source.js';

/** One template file as written: the template it extends and its components' fields, a repeated field's values in order. */
export interface ItemTemplateFile {
  extends: string | null;
  components: Record<string, Record<string, string[]>>;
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
 * The template files of a chain, root first, from `BaseItemTypes.InheritsFrom` up. `files` caches the files read across
 * the bases, which share most of their chain.
 * @throws When the bundles lack a template the chain names: a base read without it would lose its tags, sockets and slot
 * with no word of it.
 */
export async function itemTemplateChain(
  source: GgpkSource,
  id: string,
  files: Map<string, Promise<ItemTemplateFile | null>> = new Map(),
): Promise<ItemTemplateFile[]> {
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

/** A field's value down the chain, the child's over the parent's: the last one written. */
export function templateField(chain: ItemTemplateFile[], component: string, field: string): string | undefined {
  return chain.flatMap((file) => file.components[component]?.[field] ?? []).at(-1);
}

/**
 * The most sockets a template's `Sockets { socket_info }` rolls: the highest count of its `sockets:level:weight` entries
 * below the level `9999`, which never rolls. `0` without one.
 */
export function templateMaxSockets(chain: ItemTemplateFile[]): number {
  const counts = (templateField(chain, 'Sockets', 'socket_info') ?? '').split(/\s+/).flatMap((entry) => {
    const [count, level] = entry.split(':').map(Number);

    return count !== undefined && level !== undefined && level < NEVER ? [count] : [];
  });

  return Math.max(0, ...counts.filter(Number.isFinite));
}

/** The most quality a template takes, `Quality { max_quality }`. `0` without one. */
export function templateMaxQuality(chain: ItemTemplateFile[]): number {
  const quality = Number(templateField(chain, 'Quality', 'max_quality'));

  return Number.isFinite(quality) ? quality : 0;
}
