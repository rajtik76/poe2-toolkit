export const PANEL_WIDTH = { min: 340, max: 820, initial: 440, step: 24 } as const;

/** A panel width kept inside the allowed range. */
export function clampWidth(width: number): number {
  return Math.round(Math.min(PANEL_WIDTH.max, Math.max(PANEL_WIDTH.min, width)));
}
