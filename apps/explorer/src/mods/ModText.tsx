import { markupLines, TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { TooltipText } from '@poe2-toolkit/tooltip-react';

/** What a mod's lines are drawn with: tooltip-extractor's data and where its art is; null until it loads. */
export interface ModTextKit {
  data: TooltipData;
  artUrl: (reference: string) => string;
}

/**
 * A mod's lines as the game writes them on an item, through tooltip-react's TooltipText: each line read by tooltip-core's
 * `markupLines` in the mods' colour, a keyword underlined with its popup, its numbers picked out (`numbers`) for the
 * sheet's CSS to colour them apart: a reading aid for a long list, as poe2db has, not the game's look. Until the tooltip data loads, the same lines
 * as the toolkit gives them without their links (`stats`, a range's lines).
 */
export function ModText({ markup, plain, kit }: { markup: readonly string[]; plain: readonly string[]; kit: ModTextKit | null }) {
  if (kit === null) {
    return (
      <div className="mod-text">
        {plain.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
    );
  }

  return (
    <TooltipText
      className="mod-text"
      lines={markup.flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, kit.data))}
      numbers
      data={kit.data}
      artUrl={kit.artUrl}
    />
  );
}
