import { useState } from 'react';
import {
  Button,
  Callout,
  Card,
  DataTable,
  Icon,
  KpiTile,
  SegmentedControl,
  Switch,
} from '../design/components';
import { useAppState } from '../app/state';
import type { DataSource, EvalMethod, Evaluation as EvalData, Mechanism } from '../data/types';
import { CiPlot } from '../charts/CiPlot';
import { GroupedBarChart } from '../charts/GroupedBarChart';
import { useLocation } from '../lib/router';
import { fmtInt, fmtNum, fmtPct, fmtSigned } from '../lib/format';
import { PageHeader } from './shared';
import { Term } from './glossary';

const METHODS: EvalMethod[] = ['CC', 'Hot-Deck', 'MICE ohne CRM', 'MICE mit CRM'];
const METHOD_COLOR: Record<EvalMethod, string> = {
  CC: 'var(--chart-1)',
  'Hot-Deck': 'var(--chart-2)',
  'MICE ohne CRM': 'var(--chart-3)',
  'MICE mit CRM': 'var(--chart-4)',
};

/** Fallback for packages before schema 1.2 (no dataSource): the simulator. */
const SIMULATOR_FALLBACK: DataSource = {
  id: 'simulator',
  label: 'Simulator (Stadtwerke Musterstadt)',
  kind: 'synthetic',
  description: 'Fiktiver Mandant aus dem eigenen Simulator.',
  population: 10_000,
  invited: 5_000,
  target: {
    variable: 'satisfaction_overall',
    label: 'Gesamtzufriedenheit',
    scaleMin: 1,
    scaleMax: 5,
    topBox: 'Top-2-Box: Bewertung 4 oder 5',
  },
  roles: [],
};

const shortLabel = (s: DataSource) => (s.kind === 'real' ? 'Echte Daten (GSS)' : 'Simulator');

export function Evaluation() {
  const { data } = useAppState();
  const { params, navigate } = useLocation();
  const all: EvalData[] = data.evaluations?.length ? data.evaluations : [data.evaluation];
  const sources = all.map((e) => e.dataSource ?? SIMULATOR_FALLBACK);
  const wanted = params.get('quelle');
  const index = Math.max(
    0,
    sources.findIndex((s) => s.id === wanted),
  );
  const ev = all[index];
  const source = sources[index];
  // Since schema 1.1 the evaluation block has its own origin (the experiment runs separately).
  const example = (data.meta.evaluationSource ?? data.meta.source) === 'example';
  const others = sources.filter((s) => s.id !== source.id);

  return (
    <div className="page eval">
      <PageHeader
        eyebrow="Experiment"
        eyebrowIcon="flask"
        title="Evaluation"
        lead="Ein Experiment mit bekannter Wahrheit prüft zwei Fragen."
      />
      {example && <Callout tone="violet" title="Beispielwerte" />}

      <ol className="eval-questions">
        <li>
          <span>Frage 1:</span> Kann jemand einzelne Antworten ablesen?
        </li>
        <li>
          <span>Frage 2:</span> Stimmt das Ergebnis trotzdem?
        </li>
      </ol>

      <p className="eval-source">
        <Icon name="database" size={18} />
        <span>
          <SourceSentence source={source} />
          {others.map((s) => (
            <Button
              key={s.id}
              variant="ghost"
              size="sm"
              className="eval-source__switch"
              onClick={() =>
                navigate('/evaluation', { quelle: s.id === sources[0].id ? null : s.id })
              }
            >
              {s.kind === 'real' ? 'Echte Daten zeigen' : 'Simulator zeigen'}
            </Button>
          ))}
        </span>
      </p>

      <Steps ev={ev} source={source} />

      <div className="grid grid--2">
        <PrivacyResult ev={ev} />
        <AccuracyResult ev={ev} />
      </div>

      <Details key={`details-${source.id}`} all={all} sources={sources} ev={ev} source={source} />
    </div>
  );
}

// --------------------------------------------------------------------------- helpers

function rowA(ev: EvalData, mech: Mechanism, method: EvalMethod, weighting: boolean, est = 'θ1') {
  return ev.blockA.find(
    (r) =>
      r.mechanism === mech &&
      r.method === method &&
      r.weighting === weighting &&
      r.estimand === est,
  );
}

/** Block B row of the imputation method (MICE) for mode and k; falls back to CC. */
function rowB(ev: EvalData, mode: 'M1' | 'M2', k: number) {
  return (
    ev.blockB.find((r) => r.mode === mode && r.k === k && r.method !== 'CC') ??
    ev.blockB.find((r) => r.mode === mode && r.k === k)
  );
}

const ksOf = (ev: EvalData) => [...new Set(ev.blockB.map((r) => r.k))].sort((a, b) => a - b);

/** "4,6–9,0 %" from the smallest and largest share. */
function pctRange(values: number[]) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? fmtPct(hi, 1) : `${fmtNum(lo * 100, 1)}–${fmtPct(hi, 1)}`;
}

// --------------------------------------------------------------------------- sections

