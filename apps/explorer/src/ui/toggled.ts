/** A set with the value added, or taken out when it was in. */
export function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);

  if (!next.delete(value)) {
    next.add(value);
  }

  return next;
}
