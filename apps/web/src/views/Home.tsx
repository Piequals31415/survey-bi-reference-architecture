import { Badge, Card, LinkButton } from '../design/components';
import { useAppState, useHref } from '../app/state';
import { ZoneMap } from '../charts/ZoneMap';
import { fmtInt, fmtPct } from '../lib/format';

export function Home() {
  const { tenant, run, data } = useAppState();
  const href = useHref();
  const s = tenant.zoneB.survey;

  return (
    <div className="page">
      <section className="hero">
        <div className="hero__content">
          <p className="hero__eyebrow">Survey-BI · Demo</p>
          <h1 className="hero__title">
            Befragungs- und Unternehmensdaten verknüpfen –{' '}
            <span className="hero__accent">ohne Anonymität zu opfern.</span>
          </h1>
          <p className="hero__lead">
            Eine Datenplattform mit vier Vertrauenszonen: Identitäten, Antworten und Auswertung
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

      <div>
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
    </div>
  );
}
