import { useState } from 'react';
import { Callout, Card, KpiTile, SegmentedControl, type IconName } from '../design/components';
import { useAppState } from '../app/state';
import type { Cell, Kpi } from '../data/types';
import { CiPlot } from '../charts/CiPlot';
import { fmtInt, fmtNum, fmtPct } from '../lib/format';
import { HeatLegend, HeatTable, NotVisible, ZoneHeader, type HeatCell } from './shared';
import { Guide } from '../guide/Guide';

const KPI_ICON: Record<string, IconName> = {
  satisfaction_mean: 'chart',
  top2box: 'check',
  nps: 'users',
  alpha: 'flask',
};

function fmtKpi(k: Kpi, v: number | null) {
  if (v == null) return '–';
  if (k.unit === 'share') return fmtPct(v);
  if (k.unit === 'index') return `${v > 0 ? '+' : ''}${fmtInt(v)}`;
  return fmtNum(v);
}

const toHeat = (c: Cell): HeatCell => ({
  row: c.row,
  col: c.col,
  n: c.n,
  mean: c.mean,
  status: c.suppressed ? (c.reason ?? 'primary') : 'published',
});

export function ZoneD() {
  const { tenant, run } = useAppState();
  const { rows, cols } = tenant.dimensions;
  const d = run.zoneD;
  // Third dimension of the detail table; packages before schema 1.1 only know age groups.
  const detailLabel = tenant.dimensions.detail?.label ?? 'Altersgruppe';
  const ages = tenant.dimensions.detail?.values ?? [...new Set(d.detail.map((c) => c.ageGroup!))];
  const [ageChoice, setAge] = useState(ages[0]);
  const [colChoice, setCol] = useState(cols.values[0]);
  // Switching the tenant changes the categories; fall back to the first one.
  const age = ages.includes(ageChoice) ? ageChoice : ages[0];
  const col = cols.values.includes(colChoice) ? colChoice : cols.values[0];
  const detail = d.detail.filter((c) => c.ageGroup === age);
  const suppressedMain = d.cells.filter((c) => c.suppressed).length;
  const suppressedDetail = d.detail.filter((c) => c.suppressed).length;
  const overall = d.kpis.find((k) => k.id === 'satisfaction_mean');

  return (
    <div className="page">
      <ZoneHeader zone="d" lead="Nur Aggregate nach dem Privacy Gate." />
      <Guide id="zoneD.kpis" />
      <div className="grid grid--kpi">
        {d.kpis.map((k) => (
          <KpiTile
            key={k.id}
            label={k.label}
            value={fmtKpi(k, k.value)}
            icon={KPI_ICON[k.id] ?? 'chart'}
            tone={
              k.id === 'satisfaction_mean'
                ? 'accent'
                : k.id === 'top2box'
                  ? 'success'
                  : k.id === 'nps'
                    ? 'violet'
                    : 'neutral'
            }
            detail={
              k.ciLow != null && k.ciHigh != null
                ? `95-%-KI ${fmtKpi(k, k.ciLow)} – ${fmtKpi(k, k.ciHigh)} · n = ${fmtInt(k.n)}`
                : `Skala ${k.scale} · n = ${fmtInt(k.n)}`
            }
          />
        ))}
      </div>

      <Guide id="zoneD.heat" />
      <div className="grid grid--2-1">
        <Card
          title={`Zufriedenheit nach ${rows.label} × ${cols.label}`}
          subtitle={`${suppressedMain}/${d.cells.length} unterdrückt`}
        >
          <HeatTable
            rows={rows.values}
            cols={cols.values}
            cells={d.cells.map(toHeat)}
            rowLabel={rows.label}
            caption={`Mittlere Zufriedenheit nach ${rows.label} und ${cols.label}`}
          />
          <HeatLegend />
        </Card>
        <div className="stack">
          <Callout tone="success" title="Export-Prüfung bestanden">
            <p>Keine Personenspalten, keine Zelle mit n &lt; {run.config.k}.</p>
          </Callout>
          <NotVisible
            zone="d"
            items={[
              'Einzeldatensätze und Pseudonyme',
              `Zellen mit n < ${run.config.k}`,
              'Imputations-Flags',
            ]}
          />
        </div>
      </div>

      <Guide id="zoneD.ci" />
      <Card
        title={`Schätzer mit 95-%-Intervall je ${rows.label}`}

        actions={
          <SegmentedControl
            label={cols.label}
            hideLabel
            value={col}
            options={cols.values.map((v) => ({ value: v, label: v }))}
            onChange={setCol}
          />
        }
      >
        <CiPlot
          title={`Mittlere Zufriedenheit je ${rows.label} im ${cols.label} ${col}`}
          format={(v) => fmtNum(v, 1)}
          domain={[2, 5]}
          labelWidth={130}
          reference={
            overall
              ? { value: overall.value, label: `Gesamtmittel ${fmtNum(overall.value)}` }
              : undefined
          }
          rows={d.cells
            .filter((c) => c.col === col)
            .map((c) => ({
              key: c.row,
              label: c.row,
              value: c.mean,
              lo: c.ciLow,
              hi: c.ciHigh,
              note: c.suppressed
                ? `unterdrückt (${c.reason === 'primary' ? 'n < k' : 'sekundär'})`
                : undefined,
              detail: c.n != null ? <span className="text-2">n = {fmtInt(c.n)}</span> : undefined,
            }))}
        />
      </Card>

      <Guide id="zoneD.detail" />
      <Card
        title={`Detailtabelle × ${detailLabel}`}
        subtitle={`${suppressedDetail}/${d.detail.length} unterdrückt`}
        actions={
          <SegmentedControl
            label={detailLabel}
            hideLabel
            value={age}
            options={ages.map((a) => ({ value: a, label: a }))}
            onChange={setAge}
          />
        }
      >
        <HeatTable
          rows={rows.values}
          cols={cols.values}
          cells={detail.map(toHeat)}
          rowLabel={rows.label}
          caption={`Detailtabelle für ${detailLabel} ${age}`}
        />
        <HeatLegend />
      </Card>
    </div>
  );
}
