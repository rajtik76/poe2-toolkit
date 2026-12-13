import { Label } from '../ui/Label';

/** Stat lines as the game words them, set apart so they read as game text, not as the explorer's. */
export function StatBlock({ label, stats }: { label: string; stats: readonly string[] }) {
  if (stats.length === 0) {
    return null;
  }

  return (
    <div className="stat-block">
      <Label>{label}</Label>
      <ul>
        {stats.map((stat, i) => (
          <li key={i}>{stat}</li>
        ))}
      </ul>
    </div>
  );
}
