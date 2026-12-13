import { ExternalLink } from './ExternalLink';

export interface TitleEntry {
  term: string;
  value: string;
  /** Makes the value a link. */
  href?: string;
}

/** The drawing's title block: what the sheet shows, where its data came from, and the author's stamp. */
export function TitleBlock({ entries }: { entries: readonly TitleEntry[] }) {
  return (
    <div className="ui-title-block">
      <dl>
        {entries.map((entry) => (
          <div key={entry.term}>
            <dt>{entry.term}</dt>
            <dd>{entry.href === undefined ? entry.value : <ExternalLink href={entry.href}>{entry.value}</ExternalLink>}</dd>
          </div>
        ))}
      </dl>
      <img src="brand/rajtmajer-stamp-white.svg" alt="Rajtmajer" width={96} height={96} />
    </div>
  );
}
