import { useState } from 'react';
import {
  Badge,
  Callout,
  Card,
  DataTable,
  Icon,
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
import { GlossaryList, Term } from './glossary';

const METHODS: EvalMethod[] = ['CC', 'Hot-Deck', 'MICE ohne CRM', 'MICE mit CRM'];
const METHOD_COLOR: Record<EvalMethod, string> = {
  CC: 'var(--chart-1)',
  'Hot-Deck': 'var(--chart-2)',
  'MICE ohne CRM': 'var(--chart-3)',
  'MICE mit CRM': 'var(--chart-4)',
};
const METHOD_PLAIN: Record<EvalMethod, string> = {
  CC: 'Lücken weglassen',
  'Hot-Deck': 'Lücke mit Antwort einer ähnlichen Person füllen',
  'MICE ohne CRM': 'Lücke aus den übrigen Antworten schätzen',
  'MICE mit CRM': 'Lücke zusätzlich mit Unternehmensdaten schätzen (nur mit Einwilligung)',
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

  return (
    <div className="page eval">
      <PageHeader
        eyebrow="Experiment"
        eyebrowIcon="flask"
        title="Evaluation"
        lead="Ein Experiment mit bekannter Wahrheit prüft zwei einfache Fragen. Es wird viele Male wiederholt, damit Zufall keine Rolle spielt."
        aside={
          all.length > 1 ? (
            <SegmentedControl
              label="Datenquelle"
              value={source.id}
              options={sources.map((s) => ({ value: s.id, label: shortLabel(s) }))}
              onChange={(id) =>
                navigate('/evaluation', { quelle: id === sources[0].id ? null : id })
              }
            />
          ) : undefined
        }
      />
      {example && <Callout tone="violet" title="Beispielwerte" />}

      <Questions ev={ev} source={source} />
      <SourceCard source={source} />
      <Walkthrough key={source.id} ev={ev} source={source} />
      <Results ev={ev} source={source} />
      {all.length > 1 && <Comparison all={all} sources={sources} />}
      <Details key={`details-${source.id}`} ev={ev} source={source} />

      <Card title="Begriffe kurz erklärt" className="eval-glossary">
        <GlossaryList />
      </Card>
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
const points = (v: number) => `${fmtNum(Math.abs(v), 2)} Punkte`;
const scaleText = (s: DataSource) => `Skala ${s.target.scaleMin}–${s.target.scaleMax}`;

function headline(ev: EvalData) {
  const withoutGate = Math.max(...ev.blockB.map((r) => r.disclosureWithoutGate));
  const withGate = Math.max(...ev.blockB.map((r) => r.disclosureWithGate));
  const naive = rowA(ev, 'MAR', 'CC', false);
  const candidates = METHODS.map((m) => rowA(ev, 'MAR', m, true)).filter((r) => r != null);
  const best = [...candidates].sort((a, b) => Math.abs(a.bias) - Math.abs(b.bias))[0];
  return { withoutGate, withGate, naive, best };
}

// --------------------------------------------------------------------------- sections

function Questions({ ev, source }: { ev: EvalData; source: DataSource }) {
  const { withoutGate, withGate, naive, best } = headline(ev);
  return (
    <section aria-labelledby="eval-questions" className="stack">
      <h2 id="eval-questions" className="visually-hidden">
        Zwei Leitfragen
      </h2>
      <div className="grid grid--2">
        <Card className="eval-question" accent="d">
          <p className="eval-question__number">Frage 1</p>
          <h3 className="eval-question__title">Schützt die Plattform die Befragten?</h3>
          <p>
            Kann jemand aus den veröffentlichten Tabellen herauslesen, was eine einzelne Person
            geantwortet hat?
          </p>
          <p className="eval-question__answer">
            <Icon name={withGate === 0 ? 'check' : 'warning'} size={18} />
            {withGate === 0 ? (
              <span>
                Mit Privacy Gate wurde <strong>niemand enttarnt (0 %)</strong>. Ohne Gate wären es
                bis zu <strong>{fmtPct(withoutGate, 1)}</strong> der Teilnehmenden gewesen.
              </span>
            ) : (
              <span>
                Mit Privacy Gate höchstens <strong>{fmtPct(withGate, 2)}</strong> enttarnt, ohne
                Gate bis zu <strong>{fmtPct(withoutGate, 1)}</strong>.
              </span>
            )}
          </p>
        </Card>
        <Card className="eval-question" accent="c">
          <p className="eval-question__number">Frage 2</p>
          <h3 className="eval-question__title">Stimmen die Ergebnisse trotzdem?</h3>
          <p>
            Wie weit liegt das Ergebnis von der wahren {source.target.label} aller{' '}
            {fmtInt(source.population)} Personen in der Grundgesamtheit entfernt?
          </p>
          {naive && best && (
            <p className="eval-question__answer">
              <Icon name="chart" size={18} />
              <span>
                Ohne Korrektur liegt der Mittelwert <strong>{points(naive.bias)}</strong>{' '}
                {naive.bias > 0 ? 'zu hoch' : 'zu niedrig'} ({scaleText(source)}). Mit{' '}
                <Term id="raking">Gewichtung</Term> sind es beim besten Verfahren ({best.method})
                nur noch <strong>{points(best.bias)}</strong>.
              </span>
            </p>
          )}
        </Card>
      </div>
    </section>
  );
}

function SourceCard({ source }: { source: DataSource }) {
  return (
    <Card
      title={
        <span className="row">
          <Icon name="database" size={18} /> Datenquelle: {source.label}
        </span>
      }
      actions={
        <Badge tone={source.kind === 'real' ? 'success' : 'neutral'}>
          {source.kind === 'real' ? 'echte Personendaten' : 'synthetisch'}
        </Badge>
      }
    >
      <div className="stack">
        <p>{source.description}</p>
        <dl className="eval-facts">
          <div>
            <dt>Grundgesamtheit</dt>
            <dd className="num">{fmtInt(source.population)} Personen</dd>
          </div>
          <div>
            <dt>Eingeladen je Wiederholung</dt>
            <dd className="num">≈ {fmtInt(source.invited)}</dd>
          </div>
          <div>
            <dt>Gemessene Zufriedenheit</dt>
            <dd>
              {source.target.label} <code>{source.target.variable}</code>, {scaleText(source)}
            </dd>
          </div>
        </dl>
        {source.roles.length > 0 && (
          <DataTable
            caption="Welche Variable welche Rolle in der Plattform übernimmt"
            rows={source.roles}
            rowKey={(r) => r.role}
            columns={[
              { key: 'r', header: 'Rolle in der Plattform', render: (r) => r.role },
              { key: 'v', header: 'Variable im Datensatz', render: (r) => r.value },
            ]}
          />
        )}
        {source.citation && (
          <p className="eval-citation">
            <strong>Quelle:</strong> {source.citation}{' '}
            {source.url && (
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.url}
              </a>
            )}
          </p>
        )}
        {source.license && <p className="text-2">{source.license}</p>}
      </div>
    </Card>
  );
}

function Walkthrough({ ev, source }: { ev: EvalData; source: DataSource }) {
  const steps = ev.walkthrough ?? [];
  const [i, setI] = useState(0);
  const [raking, setRaking] = useState(false);
  const w = steps[Math.min(i, steps.length - 1)];
  const real = source.kind === 'real';
  const reps = ev.replications;
  const estimates = w
    ? METHODS.map((m) => w.estimates.find((e) => e.method === m && e.weighting === raking)).filter(
        (e) => e != null,
      )
    : [];
  const digits = 2;

  return (
    <section aria-labelledby="eval-steps" className="stack">
      <div className="section-title">
        <h2 id="eval-steps">So läuft das Experiment ab</h2>
      </div>
      {w && (
        <div className="row eval-filters">
          <SegmentedControl
            label="Eine Wiederholung zum Durchklicken"
            value={String(i)}
            options={steps.map((s, j) => ({
              value: String(j),
              label: `Nr. ${s.rep}`,
              title: `Zufallsstartwert ${s.seed}`,
            }))}
            onChange={(v) => setI(Number(v))}
          />
          <span className="text-2">
            Fehlende Antworten nach <Term id="mar">MAR</Term>, Zufallsstartwert {w.seed}
          </span>
        </div>
      )}
      <ol className="eval-steps">
        <li>
          <h3>{real ? 'Echte Daten laden' : 'Daten erzeugen'}</h3>
          <p>
            {real ? (
              <>
                {fmtInt(source.population)} echte Befragte aus dem{' '}
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer">
                    General Social Survey
                  </a>
                ) : (
                  'General Social Survey'
                )}{' '}
                spielen den Kundenstamm. Ihre echten Antworten sind die <strong>Wahrheit</strong>,
                gegen die später gemessen wird.
              </>
            ) : (
              <>
                Der Simulator erzeugt {fmtInt(source.population)} fiktive Kund:innen. Weil er jede
                Antwort kennt, ist die <strong>Wahrheit</strong> bekannt.
              </>
            )}
            {w && (
              <>
                {' '}
                Wahre mittlere {source.target.label}:{' '}
                <strong className="num">{fmtNum(w.truth, 3)}</strong> ({scaleText(source)}).
              </>
            )}
          </p>
        </li>
        <li>
          <h3>Einladung, Teilnahme und Einwilligung ziehen</h3>
          <p>
            Per Zufall wird eingeladen; wer mitmacht und wer der Verknüpfung mit den
            Unternehmensdaten zustimmt, wird ausgelost
            {real ? ' – nur das ist simuliert' : ''}.
          </p>
          {w && (
            <ul className="eval-funnel">
              <li>
                <span className="num">{fmtInt(w.invited)}</span> eingeladen
              </li>
              <li>
                <span className="num">{fmtInt(w.responded)}</span> machen mit
              </li>
              <li>
                <span className="num">{fmtInt(w.linked)}</span> stimmen der Verknüpfung zu
              </li>
            </ul>
          )}
        </li>
        <li>
          <h3>Lücken entstehen lassen</h3>
          <p>
            Wer mitmacht, hängt je nach Szenario vom Zufall (<Term id="mcar">MCAR</Term>), von
            bekannten Merkmalen wie Alter und Einkommen (<Term id="mar">MAR</Term>) oder von der
            Antwort selbst ab (<Term id="mnar">MNAR</Term>). Dazu kommen übersprungene Fragen und
            unaufmerksame Teilnehmende, die aussortiert werden.
            {w && (
              <>
                {' '}
                Übrig bleiben <strong className="num">{fmtInt(w.analysed)}</strong> Antworten;{' '}
                <span className="num">{fmtInt(w.targetMissing)}</span> davon haben die
                Zufriedenheitsfrage nicht beantwortet.
              </>
            )}
          </p>
        </li>
        <li>
          <h3>Vier Verfahren anwenden</h3>
          <ul className="eval-methods">
            {METHODS.map((m) => (
              <li key={m}>
                <i className="swatch" style={{ background: METHOD_COLOR[m] }} />
                <strong>{m === 'CC' ? <Term id="cc">CC</Term> : m}</strong>: {METHOD_PLAIN[m]}
              </li>
            ))}
          </ul>
          <p className="text-2">
            Jedes Verfahren läuft einmal ohne und einmal mit <Term id="raking" />. Mehr dazu:{' '}
            <Term id="imputation" />, <Term id="crm" />.
          </p>
        </li>
        <li>
          <h3>Mit der Wahrheit vergleichen</h3>
          {w ? (
            <>
              <div className="row eval-filters">
                <Switch checked={raking} onChange={setRaking} label="mit Gewichtung (Raking)" />
              </div>
              <CiPlot
                title={`Ergebnisse der Wiederholung Nr. ${w.rep} im Vergleich zur Wahrheit`}
                format={(v) => fmtNum(v, digits)}
                reference={{ value: w.truth, label: `Wahrheit ${fmtNum(w.truth, 3)}` }}
                labelWidth={130}
                rows={estimates.map((e) => ({
                  key: e.method,
                  label: e.method,
                  value: e.estimate,
                  lo: null,
                  hi: null,
                  color: METHOD_COLOR[e.method],
                  detail: (
                    <span className="text-2">Abweichung {fmtSigned(e.estimate - w.truth, 3)}</span>
                  ),
                }))}
              />
              <p className="text-2">
                Je näher ein Punkt an der senkrechten Linie liegt, desto besser hat das Verfahren in
                dieser einen Wiederholung getroffen.
              </p>
            </>
          ) : (
            <p>Jedes Ergebnis wird mit dem wahren Wert der Grundgesamtheit verglichen.</p>
          )}
        </li>
        <li>
          <h3>Wiederholen</h3>
          <p>
            Schritt 2 bis 5 laufen <strong>{fmtInt(reps.blockA)}-mal</strong> für die Frage nach der
            Genauigkeit und <strong>{fmtInt(reps.blockB)}-mal</strong> für die Frage nach dem
            Schutz, jedes Mal mit neuem Zufall (Startwert 20260 + Nummer). Erst der Durchschnitt
            über alle Wiederholungen zeigt, ob ein Verfahren systematisch daneben liegt.
          </p>
        </li>
      </ol>
    </section>
  );
}

