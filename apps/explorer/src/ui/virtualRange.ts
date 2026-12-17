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

/** Where each row starts in a list of rows of their own heights, and where the last ends: `heights.length + 1` offsets. */
export function rowOffsets(heights: readonly number[]): number[] {
  const offsets = [0];

  for (const height of heights) {
    offsets.push(offsets[offsets.length - 1]! + height);
  }

  return offsets;
}

/** The first row that ends below `y`: a binary search over the offsets. */
function rowAt(offsets: readonly number[], y: number): number {
  let low = 0;
  let high = offsets.length - 2;

  while (low < high) {
    const middle = (low + high) >> 1;

    if (offsets[middle + 1]! <= y) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

/** The rows to render for a list of rows of their own heights (`rowOffsets`): `start` inclusive, `end` exclusive. */
export function visibleRows({ scrollTop, height, offsets, overscan }: { scrollTop: number; height: number; offsets: readonly number[]; overscan: number }): {
  start: number;
  end: number;
} {
  const count = offsets.length - 1;

  if (count === 0) {
    return { start: 0, end: 0 };
  }

  const first = rowAt(offsets, scrollTop);
  const last = rowAt(offsets, scrollTop + height) + 1;

  return { start: Math.max(0, first - overscan), end: Math.min(count, last + overscan) };
}
