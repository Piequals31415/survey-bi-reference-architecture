import { Badge, Callout, Card, DataTable, KpiTile, type Tone } from '../design/components';
import { useAppState } from '../app/state';
import type { FieldMapping, FieldRole, FieldTreatment } from '../data/types';
import { fmtInt } from '../lib/format';
import { NotVisible, ZoneHeader } from './shared';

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
  const { sources, fields } = tenant.zoneA;
  const personal = fields.filter((f) => f.personal).length;
  const dropped = fields.filter((f) => f.treatment === 'dropped').length;
  const sourceName = (id: string) => sources.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="page">
      <ZoneHeader
        zone="a"
        lead="Das Unternehmen liefert Daten aus seinen operativen Systemen – aber nur als pseudonymisierten Export mit minimalen Merkmalen. Hier wird festgelegt, welche Felder personenbezogen sind und wie sie die Zone verlassen."
      />
      <div className="grid grid--kpi">
        <KpiTile
          label="Quellsysteme"
          value={sources.length}
          icon="database"
          tone="accent"
          detail={sources.map((s) => s.system).join(' · ')}
        />
        <KpiTile
          label="Kund:innen im Stamm"
          value={fmtInt(tenant.zoneA.customers)}
          icon="users"
          detail="Grundgesamtheit für Raking-Randverteilungen"
        />
        <KpiTile
          label="Personenbezogene Felder"
          value={`${personal} / ${fields.length}`}
          icon="eye"
          tone="warning"
          meter={personal / fields.length}
          detail="Identifikatoren und Quasi-Identifikatoren"
        />
        <KpiTile
          label="Felder verbleiben in Zone A"
          value={dropped}
          icon="lock"
          tone="success"
          detail={`Export: ${run.zoneA.export.pseudonym}`}
        />
      </div>

      <div className="grid grid--2-1">
        <Card
          title="Feldzuordnung und Kennzeichnung"
          subtitle="Abbildung der Quellfelder auf das kanonische Datenmodell (Konfiguration statt Code, P5)"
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
          <Callout tone="violet" title="Pseudonymisierung an der Quelle">
            <p>
              Die Kundennummer wird mit einem schlüsselbasierten Hash (HMAC) ersetzt. Den Schlüssel
              verwaltet der Treuhänder – das Unternehmen kann das Pseudonym nicht mit Antworten
              zusammenführen (DSGVO Art. 4 Nr. 5).
            </p>
          </Callout>
          <NotVisible
            zone="a"
            items={[
              {
                label: 'Befragungsantworten',
                why: 'Antworten bleiben in Zone B; das Unternehmen erhält nur Aggregate über Zone D.',
              },
              {
                label: 'Wer teilgenommen hat',
                why: 'Einladungen und Einwilligungen verwaltet die Marktforschung.',
              },
              {
                label: 'Ergebnisse auf Personenebene',
                why: 'Kein Rückfluss in CRM oder Marketing (Trennungsgebot, P2).',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
