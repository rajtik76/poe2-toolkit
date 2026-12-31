import type { ItemInstance } from '@poe2-toolkit/item-core';
import { augmentsFromLines } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData } from '@poe2-toolkit/tooltip-core';
import { useMemo, useState } from 'react';
import { Field } from '../ui/Field';
import { TextArea } from '../ui/TextArea';
import { ChipButton } from '../ui/ToggleChip';

export interface RuneLinesProps {
  /** The extractors' data the lines are read against: the items, the augments, the mods and both description files. */
  data: ItemInstanceData;
  /** The item, its sockets as many as it has. */
  item: ItemInstance;
  /** Puts an answer in the item's sockets. */
  onFill: (sockets: (string | null)[]) => void;
}

/**
 * The augments in the item's sockets read back from the "(rune)" lines of its copied text (Ctrl+C), which names none:
 * tooltip-core's augmentsFromLines, every combination that makes them, each one click from the sockets.
 */
export function RuneLines({ data, item, onFill }: RuneLinesProps) {
  const [text, setText] = useState('');
  const lines = useMemo(() => text.split('\n').filter((line) => line.trim() !== ''), [text]);
  const found = useMemo(() => (lines.length === 0 ? null : augmentsFromLines(data, item, lines)), [data, item, lines]);

  return (
    <div className="rune-lines">
      <Field label="Rune lines of its copied text (Ctrl+C)">
        {(label) => <TextArea value={text} onChange={setText} labelledBy={label} />}
      </Field>
      {found !== null && (
        <p className="caption">{found.length === 0 ? 'No augments make these lines (augmentsFromLines).' : `${found.length} way(s) to make them (augmentsFromLines):`}</p>
      )}
      {found !== null && found.length > 0 && (
        <div className="rune-lines-found">
          {found.map((sockets) => {
            const names = sockets.flatMap((id) => (id === null ? [] : [data.augments[id]!.name])).join(', ');

            return (
              <ChipButton key={names} label={`Put ${names} in the sockets`} onClick={() => onFill(sockets)}>
                {names}
              </ChipButton>
            );
          })}
        </div>
      )}
    </div>
  );
}
