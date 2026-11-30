import { Card, DataTable, KpiTile } from '../design/components';
import { useAppState } from '../app/state';
import { BarChart } from '../charts/BarChart';
import { fmtDate, fmtInt, fmtPct } from '../lib/format';
import { NotVisible, ZoneHeader } from './shared';

export function ZoneB() {
  const { tenant, run } = useAppState();
  const { survey, responsesByWeek, consent, consentTexts, items } = tenant.zoneB;
  const q = run.zoneB.quality;
  const funnel = [
    { label: 'Eingeladen', value: survey.invited },
    { label: 'Begonnen', value: survey.started },
    { label: 'Abgeschlossen', value: survey.completed },
    { label: 'Gültig nach Qualitätsprüfung', value: survey.valid },
    { label: 'Mit Verknüpfungseinwilligung', value: consent.linkage },
  ];

  return (
    <div className="page">
      <ZoneHeader
        zone="b"
        lead={`Die Marktforschung führt die Befragung „${survey.title}“ durch und verwaltet Einwilligungen. Sie sieht Antworten und Paradaten, aber keine Unternehmensdaten auf Personenebene.`}
      />
      <div className="grid grid--kpi">
        <KpiTile
          label="Eingeladen"
          value={fmtInt(survey.invited)}
          icon="users"
          detail={`Feldzeit ${fmtDate(survey.fieldStart)} – ${fmtDate(survey.fieldEnd)}`}
        />
        <KpiTile
          label="Rücklaufquote"
          value={fmtPct(survey.completed / survey.invited)}
          icon="clipboard"
          tone="accent"
          meter={survey.completed / survey.invited}
          detail={`${fmtInt(survey.completed)} abgeschlossene Interviews`}
        />
        <KpiTile
          label="Ausgeschlossen"
          value={fmtInt(q.excluded)}
          icon="warning"
          tone="warning"
          detail="Speeder, Straightliner, Attention Checks"
        />
        <KpiTile
          label="Verknüpfungseinwilligung"
          value={fmtPct(consent.linkage / survey.valid)}
          icon="link"
          tone="violet"
          meter={consent.linkage / survey.valid}
          detail={`${fmtInt(consent.linkage)} von ${fmtInt(survey.valid)} gültigen Fällen`}
        />
      </div>

      <div className="grid grid--2">
        <Card title="Rücklauf je Woche" subtitle="Abgeschlossene Interviews in der Feldzeit">
          <BarChart
            title="Abgeschlossene Interviews je Kalenderwoche"
            data={responsesByWeek.map((w) => ({
              label: w.week,
              value: w.responses,
              detail: `kumuliert ${fmtInt(w.cumulative)}`,
            }))}
          />
        </Card>
        <Card title="Vom Einladen zur Analysebasis" subtitle="Jede Stufe reduziert die Fallzahl">
          <ol className="funnel">
            {funnel.map((f) => (
              <li key={f.label}>
                <div className="funnel__top">
                  <span>{f.label}</span>
                  <span className="num">
                    <strong>{fmtInt(f.value)}</strong>{' '}
                    <span className="text-2">{fmtPct(f.value / survey.invited, 0)}</span>
                  </span>
                </div>
                <div className="funnel__bar" aria-hidden="true">
                  <span style={{ width: `${(f.value / survey.invited) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid grid--3">
        <Card title="Qualitätsindikatoren" subtitle="Stufe 2 · Validierung (TSE: Messfehler)">
          <dl className="dl">
            <dt>Speeder</dt>
            <dd>{fmtInt(q.speeders)}</dd>
            <dt>Straightliner</dt>
            <dd>{fmtInt(q.straightliners)}</dd>
            <dt>Attention Check nicht bestanden</dt>
            <dd>{fmtInt(q.attentionFailed)}</dd>
            <dt>Insgesamt ausgeschlossen</dt>
            <dd>{fmtInt(q.excluded)}</dd>
          </dl>
        </Card>
        <Card title="Einwilligungstexte" flush>
          <DataTable
            caption="Versionierte Einwilligungstexte"
            rows={consentTexts}
            rowKey={(c) => c.version}
            dense
            columns={[
              { key: 'v', header: 'Version', render: (c) => <code>{c.version}</code> },
              { key: 'p', header: 'Zweck', render: (c) => c.purpose },
              { key: 'd', header: 'Gültig ab', render: (c) => fmtDate(c.validFrom) },
            ]}
          />
        </Card>
        <Card title="Fragebogen-Items" flush>
          <DataTable
            caption="Items der Befragung"
            rows={items}
            rowKey={(i) => i.id}
            dense
            columns={[
              { key: 'l', header: 'Item', render: (i) => i.label },
              { key: 's', header: 'Skala', align: 'end', render: (i) => i.scale },
            ]}
          />
        </Card>
      </div>

      <NotVisible
        zone="b"
        items={[
          {
            label: 'CRM-, ERP- und Shopdaten auf Personenebene',
            why: 'Unternehmensdaten verlassen Zone A nur pseudonymisiert Richtung Treuhänder.',
          },
          {
            label: 'Ergebnis des Record Linkage',
            why: 'Welche Antwort zu welchem Kundendatensatz gehört, weiß nur Zone C.',
          },
          {
            label: 'Kundennummern der Befragten',
            why: 'Die Einladungsliste wird an der Quelle pseudonymisiert.',
          },
        ]}
      />
    </div>
  );
}
