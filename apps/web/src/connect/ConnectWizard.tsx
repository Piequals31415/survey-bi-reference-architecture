import { useEffect, useId, useMemo, useState } from 'react';
import { Badge, Button, Callout, Card, DataTable, Icon, LinkButton } from '../design/components';
import { useHref } from '../app/state';
import { Guide } from '../guide/Guide';
import { fmtInt } from '../lib/format';
import { useDemoSources } from './DemoSources';
import type { Connector, MappingRow, SourceObject } from './types';

const STEPS = ['Quelle', 'Verbindung', 'Mapping', 'Status'] as const;
type Step = 0 | 1 | 2 | 3;
/** Duration of one simulated check. */
export const CHECK_MS = 450;

interface Props {
  zone: 'a' | 'b';
  connectors: Connector[];
  /** Column header for the target of the mapping, e.g. "Standardfeld". */
  targetLabel: string;
  /** Labels of the simulated checks for the chosen source and objects. */
  checks: (c: Connector, objects: SourceObject[]) => string[];
}

/** Simulated connection assistant: nothing is contacted, sent or stored except the demo result. */
export function ConnectWizard({ zone, connectors, targetLabel, checks }: Props) {
  const href = useHref();
  const { sources, add, remove } = useDemoSources();
  const [step, setStep] = useState<Step>(0);
  const [connector, setConnector] = useState<Connector | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const formId = useId();

  const objects = useMemo(
    () => connector?.objects.filter((o) => selected.includes(o.id)) ?? [],
    [connector, selected],
  );
  const list = connector ? checks(connector, objects) : [];
  const done = step === 3 && progress >= list.length;
  const connected = sources.filter((s) => s.zone === zone);

  useEffect(() => {
    if (step !== 3 || !connector || progress >= list.length) return;
    const t = window.setTimeout(() => {
      if (progress + 1 === list.length) {
        add({
          connectorId: connector.id,
          zone,
          label: connector.short,
          kind: connector.kind,
          records: objects.reduce((s, o) => s + o.records, 0),
        });
      }
      setProgress(progress + 1);
    }, CHECK_MS);
    return () => window.clearTimeout(t);
  }, [step, progress, list.length, connector, objects, zone, add]);

  const choose = (c: Connector) => {
    setConnector(c);
    setSelected(c.objects.map((o) => o.id));
  };
  const restart = () => {
    setStep(0);
    setConnector(null);
    setProgress(0);
  };
  const go = (s: Step) => {
    setProgress(0);
    setStep(s);
  };

  return (
    <div className="stack">
      <Guide id="connect.wizard" />
      <ol className="wizard__steps" aria-label="Schritte">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i < step ? 'is-done' : undefined}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="wizard__step-n">
              {i < step ? <Icon name="check" size={14} /> : i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      <Card className="wizard">
        {step === 0 && (
          <>
            <div className="wizard__choices" role="radiogroup" aria-label="Quelle wählen">
              {connectors.map((c) => {
                const isOn = connector?.id === c.id;
                const isConnected = sources.some((s) => s.connectorId === c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    className="wizard__choice"
                    onClick={() => choose(c)}
                  >
                    <span className="wizard__choice-icon">
                      <Icon
                        name={
                          c.kind === 'cloud' ? 'cloud' : c.kind === 'db' ? 'database' : 'clipboard'
                        }
                      />
                    </span>
                    <span className="wizard__choice-name">{c.name}</span>
                    <span className="wizard__choice-meta">
                      {c.category} · {c.auth.method}
                    </span>
                    {isConnected && (
                      <Badge tone="success" dot>
                        verbunden
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="wizard__actions">
              <Button
                variant="primary"
                iconEnd="arrowRight"
                disabled={!connector}
                onClick={() => go(1)}
              >
                Weiter
              </Button>
            </div>
          </>
        )}

        {step === 1 && connector && (
          <>
            <Callout tone="warning" title="Nur Demo">
              <p>
                Keine Verbindung, keine Übertragung – Eingaben bleiben im Browser und werden
                verworfen.
              </p>
            </Callout>
            <form
              id={formId}
              className="wizard__form"
              aria-label={`Zugangsdaten ${connector.name}`}
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                go(2);
              }}
            >
              <p className="wizard__method">
                <Icon name="key" size={16} /> {connector.auth.method}
              </p>
              {connector.auth.fields.map((f) => (
                <label key={f.id} className="field">
                  <span className="field__label">{f.label}</span>
                  <input
                    className="input"
                    name={f.id}
                    type={f.secret ? 'password' : 'text'}
                    defaultValue={f.value}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
              ))}
            </form>
            <div className="wizard__actions">
              <Button onClick={() => go(0)}>Zurück</Button>
              <Button variant="primary" iconEnd="arrowRight" type="submit" form={formId}>
                Weiter
              </Button>
            </div>
          </>
        )}

        {step === 2 && connector && (
          <>
            <fieldset className="wizard__objects">
              <legend className="field__label">Objekte</legend>
              {connector.objects.map((o) => (
                <label key={o.id} className="wizard__object">
                  <input
                    type="checkbox"
                    checked={selected.includes(o.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id),
                      )
                    }
                  />
                  <span>{o.label}</span>
                  <span className="text-2 num">{fmtInt(o.records)}</span>
                </label>
              ))}
            </fieldset>
            <DataTable<MappingRow>
              caption={`Mapping-Vorschau ${connector.name}`}
              hideCaption
              dense
              rows={connector.mapping.filter((m) => selected.includes(m.object))}
              rowKey={(m) => m.source}
              columns={[
                { key: 'source', header: 'Quelle', render: (m) => <code>{m.source}</code> },
                {
                  key: 'arrow',
                  header: '',
                  width: '40px',
                  render: () => <Icon name="arrowRight" size={16} className="wizard__arrow" />,
                },
                { key: 'target', header: targetLabel, render: (m) => <code>{m.target}</code> },
                {
                  key: 'tags',
                  header: 'Behandlung',
                  render: (m) => (
                    <span className="row">
                      {m.tags.map((t) => (
                        <Badge key={t.label} tone={t.tone}>
                          {t.label}
                        </Badge>
                      ))}
                    </span>
                  ),
                },
              ]}
            />
            <div className="wizard__actions">
              <Button onClick={() => go(1)}>Zurück</Button>
              <Button
                variant="primary"
                icon="plug"
                disabled={selected.length === 0}
                onClick={() => go(3)}
              >
                Verbinden
              </Button>
            </div>
          </>
        )}

        {step === 3 && connector && (
          <>
            <ol className="wizard__checks" aria-live="polite">
              {list.map((label, i) => {
                const state = i < progress ? 'done' : i === progress ? 'running' : 'pending';
                return (
                  <li key={label} className={`is-${state}`}>
                    <span className="wizard__check-icon">
                      {state === 'done' ? <Icon name="check" size={14} /> : null}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
            {done && (
              <Callout tone="success" title={`${connector.name} verbunden (Demo)`}>
                <p>Die Quelle erscheint jetzt in der Architektur.</p>
              </Callout>
            )}
            <div className="wizard__actions">
              {done ? (
                <>
                  <Button onClick={restart}>Weitere Quelle</Button>
                  <LinkButton variant="primary" href={href('/')} iconEnd="arrowRight">
                    In der Architektur ansehen
                  </LinkButton>
                </>
              ) : (
                <Button disabled>Verbinde …</Button>
              )}
            </div>
          </>
        )}
      </Card>

      {connected.length > 0 && (
        <Card title="Verbundene Demo-Quellen" flush>
          <ul className="list-plain wizard__connected">
            {connected.map((s) => (
              <li key={s.connectorId}>
                <Icon
                  name={s.kind === 'cloud' ? 'cloud' : s.kind === 'db' ? 'database' : 'clipboard'}
                />
                <strong>{s.label}</strong>
                <span className="text-2 num">{fmtInt(s.records)} Datensätze</span>
                <Button size="sm" variant="ghost" icon="x" onClick={() => remove(s.connectorId)}>
                  Entfernen
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
