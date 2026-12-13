export interface VirtualWindow {
  scrollTop: number;
  height: number;
  rowHeight: number;
  count: number;
  /** Rows kept rendered past each edge, so a fast scroll shows no gap. */
  overscan: number;
}

/** The rows to render for a fixed-height list: `start` inclusive, `end` exclusive. */
export function visibleRange({ scrollTop, height, rowHeight, count, overscan }: VirtualWindow): {
  start: number;
  end: number;
} {
  const first = Math.floor(scrollTop / rowHeight);
  const last = Math.ceil((scrollTop + height) / rowHeight);

  return { start: Math.max(0, first - overscan), end: Math.min(count, last + overscan) };
}
