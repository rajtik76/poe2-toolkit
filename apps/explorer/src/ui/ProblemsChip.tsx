import type { TooltipProblem } from '@poe2-toolkit/tooltip-core';
import { ToggleChip } from './ToggleChip';

/** Turns `showProblems` of a tooltip's input on and off, with how many problems it shows: a line of text is marked without it. No chip where there is nothing to show. */
export function ProblemsChip({ problems, pressed, onClick }: { problems: readonly TooltipProblem[] | undefined; pressed: boolean; onClick: () => void }) {
  const count = (problems ?? []).filter(({ code }) => code !== 'unverified-mod').length;

  return count === 0 && !pressed ? null : (
    <ToggleChip pressed={pressed} onClick={onClick}>
      show problems ({count})
    </ToggleChip>
  );
}
