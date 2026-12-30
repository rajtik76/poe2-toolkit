import { statTotals } from '@poe2-toolkit/item-core';

export interface StatBreakdownProps<S> {
  /** The values with their sources, as the core gives them. */
  stats: readonly { stat: string; value: number; source: S; radiusPassives?: 'small' | 'notable' }[];
  /** What a source is called. */
  nameOf: (source: S) => string;
}

/** Each stat's total, opened to the sources it is made of, then what goes to the passives in a jewel's radius, in no total. */
export function StatBreakdown<S>({ stats, nameOf }: StatBreakdownProps<S>) {
  const ofRadius = stats.filter(({ radiusPassives }) => radiusPassives !== undefined);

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
              each.stat === stat && each.radiusPassives === undefined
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
      {ofRadius.length > 0 && (
        <>
          <p className="caption">radiusPassives · to each passive in the jewel's radius, not to the character: in no total</p>
          <ul>
            {ofRadius.map(({ stat, value, source, radiusPassives }, i) => (
              <li key={i}>
                <span>
                  {stat} · {radiusPassives} · {nameOf(source)}
                </span>
                <b>{value}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
