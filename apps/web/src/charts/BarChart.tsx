import { useId } from 'react';
import { linear, niceTicks } from './scale';
import { useTooltip } from './Tooltip';
import { useWidth } from './useWidth';
import { fmtInt } from '../lib/format';

interface BarChartProps {
  data: { label: string; value: number; detail?: string }[];
  title: string;
  valueFormat?: (v: number) => string;
  height?: number;
  color?: string;
}

/** Vertical bars with value labels; single series, so no legend. */
export function BarChart({
  data,
  title,
  valueFormat = fmtInt,
  height = 220,
  color = 'var(--chart-1)',
}: BarChartProps) {
  const { ref: tipRef, show, showAt, hide, node: tipNode } = useTooltip();
  const id = useId();
  const W = useWidth(tipRef, 560);
  const m = { t: 20, r: 8, b: 28, l: 44 };
  const max = Math.max(...data.map((d) => d.value)) * 1.08;
  const ticks = niceTicks(0, max, 4);
  const y = linear(0, ticks[ticks.length - 1], height - m.b, m.t);
  const band = (W - m.l - m.r) / data.length;
  const bw = Math.min(56, band * 0.56);

  return (
    <div className="chart" ref={tipRef}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-labelledby={id} className="chart__svg">
        <title id={id}>{title}</title>
        {ticks.map((t) => (
          <g key={t} className="chart__grid">
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {valueFormat(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = m.l + band * i + (band - bw) / 2;
          const top = y(d.value);
          const h = Math.max(0, height - m.b - top);
          const content = (
            <>
              <strong>{d.label}</strong>
              <span>{valueFormat(d.value)}</span>
              {d.detail && <span className="text-2">{d.detail}</span>}
            </>
          );
          return (
            <g
              key={d.label}
              tabIndex={0}
              className="chart__mark"
              aria-label={`${d.label}: ${valueFormat(d.value)}`}
              onMouseMove={(e) => show(e, content)}
              onMouseLeave={hide}
              onFocus={(e) => showAt(e.currentTarget, content)}
              onBlur={hide}
            >
              <rect
                x={m.l + band * i}
                y={m.t}
                width={band}
                height={height - m.t - m.b}
                fill="transparent"
              />
              <path
                d={`M${x},${top + Math.min(4, h)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${height - m.b} H${x} Z`}
                fill={color}
              />
              <text x={x + bw / 2} y={top - 6} textAnchor="middle" className="chart__value">
                {valueFormat(d.value)}
              </text>
              <text
                x={x + bw / 2}
                y={height - m.b + 18}
                textAnchor="middle"
                className="chart__axis"
              >
                {d.label}
              </text>
            </g>
          );
        })}
        <line
          className="chart__baseline"
          x1={m.l}
          x2={W - m.r}
          y1={height - m.b}
          y2={height - m.b}
        />
      </svg>
      {tipNode}
    </div>
  );
}
