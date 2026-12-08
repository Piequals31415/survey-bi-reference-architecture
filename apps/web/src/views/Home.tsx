import { Badge, Card, LinkButton, type Tone } from '../design/components';
import { useAppState, useHref } from '../app/state';
import type { Mode } from '../data/types';
import {
  ArchitectureDiagram,
  DEFAULT_SOURCES_A,
  DEFAULT_SOURCES_B,
  type ArchSource,
} from '../charts/ArchitectureDiagram';
import { useDemoSources } from '../connect/DemoSources';
import { fmtInt, fmtPct } from '../lib/format';

interface ModeCardSpec {
  id: Mode;
  title: string;
  description: string;
  badgeLabel: string;
  badgeTone: Tone;
  badgeDot?: boolean;
  selectable: boolean;
}

const MODE_CARDS: ModeCardSpec[] = [
  {
    id: 'M1',
    title: 'M1 · Aggregat',
    description: 'Kennzahlen je Segment, ohne Personenbezug.',
    badgeLabel: 'Risiko gering',
    badgeTone: 'success',
    badgeDot: true,
    selectable: true,
  },
  {
    id: 'M2',
    title: 'M2 · Pseudonymisiert',
    description: 'Pseudonym-Verknüpfung beim Treuhänder, nur mit Einwilligung.',
    badgeLabel: 'Risiko mittel',
    badgeTone: 'warning',
    badgeDot: true,
    selectable: true,
  },
  {
    id: 'M3',
    title: 'M3 · Synthetisch',
    description: 'Synthetische Mikrodaten – nicht umgesetzt.',
    badgeLabel: 'Ausblick',
    badgeTone: 'neutral',
    selectable: false,
  },
];

export function Home() {
  const { tenant, run, data, modes, setMode } = useAppState();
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
          <p className="hero__eyebrow">Demo</p>
          <h1 className="hero__title">
            Survey-BI <span className="hero__accent">Prototyp einer Datenplattform</span>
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
      <Card data-tour="home.arch">
        <ArchitectureDiagram
          href={href}
          sourcesA={[...DEFAULT_SOURCES_A, ...demoIn('a')]}
          sourcesB={[...DEFAULT_SOURCES_B, ...demoIn('b')]}
        />
      </Card>

      <div data-tour="home.tenant">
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
      <div
        data-tour="home.modes"
        className="grid grid--3"
        role="group"
        aria-label="Verknüpfungsmodi"
      >
        {MODE_CARDS.map((card) => {
          const isSelectable = card.selectable && modes.includes(card.id);
          const isActive = isSelectable && run.config.mode === card.id;
          const content = (
            <>
              <span className="mode-card__header">
                <span className="mode-card__title">{card.title}</span>
                <Badge tone={card.badgeTone} dot={card.badgeDot}>
                  {card.badgeLabel}
                </Badge>
              </span>
              <span className="mode-card__desc">{card.description}</span>
              <span className="mode-card__footer">
                {isActive ? (
                  <Badge tone="accent" dot>
                    Aktiv
                  </Badge>
                ) : isSelectable ? (
                  <span className="mode-card__action">Modus wählen</span>
                ) : (
                  <span className="mode-card__unavailable">Nicht wählbar</span>
                )}
              </span>
            </>
          );

          if (!isSelectable) {
            return (
              <article key={card.id} className="mode-card mode-card--disabled">
                {content}
              </article>
            );
          }

          return (
            <button
              key={card.id}
              type="button"
              className={`mode-card mode-card--selectable${isActive ? ' mode-card--active' : ''}`}
              aria-pressed={isActive}
              onClick={() => setMode(card.id)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