function SourceSentence({ source }: { source: DataSource }) {
  const rounded = fmtInt(Math.round(source.population / 1000) * 1000);
  if (source.kind !== 'real')
    return (
      <>
        Ein Simulator erzeugt {fmtInt(source.population)} fiktive Kund:innen; Teilnahme,
        Einwilligung und Lücken werden darauf nachgespielt.{' '}
      </>
    );
  return (
    <>
      Echte Antworten aus dem{' '}
      {source.url ? (
        <a href={source.url} target="_blank" rel="noreferrer">
          General Social Survey
        </a>
      ) : (
        'General Social Survey'
      )}{' '}
      (rund {rounded} Befragte) gelten als Kundenstamm; Teilnahme, Einwilligung und Lücken werden
      darauf nachgespielt.{' '}
    </>
  );
}

function Steps({ ev, source }: { ev: EvalData; source: DataSource }) {
  const reps = ev.replications;
  return (
    <section aria-labelledby="eval-steps" className="stack">
      <h2 id="eval-steps" className="visually-hidden">
        Ablauf
      </h2>
      <ol className="eval-steps">
        <li>
          <strong>{source.kind === 'real' ? 'Echte Daten' : 'Simulierte Daten'}</strong>
          <span>Alle Antworten sind bekannt.</span>
        </li>
        <li>
          <strong>Befragung nachspielen</strong>
          <span>Wer macht mit, wer willigt ein?</span>
        </li>
        <li>
          <strong>Durch die Plattform</strong>
          <span>Lücken füllen, gewichten, schützen.</span>
        </li>
        <li>
          <strong>Mit der Wahrheit vergleichen</strong>
          <span>Wie weit daneben, wer ablesbar?</span>
        </li>
        <li>
          <strong>Wiederholen</strong>
          <span>
            {fmtInt(reps.blockA)}-mal (Frage 2), {fmtInt(reps.blockB)}-mal (Frage 1)
          </span>
        </li>
      </ol>
    </section>
  );
}

function PrivacyResult({ ev }: { ev: EvalData }) {
  const ks = ksOf(ev);
  const open = pctRange(ev.blockB.map((r) => r.disclosureWithoutGate));
  const gated = Math.max(...ev.blockB.map((r) => r.disclosureWithGate));
  return (
    <Card data-tour="eval.blockB" title="Frage 1: Antworten ablesbar?">
      <div className="stack">
        <div className="grid grid--2 eval-kpis">
          <KpiTile label="ablesbar ohne Privacy Gate" value={open} tone="danger" />
          <KpiTile
            label="ablesbar mit Privacy Gate"
            value={gated === 0 ? '0 %' : fmtPct(gated, 2)}
            tone={gated === 0 ? 'success' : 'warning'}
          />
        </div>
        <p className="text-2">
          Gesperrte Tabellenzellen je <Term id="k" />
        </p>
        <GroupedBarChart
          title="Anteil gesperrter Tabellenzellen je k-Schwelle"
          categories={ks.map((k) => `k = ${k}`)}
          series={[
            { key: 'M1', label: 'ohne Unternehmensdaten', color: 'var(--chart-1)' },
            { key: 'M2', label: 'mit Unternehmensdaten', color: 'var(--chart-2)' },
          ]}
          value={(c, s) =>
            rowB(ev, s as 'M1' | 'M2', Number(c.replace('k = ', '')))?.suppressedShare ?? 0
          }
          valueFormat={(v) => fmtPct(v, 0)}
          height={200}
          yMax={1}
        />
        <p className="eval-plain">
          {gated === 0 ? 'Mit Gate ist niemand ablesbar' : 'Das Gate senkt das Risiko stark'}; je
          größer k, desto mehr Zellen bleiben gesperrt.
        </p>
      </div>
    </Card>
  );
}

function AccuracyResult({ ev }: { ev: EvalData }) {
  const r = (m: EvalMethod, w: boolean) => rowA(ev, 'MAR', m, w);
  const worst = [...METHODS].sort(
    (a, b) => Math.abs(r(b, false)?.bias ?? 0) - Math.abs(r(a, false)?.bias ?? 0),
  )[0];
  return (
    <Card
      data-tour="eval.blockA"
      title="Frage 2: Wie weit daneben?"
      subtitle={
        <>
          <Term id="bias" /> unter <Term id="mar">MAR</Term>, kürzer ist besser
        </>
      }
    >
      <div className="stack">
        <GroupedBarChart
          title="Verzerrung je Verfahren, ohne und mit Gewichtung"
          categories={METHODS}
          series={[
            { key: 'plain', label: 'ohne Gewichtung', color: 'var(--chart-1)' },
            { key: 'raked', label: 'mit Gewichtung', color: 'var(--chart-3)' },
          ]}
          value={(c, s) => Math.abs(r(c as EvalMethod, s === 'raked')?.bias ?? 0)}
          valueFormat={(v) => fmtNum(v, 2)}
          labelLines={(c) => (c.startsWith('MICE ') ? ['MICE', c.slice(5)] : [c])}
          height={200}
        />
        <p className="eval-plain">
          <Term id="raking">Gewichtung</Term> hilft am meisten.{' '}
          {worst === 'MICE mit CRM' ? (
            <>
              <Term id="imputation">Imputation</Term> mit Unternehmensdaten (MICE mit CRM) liegt am
              weitesten daneben, weil Einwilligende zufriedener sind.
            </>
          ) : (
            <>Am weitesten daneben liegt {worst}.</>
          )}
        </p>
      </div>
    </Card>
  );
}

