import { Badge, Callout, Card, DataTable, KpiTile, Tabs } from '../design/components';
import { useAppState } from '../app/state';
import type { MissingItem } from '../data/types';
import { Legend } from '../charts/Legend';
import { fmtDate, fmtInt, fmtNum, fmtPct, fmtTime } from '../lib/format';
import { NotVisible, ZoneHeader } from './shared';

const MISSING_SERIES = [
  { key: 'refused', label: 'Verweigert (imputiert)', color: 'var(--chart-1)' },
  { key: 'breakoff', label: 'Abbruch (imputiert)', color: 'var(--chart-4)' },
  { key: 'dontKnow', label: 'Weiß nicht (eigene Kategorie)', color: 'var(--chart-3)' },
  { key: 'notApplicable', label: 'Nicht zutreffend (nie imputiert)', color: 'var(--chart-2)' },
] as const;

function MissingBars({ items, base }: { items: MissingItem[]; base: number }) {
  const max = Math.max(...items.map((i) => i.refused + i.breakoff + i.dontKnow + i.notApplicable));
  return (
    <div>
      <Legend items={MISSING_SERIES.map((s) => ({ ...s }))} />
      <ul className="stackbars">
        {items.map((i) => {
          const total = i.refused + i.breakoff + i.dontKnow + i.notApplicable;
          return (
            <li
              key={i.item}
              title={MISSING_SERIES.map((s) => `${s.label}: ${fmtInt(i[s.key])}`).join('\n')}
            >
              <span className="stackbars__label">{i.label}</span>
              <span className="stackbars__track" aria-hidden="true">
                {MISSING_SERIES.map((s) =>
                  i[s.key] > 0 ? (
                    <span
                      key={s.key}
                      style={{ width: `${(i[s.key] / max) * 100}%`, background: s.color }}
                    />
                  ) : null,
                )}
              </span>
              <span className="stackbars__value num">{fmtPct(total / base)}</span>
              <span className="visually-hidden">
                {MISSING_SERIES.map((s) => `${s.label}: ${i[s.key]}`).join(', ')}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ZoneC() {
  const { run } = useAppState();
  const c = run.zoneC;
  const m2 = run.config.mode !== 'M1';

  return (
    <div className="page">
      <ZoneHeader
        zone="c"
        lead="Der Treuhänder verknüpft pseudonymisierte Daten, wendet die Survey-Methodik an und prüft jede Ausgabe im Privacy Gate. Er sieht Pseudonyme und Antworten – aber nie Klaridentitäten."
      />
      <div className="grid grid--kpi">
        <KpiTile
          label="Gültige Einwilligungen"
          value={fmtInt(c.consentRegister.valid)}
          icon="check"
          tone="success"
          detail={`${c.consentRegister.withdrawn} Widerrufe vor dem Lauf angewendet`}
        />
        {m2 ? (
          <KpiTile
            label="Match-Rate"
            value={fmtPct(c.linkage.matchRate)}
            icon="link"
            tone="violet"
            meter={c.linkage.matchRate ?? 0}
            detail={`${fmtInt(c.linkage.matched)} von ${fmtInt(c.linkage.candidates)} Pseudonymen`}
          />
        ) : (
          <KpiTile
            label="Verknüpfung"
            value="Aggregat"
            icon="link"
            tone="violet"
            detail="M1: keine Verknüpfung auf Personenebene"
          />
        )}
        <KpiTile
          label="Imputierte Werte"
          value={fmtInt(c.imputation.imputedValues)}
          icon="flask"
          tone="accent"
          detail={`${c.imputation.method}, m = ${c.imputation.m}`}
        />
        <KpiTile
          label="Effektive Fallzahl"
          value={fmtInt(c.weighting.effectiveN)}
          icon="users"
          detail={`Designeffekt ${fmtNum(c.weighting.designEffect)}`}
        />
      </div>

      <Card>
        <Tabs
          label="Bereiche des Treuhänders"
          items={[
            {
              id: 'consent',
              label: 'Einwilligungsregister',
              content: (
                <div className="grid grid--2">
                  <DataTable
                    caption="Einwilligungen nach Zweck"
                    rows={c.consentRegister.byPurpose}
                    rowKey={(r) => r.purpose}
                    columns={[
                      { key: 'p', header: 'Zweck', render: (r) => r.purpose },
                      {
                        key: 'n',
                        header: 'Einwilligungen',
                        align: 'end',
                        render: (r) => fmtInt(r.consents),
                      },
                      {
                        key: 's',
                        header: 'Anteil',
                        align: 'end',
                        render: (r) => fmtPct(r.consents / c.consentRegister.valid, 0),
                      },
                    ]}
                  />
                  <Callout tone="info" title="Consent-Gate (Stufe 4)">
                    <p>
                      {m2
                        ? `Im Modus ${run.config.mode} werden nur Fälle mit ausdrücklicher Verknüpfungseinwilligung verknüpft (${fmtInt(c.consentRegister.linkageConsent)} Fälle).`
                        : 'Im Modus M1 genügt die reguläre Befragungseinwilligung, weil nicht auf Personenebene verknüpft wird.'}
                    </p>
                    <p>Ein Widerruf entfernt die Daten vor dem nächsten Lauf.</p>
                  </Callout>
                </div>
              ),
            },
            {
              id: 'linkage',
              label: 'Linkage',
              content: (
                <div className="grid grid--2">
                  <dl className="dl">
                    <dt>Verfahren</dt>
                    <dd>{c.linkage.method}</dd>
                    <dt>Kandidaten</dt>
                    <dd>{fmtInt(c.linkage.candidates)}</dd>
                    <dt>Zugeordnet</dt>
                    <dd>{fmtInt(c.linkage.matched)}</dd>
                    <dt>Nicht zugeordnet</dt>
                    <dd>{fmtInt(c.linkage.unmatched)}</dd>
                    <dt>Match-Rate</dt>
                    <dd>{fmtPct(c.linkage.matchRate)}</dd>
                  </dl>
                  <Callout tone="violet" title="Selektivität der verknüpfbaren Fälle">
                    <p>
                      Zufriedene Teilnehmende willigen etwas häufiger in die Verknüpfung ein.
                      Linkage-Ausfälle werden markiert und auf Selektivität geprüft; Gewichtung
                      gleicht Verzerrungen aus.
                    </p>
                  </Callout>
                </div>
              ),
            },
            {
              id: 'missing',
              label: 'Missing-Diagnose',
              content: (
                <div className="grid grid--2-1">
                  <MissingBars items={c.missing.items} base={run.zoneD.analysisBase} />
                  <div className="stack">
                    <Callout
                      tone="warning"
                      title={`Little's MCAR-Test: p = ${fmtNum(c.missing.littleMcar.p, 3)}`}
                    >
                      <p>
                        χ² = {fmtNum(c.missing.littleMcar.chi2, 1)}, df = {c.missing.littleMcar.df}.
                        MCAR ist unplausibel; dokumentierte Annahme:{' '}
                        <strong>{c.missing.assumption}</strong>.
                      </p>
                    </Callout>
                    <Callout tone="danger" title="Keine Massenimputation">
                      <p>
                        Imputiert wird nur für Teilnehmende mit gültiger Einwilligung – nie für die
                        gesamte CRM-Grundgesamtheit (Profiling, Trennungsgebot).
                      </p>
                    </Callout>
                  </div>
                </div>
              ),
            },
            {
              id: 'methods',
              label: 'Imputation & Gewichtung',
              content: (
                <div className="grid grid--2">
                  <div className="stack">
                    <h4>Item-Imputation (6b)</h4>
                    <dl className="dl">
                      <dt>Verfahren</dt>
                      <dd>{c.imputation.method}</dd>
                      <dt>Imputationen</dt>
                      <dd>m = {c.imputation.m}</dd>
                      <dt>Imputierte Werte</dt>
                      <dd>{fmtInt(c.imputation.imputedValues)}</dd>
                    </dl>
                    <div className="row">
                      {c.imputation.auxiliary.map((a) => (
                        <Badge
                          key={a}
                          tone={['Vertragslaufzeit', 'Umsatz'].includes(a) ? 'violet' : 'neutral'}
                        >
                          {a}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-2" style={{ fontSize: 'var(--text-sm)' }}>
                      {m2
                        ? 'Violett: CRM-Hilfsvariablen, nur in M2 verfügbar – sie machen die MAR-Annahme plausibler.'
                        : 'In M1 stehen nur Befragungsvariablen und Paradaten als Hilfsvariablen zur Verfügung.'}
                    </p>
                  </div>
                  <div className="stack">
                    <h4>Gewichtung (6c)</h4>
                    <dl className="dl">
                      <dt>Verfahren</dt>
                      <dd>{c.weighting.method}</dd>
                      <dt>Randverteilungen</dt>
                      <dd>{c.weighting.margins.join(', ')}</dd>
                      <dt>Iterationen</dt>
                      <dd>
                        {c.weighting.iterations}{' '}
                        {c.weighting.converged && (
                          <Badge tone="success" dot>
                            konvergiert
                          </Badge>
                        )}
                      </dd>
                      <dt>Gewichte</dt>
                      <dd>
                        {fmtNum(c.weighting.weightRange[0])} – {fmtNum(c.weighting.weightRange[1])}
                      </dd>
                      <dt>Designeffekt</dt>
                      <dd>{fmtNum(c.weighting.designEffect)}</dd>
                      <dt>Effektive Fallzahl</dt>
                      <dd>{fmtInt(c.weighting.effectiveN)}</dd>
                    </dl>
                  </div>
                </div>
              ),
            },
            {
              id: 'audit',
              label: 'Audit-Log',
              content: (
                <ol className="timeline">
                  {c.audit.map((a) => (
                    <li key={a.timestamp + a.action}>
                      <time className="num">{fmtTime(a.timestamp)}</time>
                      <div>
                        <p>
                          <Badge tone="neutral">{a.actor}</Badge> <code>{a.action}</code>
                        </p>
                        <p className="text-2">{a.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ),
            },
            {
              id: 'requests',
              label: 'Betroffenenanfragen',
              content: (
                <DataTable
                  caption="Betroffenenanfragen"
                  rows={c.subjectRequests}
                  rowKey={(r) => r.id}
                  columns={[
                    { key: 'id', header: 'Vorgang', render: (r) => <code>{r.id}</code> },
                    { key: 't', header: 'Art', render: (r) => r.type },
                    { key: 'd', header: 'Eingang', render: (r) => fmtDate(r.received) },
                    {
                      key: 's',
                      header: 'Status',
                      render: (r) => (
                        <Badge tone={r.status === 'erledigt' ? 'success' : 'warning'} dot>
                          {r.status}
                        </Badge>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <NotVisible
        zone="c"
        items={[
          {
            label: 'Klaridentitäten',
            why: 'Namen, Adressen, E-Mail und Bankdaten verbleiben in Zone A; der Treuhänder sieht nur Pseudonyme.',
          },
          {
            label: 'Fälle ohne Einwilligung',
            why: 'Das Consent-Gate filtert sie vor jeder Verknüpfung heraus.',
          },
          {
            label: 'Ausgang ohne Privacy Gate',
            why: 'Es gibt keinen zweiten Weg aus Zone C (P3).',
          },
        ]}
      />
    </div>
  );
}
