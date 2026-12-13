import { GemIcon } from './GemIcon';
import type { GemEntry } from './gemQuery';

/** Every listed gem by its icon, as the bundle's picture: the PNGs buildGemIcons decoded. A click picks the gem. */
export function GemGrid({ gems, artUrl, onPick }: { gems: readonly GemEntry[]; artUrl: (reference: string) => string; onPick: (key: string) => void }) {
  return (
    <ul className="gem-grid">
      {gems.map(({ key, gem }) => (
        <li key={key}>
          <button type="button" title={gem.name} aria-label={gem.name} onClick={() => onPick(key)}>
            <GemIcon gem={gem} url={artUrl} />
          </button>
        </li>
      ))}
    </ul>
  );
}