function Results({ ev, source }: { ev: EvalData; source: DataSource }) {
  const [mode, setMode] = useState<'M1' | 'M2'>('M2');
  const ks = ksOf(ev);
  const r = (m: EvalMethod, w: boolean) => rowA(ev, 'MAR', m, w);
  const { naive, best } = headline(ev);
  const open = Math.max(...ks.map((k) => rowB(ev, mode, k)?.disclosureWithoutGate ?? 0));
  const gated = Math.max(...ks.map((k) => rowB(ev, mode, k)?.disclosureWithGate ?? 0));

  return (
    <section aria-labelledby="eval-results" className="stack">
      <div className="section-title">
        <h2 id="eval-results">Ergebnisse</h2>
        <p>
          Durchschnitt über alle Wiederholungen ·{' '}
          {source.kind === 'real' ? 'echte Daten' : 'Simulator'}
        </p>
      </div>
      <div className="grid grid--2">
        <Card
          data-tour="eval.blockB"
          title="Frage 1: Wird jemand enttarnt?"
          subtitle={
            <>
              Anteil der Teilnehmenden, deren Antwort ein Angreifer ablesen kann (
              <Term id="disclosure" />)
            </>
          }
        >
          <div className="stack">
            <SegmentedControl
              label="Modus"
              value={mode}
              options={[
                { value: 'M1', label: 'M1 · ohne Verknüpfung' },
                { value: 'M2', label: 'M2 · mit Verknüpfung' },
              ]}
              onChange={setMode}
            />
            <GroupedBarChart
              title={`Enttarnte Teilnehmende mit und ohne Privacy Gate im Modus ${mode}`}
              categories={ks.map((k) => `k = ${k}`)}
              series={[
                { key: 'without', label: 'ohne Gate', color: 'var(--chart-2)' },
                { key: 'with', label: 'mit Gate', color: 'var(--chart-3)' },
              ]}
              value={(c, s) => {
                const row = rowB(ev, mode, Number(c.replace('k = ', '')));
                return (s === 'with' ? row?.disclosureWithGate : row?.disclosureWithoutGate) ?? 0;
              }}
              valueFormat={(v) => fmtPct(v, 1)}
            />
            <p className="eval-plain">
              <strong>So lesen:</strong> 0 % heißt: niemand wurde enttarnt.{' '}
              {gated === 0
                ? `Mit Gate ist das bei jeder k-Schwelle so; ohne Gate könnte der Angreifer ${fmtPct(open, 1)} der Teilnehmenden enttarnen.`
                : `Mit Gate höchstens ${fmtPct(gated, 2)}, ohne Gate ${fmtPct(open, 1)}.`}{' '}
              Die <Term id="k" /> gilt nur mit Gate.
            </p>
          </div>
        </Card>
        <Card
          data-tour="eval.blockA"
          title="Frage 2: Wie weit daneben?"
          subtitle={
            <>
              Durchschnittliche <Term id="bias" /> der mittleren {source.target.label} unter{' '}
              <Term id="mar">MAR</Term>
            </>
          }
        >
          <div className="stack">
            <GroupedBarChart
              title="Durchschnittlicher Abstand zur Wahrheit je Verfahren, ohne und mit Raking"
              categories={METHODS}
              series={[
                { key: 'plain', label: 'ohne Raking', color: 'var(--chart-1)' },
                { key: 'raked', label: 'mit Raking', color: 'var(--chart-3)' },
              ]}
              value={(c, s) => Math.abs(r(c as EvalMethod, s === 'raked')?.bias ?? 0)}
              valueFormat={(v) => fmtNum(v, 3)}
            />
            <p className="eval-plain">
              <strong>So lesen:</strong> Kürzere Balken sind besser; 0 hieße, das Verfahren trifft
              im Durchschnitt genau ({scaleText(source)}).{' '}
              {naive && best && (
                <>
                  Ohne Korrektur liegt das Ergebnis {points(naive.bias)} daneben, am besten ist{' '}
                  {best.method} mit Raking ({points(best.bias)}).
                </>
              )}
            </p>
          </div>
        </Card>
      </div>
    </section>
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
        caption="Kernzahlen beider Datenquellen (MAR, mittlere Zufriedenheit)"
        rows={rows}
        rowKey={(r) => r.source.id}
        columns={[
          { key: 's', header: 'Datenquelle', render: (r) => shortLabel(r.source) },
          { key: 'sc', header: 'Skala', render: (r) => scaleText(r.source) },
          {
            key: 'cc',
            header: 'Verzerrung CC',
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
            header: 'Enttarnt ohne Gate (max.)',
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

/** The full technical view (all mechanisms, coverage, suppressed cells) for experts. */
function Details({ ev, source }: { ev: EvalData; source: DataSource }) {
  const [mech, setMech] = useState<Mechanism>('MAR');
  const [weighting, setWeighting] = useState(true);
  const [estimand, setEstimand] = useState<'θ1' | 'θ2'>('θ1');
  const rowsA = METHODS.map((m) => rowA(ev, mech, m, weighting, estimand)).filter((r) => r != null);
  const ks = ksOf(ev);
  const digits = estimand === 'θ1' ? 3 : 4;
  const top = source.target.topBox.split(':')[0];

  return (
    <details className="eval-details">
      <summary>
        <Icon name="chevronRight" size={18} className="eval-details__chevron" />
        Alle Kennzahlen für Fachleute
      </summary>
      <div className="stack eval-details__body">
        <p className="text-2">
          {fmtInt(ev.replications.blockA)} bzw. {fmtInt(ev.replications.blockB)} Replikationen je
          Bedingung. θ₁ = mittlere {source.target.label}, θ₂ = Anteil {top} (
          {source.target.topBox.split(': ')[1] ?? ''}). Intervalle: ± 1,96 Monte-Carlo-Fehler.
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
        <Card title="Anteil unterdrückter Zellen" subtitle="Preis des Privacy Gates">
          <GroupedBarChart
            title="Anteil unterdrückter Zellen je k und Modus"
            categories={ks.map((k) => `k = ${k}`)}
            series={[
              { key: 'M1', label: 'M1 · Aggregat', color: 'var(--chart-1)' },
              { key: 'M2', label: 'M2 · Pseudonymisiert', color: 'var(--chart-2)' },
            ]}
            value={(c, s) =>
              rowB(ev, s as 'M1' | 'M2', Number(c.replace('k = ', '')))?.suppressedShare ?? 0
            }
            valueFormat={(v) => fmtPct(v, 0)}
          />
        </Card>
      </div>
    </details>
  );
}
