import { Icon, type IconName } from '../design/components';
import { ZONES, type ZoneId } from '../app/routes';

interface ZoneMapProps {
  href: (path: string) => string;
  /** Highlights a zone, e.g. on the zone's own page. */
  current?: ZoneId;
  compact?: boolean;
}

const CONTENT: Record<ZoneId, { icon: IconName; items: string[] }> = {
  a: { icon: 'building', items: ['CRM', 'ERP / Transaktionen', 'Touchpoints'] },
  b: {
    icon: 'clipboard',
    items: ['Befragungsplattform', 'Antworten + Paradaten', 'Einwilligungen'],
  },
  c: {
    icon: 'shield',
    items: ['Consent-Gate', 'Linkage (M1 / M2)', 'Imputation · Gewichtung', 'Privacy Gate'],
  },
  d: {
    icon: 'chart',
    items: ['Data Mart (Sternschema)', 'Semantic Layer', 'Dashboards mit Konfidenzintervallen'],
  },
};

function Zone({ id, href, current }: { id: ZoneId; href: ZoneMapProps['href']; current?: ZoneId }) {
  const z = ZONES[id];
  const c = CONTENT[id];
  return (
    <a
      href={href(`/zone/${id}`)}
      className={`zmap__zone zmap__zone--${id}`}
      aria-current={current === id ? 'page' : undefined}
      aria-label={`Zone ${z.letter}: ${z.title}. Rollenansicht ${z.role} öffnen`}
    >
      <span className="zmap__head">
        <span className="zmap__letter">{z.letter}</span>
        <span>
          <span className="zmap__title">{z.title}</span>
          <span className="zmap__role">{z.role}</span>
        </span>
        <Icon name={c.icon} className="zmap__icon" />
      </span>
      <span className="zmap__items">
        {c.items.map((i) => (
          <span key={i} className="zmap__item">
            {i}
          </span>
        ))}
      </span>
      <span className="zmap__cta">
        Ansicht öffnen <Icon name="arrowRight" size={16} />
      </span>
    </a>
  );
}

function Flow({ label, className = '' }: { label: string; className?: string }) {
  return (
    <span className={`zmap__flow ${className}`}>
      <span className="zmap__flow-label">{label}</span>
      <svg viewBox="0 0 48 12" aria-hidden="true" className="zmap__arrow">
        <path
          d="M0 6h44M38 1l6 5-6 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Interactive zone model (ARCHITEKTUR.md §5). Every zone links to its role view. */
export function ZoneMap({ href, current, compact }: ZoneMapProps) {
  return (
    <figure
      className={`zmap${compact ? ' zmap--compact' : ''}`}
      aria-label="Zonenmodell der Referenzarchitektur"
    >
      <div className="zmap__grid">
        <div className="zmap__sources">
          <Zone id="a" href={href} current={current} />
          <Zone id="b" href={href} current={current} />
        </div>
        <div className="zmap__link">
          <Flow label="nur pseudonymisiert" />
        </div>
        <Zone id="c" href={href} current={current} />
        <div className="zmap__link">
          <Flow label="nur Aggregate" className="zmap__flow--gate" />
        </div>
        <Zone id="d" href={href} current={current} />
      </div>
      <div className="zmap__rules">
        <span className="zmap__rule zmap__rule--no">
          <Icon name="x" size={16} /> Kein Rückfluss auf Personenebene von D nach A (Trennungsgebot)
        </span>
        <span className="zmap__rule">
          <Icon name="log" size={16} /> Governance: Konfiguration · Codebuch · Lineage & Audit-Log ·
          Löschfristen
        </span>
      </div>
    </figure>
  );
}
