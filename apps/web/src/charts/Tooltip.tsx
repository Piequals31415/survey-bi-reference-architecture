import { useCallback, useRef, useState, type ReactNode } from 'react';

export interface TipState {
  x: number;
  y: number;
  flip: boolean;
  content: ReactNode;
}

/** Hover tooltip positioned relative to the chart container. */
export function useTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);

  const show = useCallback((e: { clientX: number; clientY: number }, content: ReactNode) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const x = e.clientX - box.left;
    setTip({ x, y: e.clientY - box.top, flip: x > box.width * 0.6, content });
  }, []);

  /** For keyboard focus: anchor at the element's center. */
  const showAt = useCallback((el: Element, content: ReactNode) => {
    const box = ref.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!box) return;
    const x = r.left + r.width / 2 - box.left;
    setTip({ x, y: r.top - box.top, flip: x > box.width * 0.6, content });
  }, []);

  const hide = useCallback(() => setTip(null), []);

  const node = tip ? (
    <div
      className="chart-tip"
      role="status"
      style={{
        left: tip.x,
        top: tip.y,
        transform: `translate(${tip.flip ? 'calc(-100% - 12px)' : '12px'}, -50%)`,
      }}
    >
      {tip.content}
    </div>
  ) : null;

  return { ref, show, showAt, hide, node };
}
