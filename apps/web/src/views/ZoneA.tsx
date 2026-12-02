import {
  Badge,
  Callout,
  Card,
  DataTable,
  KpiTile,
  LinkButton,
  type Tone,
} from '../design/components';
import { useAppState, useHref } from '../app/state';
import type { FieldMapping, FieldRole, FieldTreatment } from '../data/types';
import { fmtInt } from '../lib/format';
import { NotVisible, ZoneHeader } from './shared';
import { Guide } from '../guide/Guide';

const ROLE: Record<FieldRole, { label: string; tone: Tone }> = {
  identifier: { label: 'Identifikator', tone: 'danger' },
  quasi: { label: 'Quasi-Identifikator', tone: 'warning' },
  attribute: { label: 'Merkmal', tone: 'neutral' },
};

const TREATMENT: Record<FieldTreatment, { label: string; tone: Tone }> = {
  hashed: { label: 'Pseudonym (HMAC)', tone: 'violet' },
  dropped: { label: 'verbleibt in Zone A', tone: 'neutral' },
  generalized: { label: 'vergröbert', tone: 'accent' },
  exported: { label: 'exportiert', tone: 'success' },
};

export function ZoneA() {
  const { tenant, run } = useAppState();
  const href = useHref();
  const { sources, fields } = tenant.zoneA;
  const personal = fields.filter((f) => f.personal).length;
  const dropped = fields.filter((f) => f.treatment === 'dropped').length;
  const sourceName = (id: string) => sources.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="page">
      <ZoneHeader
        zone="a"
        lead="Liefert nur pseudonymisierte Exporte."
        aside={
          <LinkButton href={href('/connect/erp')} icon="plug" size="sm">
            ERP / CRM anbinden
          </LinkButton>
        }
      />
      <Guide id="zoneA.kpis" />
      <div className="grid grid--kpi">
        <KpiTile
          label="Quellsysteme"
          value={sources.length}
          icon="database"
          tone="accent"
          detail={sources.map((s) => s.system).join(' · ')}
        />
        <KpiTile label="Kund:innen im Stamm" value={fmtInt(tenant.zoneA.customers)} icon="users" />
        <KpiTile
          label="Personenbezogene Felder"
          value={`${personal} / ${fields.length}`}
          icon="eye"
          tone="warning"
          meter={personal / fields.length}
        />
        <KpiTile
          label="Felder verbleiben in Zone A"
          value={dropped}
          icon="lock"
          tone="success"
          detail={`Export: ${run.zoneA.export.pseudonym}`}
        />
      </div>

      <Guide id="zoneA.fields" />
      <div className="grid grid--2-1">
        <Card
          title="Feldzuordnung und Kennzeichnung"

          flush
        >
          <DataTable<FieldMapping>
            caption="Feldzuordnung der Quellsysteme"
            rows={fields}
            rowKey={(f) => `${f.source}.${f.field}`}
            dense
            rowClassName={(f) => (f.treatment === 'dropped' ? 'row--muted' : undefined)}
            columns={[
              { key: 'source', header: 'Quelle', render: (f) => sourceName(f.source) },
              { key: 'field', header: 'Feld', render: (f) => <code>{f.field}</code> },
              { key: 'canonical', header: 'Kanonisch', render: (f) => <code>{f.canonical}</code> },
              {
                key: 'role',
                header: 'Einstufung',
                render: (f) => <Badge tone={ROLE[f.role].tone}>{ROLE[f.role].label}</Badge>,
              },
              {
                key: 'treatment',
                header: 'Export',
                render: (f) => (
                  <Badge tone={TREATMENT[f.treatment].tone} dot>
                    {TREATMENT[f.treatment].label}
                  </Badge>
                ),
              },
            ]}
          />
        </Card>
        <div className="stack">
          <Card title="Datenquellen" flush>
            <DataTable
              caption="Datenquellen"
              rows={sources}
              rowKey={(s) => s.id}
              columns={[
                { key: 'name', header: 'System', render: (s) => <strong>{s.name}</strong> },
                {
                  key: 'records',
                  header: 'Datensätze',
                  align: 'end',
                  render: (s) => fmtInt(s.records),
                },
              ]}
            />
          </Card>
          <Guide id="zoneA.hmac" />
          <Callout tone="violet" title="Pseudonymisierung an der Quelle">
            <p>HMAC-Schlüssel liegt beim Treuhänder.</p>
          </Callout>
          <NotVisible
            zone="a"
            items={['Befragungsantworten', 'Wer teilgenommen hat', 'Ergebnisse auf Personenebene']}
          />
        </div>
      </div>
    </div>
  );
}
