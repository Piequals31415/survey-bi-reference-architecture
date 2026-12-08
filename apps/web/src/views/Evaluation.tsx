import { useState } from 'react';
import { Callout, Card, DataTable, SegmentedControl, Switch } from '../design/components';
import { useAppState } from '../app/state';
import type { EvalMethod, Mechanism } from '../data/types';
import { CiPlot } from '../charts/CiPlot';
import { GroupedBarChart } from '../charts/GroupedBarChart';
import { fmtInt, fmtNum, fmtPct, fmtSigned } from '../lib/format';
import { PageHeader } from './shared';

const METHODS: EvalMethod[] = ['CC', 'Hot-Deck', 'MICE ohne CRM', 'MICE mit CRM'];
const METHOD_COLOR: Record<EvalMethod, string> = {
  CC: 'var(--chart-1)',
  'Hot-Deck': 'var(--chart-2)',
  'MICE ohne CRM': 'var(--chart-3)',
  'MICE mit CRM': 'var(--chart-4)',
};
const ESTIMANDS = [
  { value: 'θ1', label: 'θ₁ Mittelwert' },
  { value: 'θ2', label: 'θ₂ Top-2-Box' },
] as const;

// The single-file build ships without public/, so it has to point to the hosted copy.
const NOTEBOOK_HTML = `${
  import.meta.env.MODE === 'singlefile'
    ? 'https://piequals31415.github.io/survey-bi-reference-architecture/'
    : './'
}notebooks/warum-naiver-join-scheitert.html`;
const NOTEBOOK_SOURCE =
  'https://github.com/Piequals31415/survey-bi-reference-architecture/blob/main/notebooks/warum-naiver-join-scheitert.ipynb';

