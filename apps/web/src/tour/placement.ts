// Placement of the tour panel (#54): it sits in the bottom-right corner and moves to
// the top right when that hides less of the highlighted element without hiding the
// start of it.

export interface Box {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Quiet time after the last scroll event before the panel is placed again. */
export const SETTLE_MS = 150;

/** Width of the highlight outline around a target, including its offset. */
const OUTLINE = 7;

function overlapArea(a: Box, b: Box) {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Returns whether the panel should move to the top. `panel` describes its size and
 * horizontal position, `bottomGap` and `topOffset` its distance to the viewport edges.
 */
export function prefersTop(
  target: Box,
  panel: { left: number; right: number; height: number },
  viewportHeight: number,
  bottomGap: number,
  topOffset: number,
) {
  const marked = {
    top: target.top - OUTLINE,
    right: target.right + OUTLINE,
    bottom: target.bottom + OUTLINE,
    left: target.left - OUTLINE,
  };
  const { left, right, height } = panel;
  const bottom = viewportHeight - bottomGap;
  const atBottom = overlapArea(marked, { left, right, top: bottom - height, bottom });
  const atTop = overlapArea(marked, { left, right, top: topOffset, bottom: topOffset + height });
  // At the top it may only cover a target whose start has already left the viewport.
  return atTop < atBottom && (atTop === 0 || marked.top < 0);
}
