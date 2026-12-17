/** A whole number of an input, kept to a range; the old value for anything else. */
export function clamped(text: string, min: number, max: number, old: number): number {
  const value = Number.parseInt(text, 10);

  return Number.isNaN(value) ? old : Math.min(max, Math.max(min, value));
}
