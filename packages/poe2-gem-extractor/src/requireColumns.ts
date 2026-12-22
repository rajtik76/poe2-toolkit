/** Refuses tables decoded without a column the build reads, whose absence would read as a value of the game's. */

/**
 * @throws when the table's rows lack one of `columns`: decoded for an older version of the package, say. A row has every
 * column its table was decoded with, so the first one tells.
 */
export function requireColumns(name: string, rows: readonly object[], columns: readonly string[]): void {
  const row = rows[0];
  const missing = row ? columns.filter((column) => !Object.hasOwn(row, column)) : [];

  if (missing.length > 0) {
    throw new Error(`${name} was decoded without ${missing.join(', ')}: decode the columns gem-extractor's README lists`);
  }
}
