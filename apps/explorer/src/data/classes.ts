/**
 * The one way the explorer reads its classes: tree-extractor's classes.json, as `TreeSource.classes`. Both sheets go
 * through these, so a class or an ascendancy GGG adds shows up everywhere with the next extraction.
 */

import type { CatalogAscendancy, CatalogClass } from '@poe2-toolkit/tree-core';

/** The class a sheet starts on: the catalog's first. */
export function defaultClassId(classes: readonly CatalogClass[]): number {
  return classes[0]?.id ?? 0;
}

export function findClass(classes: readonly CatalogClass[], classId: number): CatalogClass | undefined {
  return classes.find((cls) => cls.id === classId);
}

/** A class's ascendancies, none for a class the catalog does not have. */
export function ascendanciesOf(classes: readonly CatalogClass[], classId: number): readonly CatalogAscendancy[] {
  return findClass(classes, classId)?.ascendancies ?? [];
}

/** Whether the class has that ascendancy. */
export function hasAscendancy(classes: readonly CatalogClass[], classId: number, ascendancy: string): boolean {
  return ascendanciesOf(classes, classId).some((asc) => asc.id === ascendancy);
}
