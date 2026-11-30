import { useId, type ReactNode } from 'react';
import { linear, niceTicks } from './scale';
import { useTooltip } from './Tooltip';
import { useWidth } from './useWidth';

export interface CiRow {
  key: string;
  label: string;
  value: number | null;
  lo: number | null;
  hi: number | null;
  color?: string;
  note?: string;
  detail?: ReactNode;
}

interface CiPlotProps {
  rows: CiRow[];
  title: string;
  domain?: [number, number];
  reference?: { value: number; label: string };
  format: (v: number) => string;
  labelWidth?: number;
}

/** Dot-and-whisker plot (estimate with 95 % interval), one row per entry. */
export function CiPlot({ rows, title, domain, reference, format, labelWidth = 170 }: CiPlotProps) {
  const { ref: tipRef, show, showAt, hide, node: tipNode } = useTooltip();
  const id = useId();
  const W = useWidth(tipRef, 640);
  const rowH = 30;
  const m = { t: 8, r: 16, b: 30, l: labelWidth };
  const H = m.t + m.b + rows.length * rowH;
  const vals = rows.flatMap((r) => [r.lo, r.hi, r.value]).filter((v): v is number => v != null);
  const [d0, d1] = domain ?? [
    Math.min(...vals, reference?.value ?? Infinity),
    Math.max(...vals, reference?.value ?? -Infinity),
  ];
  const pad = (d1 - d0) * 0.06 || 0.1;
  const ticks = niceTicks(d0 - (domain ? 0 : pad), d1 + (domain ? 0 : pad), 5);
  const x = linear(ticks[0], ticks[ticks.length - 1], m.l, W - m.r);

  return (
    <div className="chart" ref={tipRef}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} className="chart__svg">
        <title id={id}>{title}</title>
        {ticks.map((t) => (
          <g key={t} className="chart__grid">
            <line x1={x(t)} x2={x(t)} y1={m.t} y2={H - m.b} />
            <text x={x(t)} y={H - m.b + 18} textAnchor="middle">
              {format(t)}
            </text>
          </g>
        ))}
        {reference && (
          <g className="chart__ref">
            <line x1={x(reference.value)} x2={x(reference.value)} y1={m.t - 4} y2={H - m.b} />
          </g>
        )}
        {rows.map((r, i) => {
          const cy = m.t + i * rowH + rowH / 2;
          const color = r.color ?? 'var(--chart-1)';
          const content = (
            <>
              <strong>{r.label}</strong>
              {r.value == null ? (
                <span>{r.note ?? 'kein Wert'}</span>
              ) : (
                <span>
                  {format(r.value)}
                  {r.lo != null && r.hi != null && ` [${format(r.lo)}; ${format(r.hi)}]`}
                </span>
              )}
              {r.detail}
            </>
          );
          return (
            <g
              key={r.key}
              tabIndex={0}
              className="chart__mark"
              aria-label={`${r.label}: ${r.value == null ? (r.note ?? 'kein Wert') : format(r.value)}`}
              onMouseMove={(e) => show(e, content)}
              onMouseLeave={hide}
              onFocus={(e) => showAt(e.currentTarget, content)}
              onBlur={hide}
            >
              <rect x={0} y={cy - rowH / 2} width={W} height={rowH} className="chart__row" />
              <text x={m.l - 12} y={cy} dy="0.32em" textAnchor="end" className="chart__label">
                {r.label}
              </text>
              {r.value == null ? (
                <text x={m.l + 4} y={cy} dy="0.32em" className="chart__note">
                  {r.note ?? '–'}
                </text>
              ) : (
                <>
                  {r.lo != null && r.hi != null && (
                    <line
                      x1={x(r.lo)}
                      x2={x(r.hi)}
                      y1={cy}
                      y2={cy}
                      stroke={color}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  )}
                  <circle
                    cx={x(r.value)}
                    cy={cy}
                    r={5}
                    fill={color}
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>
      {reference && <p className="chart__caption">Senkrechte Linie: {reference.label}</p>}
      {tipNode}
    </div>
  );
}
