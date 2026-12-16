import { useId } from 'react';
import { linear, niceTicks } from './scale';
import { useTooltip } from './Tooltip';
import { useWidth } from './useWidth';
import { Legend } from './Legend';

interface Series {
  key: string;
  label: string;
  color: string;
}

interface GroupedBarChartProps {
  categories: string[];
  series: Series[];
  value: (category: string, seriesKey: string) => number;
  title: string;
  valueFormat: (v: number) => string;
  height?: number;
  yMax?: number;
  /** Axis label lines per category (default: the category itself on one line). */
  labelLines?: (category: string) => string[];
}

export function GroupedBarChart({
  categories,
  series,
  value,
  title,
  valueFormat,
  height = 240,
  yMax,
  labelLines = (c) => [c],
}: GroupedBarChartProps) {
  const { ref: tipRef, show, showAt, hide, node: tipNode } = useTooltip();
  const id = useId();
  const W = useWidth(tipRef, 560);
  const lines = Math.max(...categories.map((c) => labelLines(c).length));
  const m = { t: 22, r: 8, b: 30 + (lines - 1) * 14, l: 52 };
  const all = categories.flatMap((c) => series.map((s) => value(c, s.key)));
  const ticks = niceTicks(0, yMax ?? Math.max(...all, 1e-6) * 1.12, 4);
  const top = ticks[ticks.length - 1];
  const y = linear(0, top, height - m.b, m.t);
  const band = (W - m.l - m.r) / categories.length;
  const gap = 2;
  const bw = Math.min(30, (band * 0.7 - gap * (series.length - 1)) / series.length);
  const groupW = bw * series.length + gap * (series.length - 1);

  return (
    <div className="chart" ref={tipRef}>
      <Legend items={series} />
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
        {categories.map((c, ci) => {
          const gx = m.l + band * ci + (band - groupW) / 2;
          return (
            <g key={c}>
              {series.map((s, si) => {
                const v = value(c, s.key);
                const x = gx + si * (bw + gap);
                const yt = y(v);
                const h = Math.max(0, height - m.b - yt);
                const r = Math.min(4, h, bw / 2);
                const content = (
                  <>
                    <strong>{c}</strong>
                    <span>
                      <i className="swatch" style={{ background: s.color }} /> {s.label}:{' '}
                      {valueFormat(v)}
                    </span>
                  </>
                );
                return (
                  <g
                    key={s.key}
                    tabIndex={0}
                    className="chart__mark"
                    aria-label={`${c}, ${s.label}: ${valueFormat(v)}`}
                    onMouseMove={(e) => show(e, content)}
                    onMouseLeave={hide}
                    onFocus={(e) => showAt(e.currentTarget, content)}
                    onBlur={hide}
                  >
                    <rect
                      x={x - 1}
                      y={m.t}
                      width={bw + 2}
                      height={height - m.t - m.b}
                      fill="transparent"
                    />
                    {h > 0 ? (
                      <path
                        d={`M${x},${yt + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${height - m.b} H${x} Z`}
                        fill={s.color}
                      />
                    ) : (
                      <rect x={x} y={height - m.b - 2} width={bw} height={2} fill={s.color} />
                    )}
                  </g>
                );
              })}
              <text
                x={gx + groupW / 2}
                y={height - m.b + 19}
                textAnchor="middle"
                className="chart__axis"
              >
                {labelLines(c).map((line, li) => (
                  <tspan key={li} x={gx + groupW / 2} dy={li === 0 ? 0 : 14}>
                    {line}
                  </tspan>
                ))}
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
