import { statTotals } from '@poe2-toolkit/item-core';

export interface StatBreakdownProps<S> {
  /** The values with their sources, as the core gives them. */
  stats: readonly { stat: string; value: number; source: S }[];
  /** What a source is called. */
  nameOf: (source: S) => string;
}

/** Each stat's total, opened to the sources it is made of. */
export function StatBreakdown<S>({ stats, nameOf }: StatBreakdownProps<S>) {
  return (
    <div className="stat-breakdown">
      {Object.entries(statTotals(stats)).map(([stat, total]) => (
        <details key={stat}>
          <summary>
            <span>{stat}</span>
            <b>{total}</b>
          </summary>
          <ul>
            {stats.flatMap((each, i) =>
              each.stat === stat
                ? [
                    <li key={i}>
                      <span>{nameOf(each.source)}</span>
                      <b>{each.value}</b>
                    </li>,
                  ]
                : [],
            )}
          </ul>
        </details>
      ))}
    </div>
  );
}