export function Evaluation() {
  const { data } = useAppState();
  const ev = data.evaluation;
  // Since schema 1.1 the evaluation block has its own origin (the experiment runs separately).
  const example = (data.meta.evaluationSource ?? data.meta.source) === 'example';
  const [mech, setMech] = useState<Mechanism>('MAR');
  const [weighting, setWeighting] = useState(true);
  const [estimand, setEstimand] = useState<'θ1' | 'θ2'>('θ1');
  const [mode, setMode] = useState<'M1' | 'M2'>('M2');

  const rowsA = METHODS.map((m) =>
    ev.blockA.find(
      (r) =>
        r.mechanism === mech &&
        r.method === m &&
        r.weighting === weighting &&
        r.estimand === estimand,
    ),
  ).filter((r) => r != null);
  const ks = [...new Set(ev.blockB.map((r) => r.k))].sort((a, b) => a - b);
  const bFor = (m: 'M1' | 'M2', k: number) =>
    ev.blockB.find((r) => r.mode === m && r.k === k && r.method !== 'CC') ??
    ev.blockB.find((r) => r.mode === m && r.k === k);
  const digits = estimand === 'θ1' ? 3 : 4;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Simulation"
        eyebrowIcon="flask"
        title="Evaluation"
        lead={`${fmtInt(ev.replications.blockA)} bzw. ${fmtInt(ev.replications.blockB)} Replikationen je Bedingung.`}
      />
      {example && <Callout tone="violet" title="Beispielwerte" />}

      <div className="section-title">
        <h2>Block A · Schätzgüte</h2>
      </div>
      <div data-tour="eval.blockA" className="row eval-filters">
        <SegmentedControl
          label="Missing-Mechanismus"
          value={mech}
          options={(['MCAR', 'MAR', 'MNAR'] as const).map((m) => ({ value: m, label: m }))}
          onChange={setMech}
        />
        <SegmentedControl
          label="Schätzziel"
          value={estimand}
          options={ESTIMANDS.map((e) => ({ ...e }))}
          onChange={setEstimand}
        />
        <Switch checked={weighting} onChange={setWeighting} label="Raking-Gewichtung" />
      </div>
      <div className="grid grid--2">
        <Card title="Bias" subtitle="θ̂ − θ ± 1,96 MCSE">
          <CiPlot
            title={`Bias je Verfahren unter ${mech}`}
            format={(v) => fmtSigned(v, digits)}
            reference={{ value: 0, label: 'kein Bias' }}
            labelWidth={130}
            rows={rowsA.map((r) => ({
              key: r.method,
              label: r.method,
              value: r.bias,
              lo: r.bias - 1.96 * r.mcseBias,
              hi: r.bias + 1.96 * r.mcseBias,
              color: METHOD_COLOR[r.method],
              detail: <span className="text-2">RMSE {fmtNum(r.rmse, digits)}</span>,
            }))}
          />
        </Card>
        <Card title="Abdeckung der 95-%-Intervalle">
          <CiPlot
            title={`Abdeckung je Verfahren unter ${mech}`}
            format={(v) => fmtPct(v, 0)}
            domain={[0.5, 1]}
            reference={{ value: 0.95, label: 'nominal 95 %' }}
            labelWidth={130}
            rows={rowsA.map((r) => ({
              key: r.method,
              label: r.method,
              value: r.coverage,
              lo: r.coverage - 1.96 * r.mcseCoverage,
              hi: r.coverage + 1.96 * r.mcseCoverage,
              color: METHOD_COLOR[r.method],
            }))}
          />
        </Card>
      </div>
      <Card title="Kennzahlen" flush>
        <DataTable
          caption={`Block A unter ${mech}, Gewichtung ${weighting ? 'ja' : 'nein'}, ${estimand}`}
          rows={rowsA}
          rowKey={(r) => r.method}
          columns={[
            {
              key: 'm',
              header: 'Verfahren',
              render: (r) => (
                <span className="row">
                  <i className="swatch" style={{ background: METHOD_COLOR[r.method] }} />
                  {r.method}
                </span>
              ),
            },
            { key: 'b', header: 'Bias', align: 'end', render: (r) => fmtSigned(r.bias, digits) },
            { key: 'r', header: 'RMSE', align: 'end', render: (r) => fmtNum(r.rmse, digits) },
            { key: 'c', header: 'Abdeckung', align: 'end', render: (r) => fmtPct(r.coverage) },
            { key: 'mc', header: 'MCSE Bias', align: 'end', render: (r) => fmtNum(r.mcseBias, 4) },
          ]}
        />
      </Card>

      <div className="section-title">
        <h2>Block B · Geheimhaltung</h2>
      </div>

      <div data-tour="eval.blockB" className="row eval-filters">
        <SegmentedControl
          label="Modus für Offenlegung"
          value={mode}
          options={[
            { value: 'M1', label: 'M1' },
            { value: 'M2', label: 'M2' },
          ]}
          onChange={setMode}
        />
      </div>
      <div className="grid grid--2">
        <Card title="Anteil unterdrückter Zellen">
          <GroupedBarChart
            title="Anteil unterdrückter Zellen je k und Modus"
            categories={ks.map((k) => `k = ${k}`)}
            series={[
              { key: 'M1', label: 'M1 · Aggregat', color: 'var(--chart-1)' },
              { key: 'M2', label: 'M2 · Pseudonymisiert', color: 'var(--chart-2)' },
            ]}
            value={(c, s) =>
              bFor(s as 'M1' | 'M2', Number(c.replace('k = ', '')))?.suppressedShare ?? 0
            }
            valueFormat={(v) => fmtPct(v, 0)}
          />
        </Card>
        <Card title={`Offenlegungsrate · ${mode}`} subtitle="Angriff aus Zone D">
          <GroupedBarChart
            title={`Offenlegungsrate mit und ohne Privacy Gate im Modus ${mode}`}
            categories={ks.map((k) => `k = ${k}`)}
            series={[
              { key: 'without', label: 'ohne Gate', color: 'var(--chart-2)' },
              { key: 'with', label: 'mit Gate', color: 'var(--chart-3)' },
            ]}
            value={(c, s) => {
              const r = bFor(mode, Number(c.replace('k = ', '')));
              return (s === 'with' ? r?.disclosureWithGate : r?.disclosureWithoutGate) ?? 0;
            }}
            valueFormat={(v) => fmtPct(v, 1)}
          />
        </Card>
      </div>

      <Callout title="Woran naives Verknüpfen scheitert">
        <p>
          Vier durchgerechnete Szenarien: Direkt-Join, Selektionsbias, Re-Identifikation und
          Massenimputation. Ohne Python-Installation lesbar.
        </p>
        <p className="row">
          <a href={NOTEBOOK_HTML} target="_blank" rel="noopener">
            Notebook öffnen
          </a>
          <a href={NOTEBOOK_SOURCE} target="_blank" rel="noopener">
            Quelle auf GitHub
          </a>
        </p>
      </Callout>
    </div>
  );
}
