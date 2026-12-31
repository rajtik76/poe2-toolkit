/** How wide a side panel can be, in pixels, and how far an arrow key moves its edge. */
export interface WidthRange {
  min: number;
  max: number;
  initial: number;
}

/** The list on the left. */
export const LIST_WIDTH: WidthRange = { min: 220, max: 460, initial: 290 };

/** The detail on the right: the minimum keeps a package's stage tabs on one line. */
export const DETAIL_WIDTH: WidthRange = { min: 320, max: 820, initial: 400 };

/** What the panels leave the drawing between them; `--drawing-min` in styles.css. */
export const DRAWING_MIN = 300;

export const WIDTH_STEP = 24;

/** A panel width kept inside its range. */
export function clampWidth(width: number, { min, max }: WidthRange): number {
  return Math.round(Math.min(max, Math.max(min, width)));
}
