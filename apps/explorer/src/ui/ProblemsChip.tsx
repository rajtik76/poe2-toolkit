import { ToggleChip } from './ToggleChip';

/** Turns `showProblems` of a tooltip's input on and off, with how many problems the tooltip has. No chip where there is nothing to show. */
export function ProblemsChip({ count, pressed, onClick }: { count: number; pressed: boolean; onClick: () => void }) {
  return count === 0 && !pressed ? null : (
    <ToggleChip pressed={pressed} onClick={onClick}>
      show problems ({count})
    </ToggleChip>
  );
}
