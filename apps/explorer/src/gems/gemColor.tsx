import type { GemColor } from '@poe2-toolkit/gem-extractor';
import { Badge } from '../ui/Badge';

/** The class that tints a badge or a chip in a gem colour (styles.css). */
export function gemColorClass(color: GemColor): string {
  return `gem-color gem-color-${color}`;
}

/** A gem's colour as the data has it, on a fill of that colour. */
export function GemColorBadge({ color }: { color: GemColor }) {
  return <Badge className={gemColorClass(color)}>color {color}</Badge>;
}
