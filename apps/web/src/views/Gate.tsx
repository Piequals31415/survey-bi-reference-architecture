import { Badge, Callout, Card, KpiTile, Switch } from '../design/components';
import { useState } from 'react';
import { useAppState } from '../app/state';
import { fmtInt, fmtPct } from '../lib/format';
import { HeatLegend, HeatTable, PageHeader } from './shared';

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
        lead="Der einzige Ausgang aus der Treuhandzone. Jede Ausgabe wird gegen Mindestfallzahl und k-Anonymität geprüft; verbleibende Risiken werden unterdrückt – auch sekundär, damit sich nichts über Randsummen zurückrechnen lässt."
      />

      <Callout tone="warning" title="Erklärbeispiel mit synthetischen Daten">
        <p>
          Die Tabelle „vor dem Gate“ existiert nur in Zone C. Sie wird hier ausschließlich zur
          Erklärung gezeigt und besteht aus synthetischen Werten – keine Rolle außerhalb des
          Treuhänders sieht sie.
        </p>
      </Callout>

      <div className="grid grid--kpi">
        <KpiTile
          label="Schwellenwert"
          value={`k = ${g.k}`}
          icon="filter"
          tone="accent"
          detail={`Quasi-Identifikatoren: ${g.quasiIdentifiers.join(' × ')}`}
        />
        <KpiTile
          label="Primär unterdrückt"
          value={primary}
          icon="x"
          tone="danger"
          detail={`Zellen mit n < ${g.k}`}
        />
        <KpiTile
          label="Sekundär unterdrückt"
          value={secondary}
          icon="lock"
          tone="warning"
          detail="Schutz vor Differenzbildung"
        />
        <KpiTile
          label="Betroffene Fälle"
          value={fmtPct(affected / total)}
          icon="users"
          meter={affected / total}
          detail={`${fmtInt(affected)} von ${fmtInt(total)} in unterdrückten Zellen`}
        />
      </div>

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
          subtitle="Nur in Zone C · synthetisch"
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
          <p className="gate-hint text-2">
            Kritisch sind kleine Zellen: Wer weiß, dass eine Person teilgenommen hat und in einer
            Zelle mit n = 1 liegt, kennt deren Antwort.
          </p>
        </Card>
        <Card
          title="Nach dem Gate"
          subtitle="So erreicht die Tabelle Zone D"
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

      <div className="grid grid--3">
        <Card title="Mindestfallzahl (min-n)" accent="c">
          <p className="text-2">
            Aggregate mit weniger als {g.k} Fällen werden nicht veröffentlicht.
          </p>
        </Card>
        <Card title="k-Anonymität" accent="c">
          <p className="text-2">
            Jede Kombination der Quasi-Identifikatoren kommt mindestens {g.k}-mal vor (Sweeney
            2002).
          </p>
        </Card>
        <Card title="Sekundäre Unterdrückung" accent="c">
          <p className="text-2">
            Steht in einer Zeile oder Spalte nur eine unterdrückte Zelle, wird eine weitere
            unterdrückt – sonst ließe sie sich aus der Randsumme berechnen.
          </p>
        </Card>
      </div>
    </div>
  );
}
