import { Badge, Callout, Card, KpiTile, Switch } from '../design/components';
import { useState } from 'react';
import { useAppState } from '../app/state';
import { fmtInt, fmtPct } from '../lib/format';
import { HeatLegend, HeatTable, PageHeader } from './shared';
import { Guide } from '../guide/Guide';

export function Gate() {
  const { run, ks, setK } = useAppState();
  const g = run.gate;
  const [showMeans, setShowMeans] = useState(true);
  const primary = g.after.filter((c) => c.status === 'primary').length;
  const secondary = g.after.filter((c) => c.status === 'secondary').length;
  const affected = g.before
    .filter((c) => g.after.find((a) => a.row === c.row && a.col === c.col)?.status !== 'published')
    .reduce((s, c) => s + c.n, 0);
  const total = g.before.reduce((s, c) => s + c.n, 0);
  const rowLabel = g.quasiIdentifiers[0];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Stufe 7 · Statistische Geheimhaltung"
        eyebrowIcon="filter"
        title="Privacy Gate"
        lead="Einziger Ausgang aus Zone C."
      />

      <Callout tone="warning" title="Synthetisches Beispiel">
        <p>„Vor dem Gate“ sieht nur der Treuhänder.</p>
      </Callout>

      <Guide id="gate.kpis" />
      <div className="grid grid--kpi">
        <KpiTile
          label="Schwellenwert"
          value={`k = ${g.k}`}
          icon="filter"
          tone="accent"
          detail={g.quasiIdentifiers.join(' × ')}
        />
        <KpiTile
          label="Primär unterdrückt"
          value={primary}
          icon="x"
          tone="danger"
          detail={`Zellen mit n < ${g.k}`}
        />
        <KpiTile label="Sekundär unterdrückt" value={secondary} icon="lock" tone="warning" />
        <KpiTile
          label="Betroffene Fälle"
          value={fmtPct(affected / total)}
          icon="users"
          meter={affected / total}
          detail={`${fmtInt(affected)} von ${fmtInt(total)}`}
        />
      </div>

      <Guide id="gate.compare" />
      <div className="row gate-controls">
        <span className="field__label">k ausprobieren:</span>
        {ks.map((k) => (
          <button
            key={k}
            type="button"
            className={`btn btn--sm ${k === g.k ? 'btn--primary' : 'btn--secondary'}`}
            aria-pressed={k === g.k}
            onClick={() => setK(k)}
          >
            k = {k}
          </button>
        ))}
        <span className="gate-controls__switch">
          <Switch checked={showMeans} onChange={setShowMeans} label="Mittelwerte anzeigen" />
        </span>
      </div>

      <div className="grid grid--2 gate-compare">
        <Card
          title="Vor dem Gate"
          subtitle="nur Zone C"
          actions={<Badge tone="warning">intern</Badge>}
          accent="c"
        >
          <HeatTable
            rows={g.rows}
            cols={g.cols}
            rowLabel={rowLabel}
            showValues={showMeans}
            caption="Tabelle vor dem Privacy Gate"
            cells={g.before.map((c) => ({ ...c, status: 'published' as const }))}
          />
        </Card>
        <Card
          title="Nach dem Gate"
          subtitle="an Zone D"
          actions={
            <Badge tone="success" dot>
              freigegeben
            </Badge>
          }
          accent="d"
        >
          <HeatTable
            rows={g.rows}
            cols={g.cols}
            rowLabel={rowLabel}
            showValues={showMeans}
            caption="Tabelle nach dem Privacy Gate"
            cells={g.after}
          />
          <HeatLegend />
        </Card>
      </div>
    </div>
  );
}
