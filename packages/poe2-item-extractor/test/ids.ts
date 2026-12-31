import type { TableRow } from '@poe2-toolkit/ggpk';

/**
 * In-memory tables with what every row of the game's has: an id and a number of its own. A base's id is its name where the
 * row gives none, which a test then reads it by.
 */
export function withIds<T extends Record<string, TableRow[]>>(tables: T): T {
  return {
    ...tables,
    ...(tables.BaseItemTypes && { BaseItemTypes: tables.BaseItemTypes.map((row, index) => ({ Id: row.Name, HASH32: 1000 + index, ...row })) }),
    ...(tables.Words && { Words: tables.Words.map((row, index) => ({ HASH32: 2000 + index, ...row })) }),
  };
}