/** The full technical view (all mechanisms, coverage, both data sources) for experts. */
function Details({
  all,
  sources,
  ev,
  source,
}: {
  all: EvalData[];
  sources: DataSource[];
  ev: EvalData;
  source: DataSource;
}) {
  const [mech, setMech] = useState<Mechanism>('MAR');
  const [weighting, setWeighting] = useState(true);
  const [estimand, setEstimand] = useState<'θ1' | 'θ2'>('θ1');
  const rowsA = METHODS.map((m) => rowA(ev, mech, m, weighting, estimand)).filter((r) => r != null);
  const digits = estimand === 'θ1' ? 3 : 4;
  const top = source.target.topBox.split(':')[0];

  return (
    <details className="eval-details">
      <summary>
        <Icon name="chevronRight" size={18} className="eval-details__chevron" />
        Details
      </summary>
      <div className="stack eval-details__body">
        <p className="text-2">
          {source.label}, {fmtInt(source.population)} Personen. Zielgröße: {source.target.label} (
          {source.target.scaleMin}–{source.target.scaleMax}). θ₁ = Mittelwert, θ₂ = Anteil {top}.
          Intervalle: ± 1,96 MCSE.
          {source.citation && <> Quelle: {source.citation}</>}
        </p>
        <div className="row eval-filters">
          <SegmentedControl
            label="Missing-Mechanismus"
            value={mech}
            options={(['MCAR', 'MAR', 'MNAR'] as const).map((m) => ({ value: m, label: m }))}
            onChange={setMech}
          />
          <SegmentedControl
            label="Schätzziel"
            value={estimand}
            options={[
              { value: 'θ1', label: 'θ₁ Mittelwert' },
              { value: 'θ2', label: `θ₂ ${top}` },
            ]}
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
              domain={[0, 1]}
              reference={{ value: 0.95, label: 'nominal 95 %' }}
              labelWidth={130}
              rows={rowsA.map((r) => ({
                key: r.method,
                label: r.method,
                value: r.coverage,
                lo: Math.max(0, r.coverage - 1.96 * r.mcseCoverage),
                hi: Math.min(1, r.coverage + 1.96 * r.mcseCoverage),
                color: METHOD_COLOR[r.method],
              }))}
            />
          </Card>
        </div>
        <Card title="Kennzahlen" flush>
          <DataTable
            caption={`Schätzgüte unter ${mech}, Gewichtung ${weighting ? 'ja' : 'nein'}, ${estimand}`}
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
              {
                key: 'mc',
                header: 'MCSE Bias',
                align: 'end',
                render: (r) => fmtNum(r.mcseBias, 4),
              },
            ]}
          />
        </Card>
        {all.length > 1 && <Comparison all={all} sources={sources} />}
      </div>
    </details>
  );
}

function Comparison({ all, sources }: { all: EvalData[]; sources: DataSource[] }) {
  const rows = all.map((ev, i) => {
    const cc = rowA(ev, 'MAR', 'CC', false);
    const ccRaked = rowA(ev, 'MAR', 'CC', true);
    const crm = rowA(ev, 'MAR', 'MICE mit CRM', false);
    const open = Math.max(...ev.blockB.map((r) => r.disclosureWithoutGate));
    const gated = Math.max(...ev.blockB.map((r) => r.disclosureWithGate));
    return { source: sources[i], cc, ccRaked, crm, open, gated };
  });
  return (
    <Card title="Echte Daten und Simulator im Vergleich" flush>
      <DataTable
        caption="Kernzahlen beider Datenquellen (MAR, θ₁)"
        rows={rows}
        rowKey={(r) => r.source.id}
        columns={[
          { key: 's', header: 'Datenquelle', render: (r) => shortLabel(r.source) },
          {
            key: 'sc',
            header: 'Skala',
            render: (r) => `${r.source.target.scaleMin}–${r.source.target.scaleMax}`,
          },
          {
            key: 'cc',
            header: 'Bias CC',
            align: 'end',
            render: (r) => (r.cc ? fmtSigned(r.cc.bias, 3) : '–'),
          },
          {
            key: 'ccr',
            header: 'CC mit Raking',
            align: 'end',
            render: (r) => (r.ccRaked ? fmtSigned(r.ccRaked.bias, 3) : '–'),
          },
          {
            key: 'crm',
            header: 'MICE mit CRM',
            align: 'end',
            render: (r) => (r.crm ? fmtSigned(r.crm.bias, 3) : '–'),
          },
          {
            key: 'o',
            header: 'Offenlegung ohne Gate (max.)',
            align: 'end',
            render: (r) => fmtPct(r.open, 1),
          },
          {
            key: 'g',
            header: 'mit Gate (max.)',
            align: 'end',
            render: (r) => fmtPct(r.gated, 1),
          },
        ]}
      />
    </Card>
  );
}
