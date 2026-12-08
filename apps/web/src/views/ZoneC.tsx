import { Badge, Callout, Card, DataTable, KpiTile, LinkButton, Tabs } from '../design/components';
import { useAppState, useHref } from '../app/state';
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

const TAB_IDS = ['consent', 'linkage', 'missing', 'methods', 'audit', 'requests'] as const;
type TabId = (typeof TAB_IDS)[number];

/** Cross-link to the pipeline stage that produces the content of a tab. */
function StageLink({ stage }: { stage: string }) {
  const href = useHref();
  return (
    <div className="row">
      <LinkButton size="sm" href={href(`/pipeline?s=${stage}`)} iconEnd="arrowRight">
        Pipeline-Stufe {stage}
      </LinkButton>
    </div>
  );
}

export function ZoneC() {
  const { run, params, navigate, path } = useAppState();
  const tab: TabId = TAB_IDS.find((id) => id === params.get('tab')) ?? 'consent';
  const c = run.zoneC;
  const m2 = run.config.mode !== 'M1';

  return (
    <div className="page">
      <ZoneHeader zone="c" lead="Verknüpft Pseudonyme, prüft jede Ausgabe." />
      <div data-tour="zoneC.kpis" className="grid grid--kpi">
        <KpiTile
          label="Gültige Einwilligungen"
          value={fmtInt(c.consentRegister.valid)}
          icon="check"
          tone="success"
          detail={`${c.consentRegister.withdrawn} Widerrufe`}
        />
        {m2 ? (
          <KpiTile
            label="Match-Rate"
            value={fmtPct(c.linkage.matchRate)}
            icon="link"
            tone="violet"
            meter={c.linkage.matchRate ?? 0}
            detail={`${fmtInt(c.linkage.matched)} von ${fmtInt(c.linkage.candidates)}`}
          />
        ) : (
          <KpiTile label="Verknüpfung" value="Aggregat" icon="link" tone="violet" detail="M1" />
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

      <Card data-tour="zoneC.tabs">
        <Tabs
          label="Bereiche des Treuhänders"
          value={tab}
          onChange={(id) => navigate(path, { tab: id })}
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
                  <div className="stack">
                    <Callout tone="info" title="Consent-Gate (Stufe 4)">
                      <p>
                        {m2
                          ? `Nur Fälle mit Verknüpfungseinwilligung (${fmtInt(c.consentRegister.linkageConsent)}).`
                          : 'Befragungseinwilligung genügt.'}
                      </p>
                    </Callout>
                    <StageLink stage="4" />
                  </div>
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
                  <div className="stack">
                    {m2 ? (
                      <Callout tone="violet" title="M2 · Pseudonymisierter HMAC-Abgleich">
                        <p>
                          Der Treuhänder gleicht Befragung und Unternehmensdaten je Person über
                          schlüsselbasierte Pseudonyme (HMAC) ab. Dafür ist eine ausdrückliche
                          Einwilligung in die Verknüpfung nötig; nach außen gehen nur Aggregate.
                        </p>
                      </Callout>
                    ) : (
                      <Callout tone="info" title="M1 · Aggregat-Join">
                        <p>
                          Befragung und Unternehmensdaten werden nur über gemeinsame Dimensionen wie
                          Region, Produkt, Segment oder Zeitraum zusammengeführt – ohne
                          Personenbezug. Die reguläre Befragungseinwilligung genügt.
                        </p>
                      </Callout>
                    )}
                    <StageLink stage="5" />
                  </div>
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
                        Annahme: <strong>{c.missing.assumption}</strong>.
                      </p>
                    </Callout>
                    <StageLink stage="6a" />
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
                      {m2 ? 'Violett = CRM-Variable (nur M2)' : 'Nur Befragungsvariablen'}
                    </p>
                    <StageLink stage="6b" />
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
                    <StageLink stage="6c" />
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
        items={['Klaridentitäten', 'Fälle ohne Einwilligung', 'Ausgang ohne Privacy Gate']}
      />
    </div>
  );
}
