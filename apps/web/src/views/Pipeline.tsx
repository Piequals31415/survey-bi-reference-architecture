import { Badge, Callout, Card, Icon } from '../design/components';
import { useAppState } from '../app/state';
import type { Stage } from '../data/types';
import { fmtInt, fmtMs } from '../lib/format';
import { PageHeader } from './shared';

function zoneClass(zone: string) {
  if (zone.includes('→')) return 'zone-ac';
  if (zone === 'C') return 'zone-c';
  if (zone === 'D') return 'zone-d';
  return 'zone-ab';
}

const GROUPS: { label: string; ids: string[] }[] = [
  { label: 'ETL', ids: ['1', '2', '3'] },
  { label: 'Datenschutz', ids: ['4', '5'] },
  { label: 'Survey-Methodik', ids: ['6a', '6b', '6c', '6d'] },
  { label: 'Geheimhaltung', ids: ['7'] },
  { label: 'Bereitstellung', ids: ['8'] },
];

export function Pipeline() {
  const { run, params, navigate, path } = useAppState();
  const selectedId = params.get('s') ?? run.pipeline[0].id;
  const stage: Stage = run.pipeline.find((s) => s.id === selectedId) ?? run.pipeline[0];
  const total = run.pipeline.reduce((s, x) => s + x.durationMs, 0);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Verarbeitung · Stufen 1–8"
        eyebrowIcon="flow"
        title="Pipeline"
        lead="Jeder Lauf durchläuft dieselben Stufen. Jede Stufe protokolliert, was sie getan hat, und hält über die Lineage fest, welche Daten in welche Ausgabe eingeflossen sind."
        aside={
          <div className="row">
            <Badge tone="success" dot>
              {run.pipeline.length} Stufen ok
            </Badge>
            <Badge tone="neutral">Laufzeit {fmtMs(total)}</Badge>
            <Badge tone="violet">Seed {run.config.seed}</Badge>
          </div>
        }
      />

      <div className="pipeline">
        <nav className="pipeline__steps" aria-label="Pipeline-Stufen">
          {GROUPS.map((g) => (
            <div key={g.label} className="pipeline__group">
              <p className="pipeline__group-label">{g.label}</p>
              <ol>
                {run.pipeline
                  .filter((s) => g.ids.includes(s.id))
                  .map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={`step ${zoneClass(s.zone)}`}
                        aria-current={s.id === stage.id ? 'step' : undefined}
                        onClick={() => navigate(path, { s: s.id })}
                      >
                        <span className="step__id">{s.id}</span>
                        <span className="step__body">
                          <span className="step__name">{s.name}</span>
                          <span className="step__meta">
                            Zone {s.zone} · {fmtInt(s.rowsOut)} Zeilen
                          </span>
                        </span>
                        <Icon name="check" size={16} className="step__ok" label="erfolgreich" />
                      </button>
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </nav>

        <Card
          className={`pipeline__detail ${zoneClass(stage.zone)}`}
          title={
            <span className="row">
              <span className="step__id step__id--lg">{stage.id}</span> {stage.name}
            </span>
          }
          subtitle={`Zone ${stage.zone} · Dauer ${fmtMs(stage.durationMs)}`}
          actions={
            <Badge tone="success" dot>
              ok
            </Badge>
          }
          aria-live="polite"
        >
          <div className="flowcount">
            <div>
              <span className="flowcount__label">Eingang</span>
              <span className="flowcount__value num">{fmtInt(stage.rowsIn)}</span>
            </div>
            <Icon name="arrowRight" size={24} />
            <div>
              <span className="flowcount__label">Ausgang</span>
              <span className="flowcount__value num">{fmtInt(stage.rowsOut)}</span>
            </div>
            {stage.rowsIn !== stage.rowsOut && (
              <Badge tone={stage.rowsOut < stage.rowsIn ? 'warning' : 'accent'}>
                {stage.rowsOut < stage.rowsIn ? '−' : '+'}
                {fmtInt(Math.abs(stage.rowsIn - stage.rowsOut))}
              </Badge>
            )}
          </div>

          <h4 className="detail-heading">
            <Icon name="log" size={16} /> Protokoll
          </h4>
          <ol className="log">
            {stage.log.map((l, i) => (
              <li key={i}>
                <span className="log__n num">{String(i + 1).padStart(2, '0')}</span>
                <span>{l}</span>
              </li>
            ))}
          </ol>

          <h4 className="detail-heading">
            <Icon name="link" size={16} /> Lineage
          </h4>
          <div className="lineage">
            <div className="lineage__col">
              <span className="lineage__label">Eingaben</span>
              {stage.lineage.inputs.map((x) => (
                <code key={x} className="lineage__node">
                  {x}
                </code>
              ))}
            </div>
            <div className="lineage__stage">
              <span>Stufe {stage.id}</span>
              <svg viewBox="0 0 40 12" aria-hidden="true">
                <path
                  d="M0 6h36M30 1l6 5-6 5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="lineage__col">
              <span className="lineage__label">Ausgaben</span>
              {stage.lineage.outputs.map((x) => (
                <code key={x} className="lineage__node lineage__node--out">
                  {x}
                </code>
              ))}
            </div>
          </div>
          <p className="lineage__meta text-2">
            Konfiguration <code>{stage.lineage.configHash}</code> · Seed{' '}
            <code>{stage.lineage.seed}</code> · reproduzierbar (R7)
          </p>
          {stage.id === '6b' && (
            <Callout tone="danger" title="Keine Massenimputation auf die CRM-Grundgesamtheit">
              <p>
                Imputiert wird nur für Teilnehmende – sonst entstünden Einstellungswerte für
                Nicht-Befragte (Profiling).
              </p>
            </Callout>
          )}
          {stage.id === '7' && (
            <Callout tone="violet" title="Prüfung nach der Imputation (P4)">
              <p>
                Das Gate prüft die tatsächlich veröffentlichten Daten – inklusive imputierter Werte.
              </p>
            </Callout>
          )}
        </Card>
      </div>
    </div>
  );
}
