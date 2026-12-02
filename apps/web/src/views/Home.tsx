import { Badge, Card, LinkButton } from '../design/components';
import { useAppState, useHref } from '../app/state';
import {
  ArchitectureDiagram,
  DEFAULT_SOURCES_A,
  DEFAULT_SOURCES_B,
  type ArchSource,
} from '../charts/ArchitectureDiagram';
import { useDemoSources } from '../connect/DemoSources';
import { fmtInt, fmtPct } from '../lib/format';
import { Guide } from '../guide/Guide';

export function Home() {
  const { tenant, run, data } = useAppState();
  const href = useHref();
  const s = tenant.zoneB.survey;
  const demo = useDemoSources().sources;
  const demoIn = (zone: 'a' | 'b'): ArchSource[] =>
    demo
      .filter((d) => d.zone === zone)
      .map((d) => ({ id: d.connectorId, label: d.label, kind: d.kind, demo: true }));

  return (
    <div className="page">
      <section className="hero">
        <div className="hero__content">
          <p className="hero__eyebrow">Survey-BI · Demo</p>
          <h1 className="hero__title">
            Befragungs- und Unternehmensdaten verknüpfen –{' '}
            <span className="hero__accent">ohne Anonymität zu opfern.</span>
          </h1>
          <p className="hero__lead">Vier Vertrauenszonen, ein einziger Ausgang.</p>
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
        <h2>Architektur</h2>
      </div>
      <Guide id="home.arch" />
      <Card>
        <ArchitectureDiagram
          href={href}
          sourcesA={[...DEFAULT_SOURCES_A, ...demoIn('a')]}
          sourcesB={[...DEFAULT_SOURCES_B, ...demoIn('b')]}
        />
      </Card>

      <Guide id="home.tenant" />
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
              <dt>Verknüpfbar</dt>
              <dd className="num">{fmtPct(tenant.zoneB.consent.linkage / s.valid, 0)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <div className="section-title">
        <h2>Verknüpfungsmodi</h2>
      </div>
      <Guide id="home.modes" />
      <div className="grid grid--3">
        <Card
          title="M1 · Aggregat"
          actions={
            <Badge tone="success" dot>
              Risiko gering
            </Badge>
          }
        >
          <p className="text-2">Kennzahlen je Segment, ohne Personenbezug.</p>
        </Card>
        <Card
          title="M2 · Pseudonymisiert"
          actions={
            <Badge tone="warning" dot>
              Risiko mittel
            </Badge>
          }
        >
          <p className="text-2">Pseudonym-Verknüpfung beim Treuhänder, nur mit Einwilligung.</p>
        </Card>
        <Card title="M3 · Synthetisch" actions={<Badge tone="neutral">Ausblick</Badge>}>
          <p className="text-2">Synthetische Mikrodaten – nicht umgesetzt.</p>
        </Card>
      </div>
    </div>
  );
}
