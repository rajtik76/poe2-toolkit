import { useState } from 'react';

const PREFIX = 'explorer:';

/** What the browser keeps under a key; null without it, or where the browser lets no page keep anything. */
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is blocked or full: the choice lasts for the page alone.
  }
}

/** A choice of the layout the browser remembers, as every sheet loads the page anew. */
export function useStored<T extends boolean | number>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const kept = read(key);

    return typeof kept === typeof initial ? (kept as T) : initial;
  });

  return [
    value,
    (next) => {
      setValue(next);
      write(key, next);
    },
  ];
}
