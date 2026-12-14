/** Where the hover tooltip sits: beside the pointer, on whichever side keeps it inside the tree's area. */

/** Distance between the pointer and the tooltip, and between the tooltip and the area's edge. */
export const POINTER_GAP = 16;
export const AREA_MARGIN = 8;

export function placeHoverTooltip(
  pointer: { x: number; y: number },
  size: { w: number; h: number },
  area: { w: number; h: number },
): { left: number; top: number } {
  const right = pointer.x + POINTER_GAP;
  const below = pointer.y + POINTER_GAP;
  const left = right + size.w > area.w - AREA_MARGIN ? pointer.x - POINTER_GAP - size.w : right;
  const top = below + size.h > area.h - AREA_MARGIN ? pointer.y - POINTER_GAP - size.h : below;

  return { left: Math.max(AREA_MARGIN, left), top: Math.max(AREA_MARGIN, top) };
}
