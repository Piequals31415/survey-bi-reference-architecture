import { Badge, Card, Icon, LinkButton, type IconName } from '../design/components';
import { useAppState, useHref } from '../app/state';
import { ZoneMap } from '../charts/ZoneMap';
import { fmtInt, fmtPct } from '../lib/format';

const PRINCIPLES: { id: string; title: string; text: string; icon: IconName }[] = [
  {
    id: 'P1',
    icon: 'key',
    title: 'Niemand hält Identität und Antworten zugleich',
    text: 'Identitäten bleiben im Unternehmen, Antworten in der Forschung. Verknüpft wird nur pseudonymisiert beim Treuhänder.',
  },
  {
    id: 'P2',
    icon: 'arrowRight',
    title: 'Einbahnstraße',
    text: 'Daten fließen nur in Richtung BI – nie auf Personenebene zurück in operative Systeme.',
  },
  {
    id: 'P3',
    icon: 'filter',
    title: 'Ein einziger Ausgang',
    text: 'Daten verlassen die Treuhandzone ausschließlich über das Privacy Gate.',
  },
  {
    id: 'P4',
    icon: 'flask',
    title: 'Methodik vor Geheimhaltung',
    text: 'Imputation und Gewichtung laufen vor der Geheimhaltungsprüfung, damit diese die veröffentlichten Daten prüft.',
  },
  {
    id: 'P5',
    icon: 'building',
    title: 'Konfiguration statt Code',
    text: 'Unternehmensspezifisches wird nur konfiguriert: Feldzuordnung, Modus, Schwellenwerte.',
  },
  {
    id: 'P6',
    icon: 'check',
    title: 'Compliance als Code',
    text: 'Anforderungen werden durch automatisierte Prüfungen nachgewiesen, nicht nur behauptet.',
  },
];

export function Home() {
  const { tenant, run, data } = useAppState();
  const href = useHref();
  const s = tenant.zoneB.survey;

  return (
    <div className="page">
      <section className="hero">
        <div className="hero__content">
          <p className="hero__eyebrow">Design Science Research · Online-Marktforschung</p>
          <h1 className="hero__title">
            Befragungs- und Unternehmensdaten verknüpfen –{' '}
            <span className="hero__accent">ohne Anonymität zu opfern.</span>
          </h1>
          <p className="hero__lead">
            Eine Referenzarchitektur mit vier Vertrauenszonen: Identitäten, Antworten und Auswertung
            bleiben getrennt. Verknüpft wird nur beim Treuhänder, ausgegeben nur über das Privacy
            Gate.
          </p>
          <div className="row hero__actions">
            <LinkButton variant="primary" href={href('/pipeline')} iconEnd="arrowRight">
              Pipeline durchlaufen
            </LinkButton>
            <LinkButton
              variant="secondary"
              href={href('/evaluation')}
              icon="flask"
              className="hero__secondary"
            >
              Evaluation ansehen
            </LinkButton>
          </div>
        </div>
        <dl className="hero__facts">
          <div>
            <dt>Mandanten</dt>
            <dd>{data.tenants.length}</dd>
          </div>
          <div>
            <dt>Vertrauenszonen</dt>
            <dd>4</dd>
          </div>
          <div>
            <dt>Pipeline-Stufen</dt>
            <dd>{run.pipeline.length}</dd>
          </div>
          <div>
            <dt>Läufe je Mandant</dt>
            <dd>{tenant.runs.length}</dd>
          </div>
        </dl>
      </section>

      <div className="section-title">
        <h2>Zonenmodell</h2>
        <p>Zone wählen, um die Sicht der jeweiligen Rolle zu öffnen</p>
      </div>
      <Card>
        <ZoneMap href={href} />
      </Card>

      <div className="grid grid--2-1">
        <Card
          title={tenant.name}
          subtitle={`${tenant.industry} · aktiver Mandant`}
          actions={
            <Badge tone="violet">
              {run.config.mode} · k = {run.config.k}
            </Badge>
          }
        >
          <p className="text-2">{tenant.description}</p>
          <dl className="tenant-facts">
            <div>
              <dt>Kund:innen</dt>
              <dd className="num">{fmtInt(tenant.zoneA.customers)}</dd>
            </div>
            <div>
              <dt>Eingeladen</dt>
              <dd className="num">{fmtInt(s.invited)}</dd>
            </div>
            <div>
              <dt>Gültige Interviews</dt>
              <dd className="num">{fmtInt(s.valid)}</dd>
            </div>
            <div>
              <dt>Verknüpfungseinwilligung</dt>
              <dd className="num">{fmtPct(tenant.zoneB.consent.linkage / s.valid, 0)}</dd>
            </div>
          </dl>
        </Card>
        <Card title="Forschungsfrage" accent="g">
          <p className="quote">
            Wie lässt sich eine Referenzarchitektur gestalten, die Befragungs- und Unternehmensdaten
            integriert, ohne Anonymität, Einwilligung und Trennungsgebot zu verletzen – und welchen
            Zielkonflikt zwischen Re-Identifikationsrisiko und Nutzen weisen die Varianten auf?
          </p>
        </Card>
      </div>

      <div className="section-title">
        <h2>Verknüpfungsmodi</h2>
        <p>Jedes Unternehmen wählt den Modus passend zur Einwilligungslage</p>
      </div>
      <div className="grid grid--3">
        <Card
          title="M1 · Aggregat"
          actions={
            <Badge tone="success" dot>
              Risiko gering
            </Badge>
          }
        >
          <p className="text-2">
            Verknüpfung über gemeinsame Dimensionen wie Region oder Tarif. Reguläre
            Befragungseinwilligung genügt; ausgegeben werden Kennzahlen je Segment.
          </p>
        </Card>
        <Card
          title="M2 · Pseudonymisiert"
          actions={
            <Badge tone="warning" dot>
              Risiko mittel
            </Badge>
          }
        >
          <p className="text-2">
            Record Linkage per HMAC beim Treuhänder – nur mit ausdrücklicher Einwilligung.
            CRM-Merkmale verbessern Imputation und Gewichtung.
          </p>
        </Card>
        <Card title="M3 · Synthetisch" actions={<Badge tone="neutral">Ausblick</Badge>}>
          <p className="text-2">
            Wie M2, anschließend synthetische Mikrodaten per multipler Imputation. Im Prototyp nicht
            umgesetzt.
          </p>
        </Card>
      </div>

      <div className="section-title">
        <h2>Architekturprinzipien</h2>
      </div>
      <div className="grid grid--3 principles">
        {PRINCIPLES.map((p) => (
          <div key={p.id} className="principle">
            <span className="principle__icon">
              <Icon name={p.icon} size={20} />
            </span>
            <div>
              <p className="principle__title">
                <span className="principle__id">{p.id}</span> {p.title}
              </p>
              <p className="principle__text">{p.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
