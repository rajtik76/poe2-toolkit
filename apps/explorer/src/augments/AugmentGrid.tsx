import { AugmentIcon } from './AugmentIcon';
import type { AugmentEntry } from './augmentQuery';

/** Every listed augment by its icon, the PNGs rune-extractor decoded. A click picks the augment. */
export function AugmentGrid({ augments, artUrl, onPick }: { augments: readonly AugmentEntry[]; artUrl: (reference: string) => string; onPick: (name: string) => void }) {
  return (
    <ul className="item-grid">
      {augments.map(({ name, augment }) => (
        <li key={name}>
          <button type="button" title={name} aria-label={name} onClick={() => onPick(name)}>
            <AugmentIcon augment={augment} url={artUrl} />
          </button>
        </li>
      ))}
    </ul>
  );
}
