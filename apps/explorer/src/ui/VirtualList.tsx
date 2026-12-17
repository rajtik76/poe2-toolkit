import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { rowOffsets, visibleRange, visibleRows } from './virtualRange';

/**
 * A scrolling list that renders only the rows in view. Every row is `rowHeight` pixels tall, or as tall as
 * `rowHeight(item)` says for rows of their own heights (a mod of three lines). An optional `header` sticks to the top
 * while the rows scroll under it, and shares their width, scrollbar included.
 */
export function VirtualList<T>({
  items,
  rowHeight,
  renderRow,
  header,
}: {
  items: readonly T[];
  rowHeight: number | ((item: T) => number);
  renderRow: (item: T) => ReactNode;
  header?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ scrollTop: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current!;
    const measure = () => setView({ scrollTop: element.scrollTop, height: element.clientHeight });
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // Rows of their own heights: where each starts, once per list.
  const offsets = useMemo(() => (typeof rowHeight === 'number' ? null : rowOffsets(items.map(rowHeight))), [items, rowHeight]);
  const { start, end } =
    offsets === null
      ? visibleRange({ ...view, rowHeight: rowHeight as number, count: items.length, overscan: 8 })
      : visibleRows({ ...view, offsets, overscan: 8 });
  const top = (index: number) => (offsets === null ? index * (rowHeight as number) : offsets[index]!);

  return (
    <div
      ref={ref}
      className="ui-virtual-list"
      onScroll={(event) => setView({ scrollTop: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}
    >
      {header !== undefined && <div className="ui-virtual-list-header">{header}</div>}
      <div style={{ height: top(items.length), position: 'relative' }}>
        {items.slice(start, end).map((item, i) => (
          <div key={start + i} style={{ position: 'absolute', top: top(start + i), height: top(start + i + 1) - top(start + i), left: 0, right: 0 }}>
            {renderRow(item)}
          </div>
        ))}
      </div>
    </div>
  );
}
