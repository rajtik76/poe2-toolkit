import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';
import type { TooltipPin } from '@poe2-toolkit/tooltip-react';
import type { TreeNode } from '@poe2-toolkit/tree-core';
import { useLayoutEffect, useRef, useState } from 'react';
import { placeHoverTooltip } from './hoverPlacement';

/** The tooltip data and where its images are served from, once they have loaded. */
export interface TooltipKit {
  data: TooltipData;
  artUrl: (reference: string) => string;
}

/**
 * A node's tooltip over the tree, as an app shows it: beside the pointer, kept inside the area. While the pin holds it
 * (Alt down, or pinned) it takes the pointer, so its keyword popups and its pin can be reached.
 */
export function HoverTooltip({
  node,
  pointer,
  area,
  kit,
  pin,
  onPin,
}: {
  node: TreeNode;
  pointer: { x: number; y: number };
  area: { w: number; h: number };
  kit: TooltipKit;
  pin: TooltipPin;
  /** The pin button: pins, or closes a pinned tooltip. */
  onPin: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Measured when it shows, then again whenever it resizes: the header art and the oils arrive after the first draw.
  useLayoutEffect(() => {
    const element = box.current!;
    const measure = (): void => {
      const next = { w: element.offsetWidth, h: element.offsetHeight };

      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const { left, top } = placeHoverTooltip(pointer, size, area);

  return (
    <div ref={box} className="hover-tooltip" style={{ left, top, pointerEvents: pin.held ? 'auto' : 'none' }}>
      <TooltipView tooltip={buildTooltip({ kind: 'node', node }, kit.data)} data={kit.data} artUrl={kit.artUrl} pin={{ pinned: pin.pinned, onToggle: onPin }} />
    </div>
  );
}
