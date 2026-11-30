/**
 * The boundary every extractor depends on, and the only thing that knows where bytes come from (CDN, local install or
 * cache). Dependency-free on purpose: extractors import only the type, none of the heavy acquisition stack.
 */

export type TableRow = Record<string, unknown>;

export interface GgpkSource {
  /** Decoded rows of a table (e.g. `PassiveSkills`), in table order. Column selection is the source's concern. */
  table(name: string): Promise<TableRow[]>;

  /**
   * Raw bytes of a file by logical path (e.g. `metadata/passiveskillgraph.psg`), or `null` if the patch has no such
   * file. Rejects when the file exists but can't be fetched (a CDN 404 or timeout), so a patch the CDN has not fully
   * served fails the run instead of shipping without it.
   */
  file(path: string): Promise<Uint8Array | null>;
}
