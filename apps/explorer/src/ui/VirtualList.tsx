import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { visibleRange } from './virtualRange';

/**
 * A scrolling list that renders only the rows in view. Every row is `rowHeight` pixels tall. An optional `header`
 * sticks to the top while the rows scroll under it, and shares their width, scrollbar included.
 */
export function VirtualList<T>({
  items,
  rowHeight,
  renderRow,
  header,
}: {
  items: readonly T[];
  rowHeight: number;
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

  const { start, end } = visibleRange({ ...view, rowHeight, count: items.length, overscan: 8 });

  return (
    <div
      ref={ref}
      className="ui-virtual-list"
      onScroll={(event) => setView({ scrollTop: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}
    >
      {header !== undefined && <div className="ui-virtual-list-header">{header}</div>}
      <div style={{ height: items.length * rowHeight, position: 'relative' }}>
        {items.slice(start, end).map((item, i) => (
          <div key={start + i} style={{ position: 'absolute', top: (start + i) * rowHeight, height: rowHeight, left: 0, right: 0 }}>
            {renderRow(item)}
          </div>
        ))}
      </div>
    </div>
  );
}
