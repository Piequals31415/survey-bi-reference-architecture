import type { ReactNode } from 'react';
import { ZONES, type ZoneId } from '../app/routes';
import { useIsMobile } from '../lib/useMediaQuery';

/** Shape per component type: storage, SaaS/events, survey form, response sheets, consent. */
export type SourceKind = 'db' | 'cloud' | 'form' | 'sheets' | 'consent';

export interface ArchSource {
  id: string;
  label: string;
  kind: SourceKind;
  /** Connected in the demo connector (#31/#32): drawn dashed with a "Demo" tag. */
  demo?: boolean;
}

export const DEFAULT_SOURCES_A: ArchSource[] = [
  { id: 'crm', label: 'CRM', kind: 'db' },
  { id: 'erp', label: 'ERP', kind: 'db' },
  { id: 'touchpoints', label: 'Touchpoints', kind: 'cloud' },
];

export const DEFAULT_SOURCES_B: ArchSource[] = [
  { id: 'survey', label: 'Befragung', kind: 'form' },
  { id: 'responses', label: 'Antworten', kind: 'sheets' },
  { id: 'consent', label: 'Einwilligungen', kind: 'consent' },
];

interface Props {
  href: (path: string) => string;
  sourcesA?: ArchSource[];
  sourcesB?: ArchSource[];
}

// Geometry in viewBox units (1200 × 600).
const LANES: Record<ZoneId, { x: number; y: number; w: number; h: number }> = {
  a: { x: 16, y: 16, w: 400, h: 268 },
  b: { x: 16, y: 316, w: 400, h: 268 },
  c: { x: 480, y: 16, w: 360, h: 568 },
  d: { x: 904, y: 16, w: 280, h: 568 },
};

const hexPoints = (r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

function Shape({ kind }: { kind: SourceKind }) {
  switch (kind) {
    case 'db':
      return (
        <g className="arch__shape">
          <path d="M-26 -18v36a26 8 0 0 0 52 0v-36" />
          <ellipse cx="0" cy="-18" rx="26" ry="8" className="arch__shape-top" />
          <path d="M-26 0a26 8 0 0 0 52 0" className="arch__shape-line" />
        </g>
      );
    case 'cloud':
      return (
        <g className="arch__shape">
          <path d="M-20 16h40a14 14 0 0 0 2-27.8A18 18 0 0 0-14-14 15 15 0 0 0-20 16z" />
          <path d="M-8 4h16M-4 -4h8" className="arch__shape-line" />
        </g>
      );
    case 'form':
      return (
        <g className="arch__shape">
          <path d="M-20-26h28l12 12v40h-40z" />
          <path d="M8-26v12h12" className="arch__shape-line" />
          <rect x="-12" y="-8" width="6" height="6" rx="1" className="arch__shape-line" />
          <rect x="-12" y="6" width="6" height="6" rx="1" className="arch__shape-line" />
          <path d="M-1-5h13M-1 9h13" className="arch__shape-line" />
        </g>
      );
    case 'sheets':
      return (
        <g className="arch__shape">
          <rect x="-12" y="-28" width="34" height="42" rx="3" className="arch__shape-back" />
          <rect x="-17" y="-22" width="34" height="42" rx="3" className="arch__shape-back" />
          <rect x="-22" y="-16" width="34" height="42" rx="3" />
          <path d="M-15-6h20M-15 2h20M-15 10h12" className="arch__shape-line" />
        </g>
      );
    case 'consent':
      return (
        <g className="arch__shape">
          <path d="M-20-26h40v52h-40z" />
          <path d="M-12-14h24M-12-6h24M-12 2h12" className="arch__shape-line" />
          <circle cx="14" cy="18" r="11" className="arch__shape-badge" />
          <path d="M9 18l4 4 6-7" className="arch__shape-check" />
        </g>
      );
  }
}

function Lane({
  id,
  href,
  children,
  targets,
}: {
  id: ZoneId;
  href: Props['href'];
  children?: ReactNode;
  /** Individually linked blocks, rendered as siblings of the zone link (links must not nest). */
  targets?: ReactNode;
}) {
  const l = LANES[id];
  const z = ZONES[id];
  return (
    <g className={`arch__lane arch__lane--${id}`}>
      <a
        href={href(`/zone/${id}`)}
        className="arch__lane-link"
        aria-label={`Zone ${z.letter}: ${z.title}. Ansicht öffnen`}
      >
        <rect x={l.x} y={l.y} width={l.w} height={l.h} rx="14" className="arch__lane-bg" />
        <rect x={l.x + 16} y={l.y + 16} width="28" height="28" rx="7" className="arch__badge" />
        <text x={l.x + 30} y={l.y + 35} className="arch__badge-text" textAnchor="middle">
          {z.letter}
        </text>
        <text
          x={l.x + 54}
          y={z.role === z.title ? l.y + 35 : l.y + 29}
          className="arch__lane-title"
        >
          {z.title}
        </text>
        {z.role !== z.title && (
          <text x={l.x + 54} y={l.y + 44} className="arch__lane-role">
            {z.role}
          </text>
        )}
        {children}
      </a>
      {targets}
    </g>
  );
}

/** Processing steps of zone C and the Zone C tab each one opens (#51, tab parameter from #52). */
export const STAGES_C = [
  { label: 'Consent-Gate', tab: 'consent' },
  { label: 'Linkage', tab: 'linkage' },
  { label: 'Imputation', tab: 'methods' },
  { label: 'Gewichtung', tab: 'methods' },
] as const;

const stageHref = (href: Props['href'], tab: string) => href(`/zone/c?tab=${tab}`);
const stageLabel = (label: string) => `${label}: Reiter in Zone C öffnen`;
const GATE_LABEL = 'Privacy Gate: Ansicht öffnen';

/** Lays out source shapes in a grid inside a lane. */
function Sources({ zone, items }: { zone: 'a' | 'b'; items: ArchSource[] }) {
  const l = LANES[zone];
  // Up to 3 columns; from 7 sources on 4, so that at most two rows are needed.
  const cols = Math.max(1, Math.min(items.length, items.length > 6 ? 4 : 3));
  const rows = Math.ceil(items.length / cols);
  const top = l.y + 64;
  const cellW = (l.w - 32) / cols;
  const cellH = (l.h - 64 - 12) / rows;
  const scale = rows === 1 ? 1.3 : 0.8;
  return (
    <g>
      {items.map((s, i) => {
        const cx = l.x + 16 + cellW * (i % cols) + cellW / 2;
        const cy = top + cellH * Math.floor(i / cols) + cellH / 2;
        return (
          <g key={s.id} className={`arch__source${s.demo ? ' arch__source--demo' : ''}`}>
            <g transform={`translate(${cx} ${cy - 12 * scale}) scale(${scale})`}>
              <Shape kind={s.kind} />
            </g>
            <text x={cx} y={cy + 40 * scale} textAnchor="middle" className="arch__label">
              {s.label}
            </text>
            {s.demo && (
              <g transform={`translate(${cx + 22 * scale} ${cy - 40 * scale})`}>
                <rect x="-2" y="-9" width="34" height="14" rx="7" className="arch__demo-tag" />
                <text x="15" y="2" textAnchor="middle" className="arch__demo-text">
                  Demo
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Hex({
  x,
  y,
  label,
  icon,
  to,
}: {
  x: number;
  y: number;
  label: string;
  icon: ReactNode;
  to: string;
}) {
  return (
    <a href={to} className="arch__target" aria-label={stageLabel(label)}>
      <g className="arch__hex" transform={`translate(${x} ${y})`}>
        <polygon points={hexPoints(36)} />
        <g className="arch__hex-icon">{icon}</g>
        <text y="56" textAnchor="middle" className="arch__label">
          {label}
        </text>
      </g>
    </a>
  );
}

function Pipe({ d, zone }: { d: string; zone: ZoneId }) {
  return (
    <g className={`arch__pipe arch__pipe--${zone}`}>
      <path d={d} className="arch__pipe-tube" />
      <path d={d} className="arch__pipe-flow" />
    </g>
  );
}

/**
 * Architecture of the platform on the home page: every component type has its own shape
 * (cylinders for storage, hexagons for processing, a funnel for the Privacy Gate) and the
 * data flow is drawn as pipes. Each zone links to its role view; the processing steps link to
 * their Zone C tab and the Privacy Gate to its own view (#51).
 */
export function ArchitectureDiagram({
  href,
  sourcesA = DEFAULT_SOURCES_A,
  sourcesB = DEFAULT_SOURCES_B,
}: Props) {
  const mobile = useIsMobile();
  if (mobile) return <ArchitectureStack href={href} sourcesA={sourcesA} sourcesB={sourcesB} />;
  return (
    <figure className="arch" aria-label="Architektur der Datenplattform">
      <div className="arch__scroll" role="region" aria-label="Architekturdiagramm" tabIndex={0}>
        <svg viewBox="0 0 1200 600" className="arch__svg">
          <Lane id="a" href={href}>
            <Sources zone="a" items={sourcesA} />
          </Lane>
          <Lane id="b" href={href}>
            <Sources zone="b" items={sourcesB} />
          </Lane>

          <Lane
            id="c"
            href={href}
            targets={
              <>
                <Hex
                  x={580}
                  y={190}
                  label="Consent-Gate"
                  to={stageHref(href, 'consent')}
                  icon={<path d="M-10 0l6 6 12-13" />}
                />
                <Hex
                  x={710}
                  y={190}
                  label="Linkage"
                  to={stageHref(href, 'linkage')}
                  icon={
                    <path d="M-3 3a6 6 0 0 0 8.5 0l4.5-4.5a6 6 0 0 0-8.5-8.5l-1.5 1.5M3-3a6 6 0 0 0-8.5 0L-10 1.5a6 6 0 0 0 8.5 8.5l1.5-1.5" />
                  }
                />
                <Hex
                  x={580}
                  y={360}
                  label="Imputation"
                  to={stageHref(href, 'methods')}
                  icon={
                    <path d="M-11-6h6v6h-6zM-3-6h6v6h-6zM5-6h6v6h-6zM-11 2h6v6h-6zM5 2h6v6h-6z" />
                  }
                />
                <Hex
                  x={710}
                  y={360}
                  label="Gewichtung"
                  to={stageHref(href, 'methods')}
                  icon={<path d="M0-11v22M-11-4h22M-11-4l-4 8h8zM11-4l-4 8h8z" />}
                />
                <a href={href('/gate')} className="arch__target" aria-label={GATE_LABEL}>
                  <g className="arch__gate" transform="translate(795 300)">
                    {/* Transparent hit area so the label and the funnel form one target. */}
                    <rect x="-46" y="-62" width="92" height="104" className="arch__hit" />
                    <path d="M-30-34L6-10H30V10H6L-30 34Z" />
                    <text y="-46" textAnchor="middle" className="arch__label arch__label--strong">
                      Privacy Gate
                    </text>
                  </g>
                </a>
              </>
            }
          >
            <g className="arch__links">
              <path d="M616 190H674" />
              <path d="M690 222L600 328" />
              <path d="M616 360H674" />
              <path d="M746 352L770 318" />
            </g>
            <text x="660" y="540" textAnchor="middle" className="arch__note">
              Audit-Log · Lineage · Löschfristen
            </text>
          </Lane>

          <Lane id="d" href={href}>
            <g className="arch__links">
              <path d="M1044 256V292" />
              <path d="M1044 374V426" />
            </g>
            <g className="arch__out arch__cube" transform="translate(1044 190)">
              <path d="M0-30L28-16V16L0 30-28 16V-16Z" />
              <path d="M-28-16L0-2 28-16M0-2V30" className="arch__shape-line" />
              <text y="58" textAnchor="middle" className="arch__label">
                Data Mart
              </text>
            </g>
            <g className="arch__out arch__layers" transform="translate(1044 320)">
              <path d="M-30 8L0 22 30 8 0-6Z" className="arch__shape-back" />
              <path d="M-30 0L0 14 30 0 0-14Z" className="arch__shape-back" />
              <path d="M-30-8L0 6 30-8 0-22Z" />
              <text y="46" textAnchor="middle" className="arch__label">
                Semantic Layer
              </text>
            </g>
            <g className="arch__out arch__screen" transform="translate(1044 460)">
              <rect x="-34" y="-28" width="68" height="44" rx="5" />
              <path d="M-20 8V-2M-8 8V-14M4 8V-6M16 8V-18" className="arch__bars" />
              <path d="M-10 26H10M0 16V26" className="arch__shape-line" />
              <text y="50" textAnchor="middle" className="arch__label">
                Dashboards
              </text>
            </g>
          </Lane>

          {/* Pipes on top of the lanes, from lane edge into the first component. */}
          <Pipe zone="a" d="M416 150H424C470 150 480 190 544 190" />
          <Pipe zone="b" d="M416 450H424C446 450 450 430 450 405V245C450 210 480 190 544 190" />
          <Pipe zone="c" d="M826 300H930C975 300 975 190 1016 190" />

          {/* Flow labels and the blocked way back. */}
          <text x="472" y="318" className="arch__flow-label" transform="rotate(-90 472 318)">
            pseudonymisiert
          </text>
          <text x="872" y="284" textAnchor="middle" className="arch__flow-label">
            Aggregate
          </text>
          <g className="arch__noreturn">
            <path d="M902 346H842" />
            <path d="M866 340l12 12M878 340l-12 12" className="arch__noreturn-x" />
            <text x="872" y="372" textAnchor="middle">
              kein Rückfluss
            </text>
          </g>
        </svg>
      </div>
      <figcaption className="arch__legend">
        <span>
          <i className="arch__key arch__key--db" /> Speicher
        </span>
        <span>
          <i className="arch__key arch__key--hex" /> Verarbeitung
        </span>
        <span>
          <i className="arch__key arch__key--gate" /> Filter
        </span>
        <span>
          <i className="arch__key arch__key--flow" /> Datenfluss
        </span>
      </figcaption>
    </figure>
  );
}

const OUT_D = ['Data Mart', 'Semantic Layer', 'Dashboards'];

/** Phone version (#45): the zones stacked vertically, flow from top to bottom. */
function ArchitectureStack({ href, sourcesA, sourcesB }: Required<Props>) {
  // The zone link covers the whole card via a stretched ::after; linked chips sit above it as
  // sibling links, so no link is nested inside another.
  const zone = (id: ZoneId, items: ReactNode) => {
    const z = ZONES[id];
    return (
      <div className={`arch-stack__zone arch-stack__zone--${id}`}>
        <a
          href={href(`/zone/${id}`)}
          className="arch-stack__head"
          aria-label={`Zone ${z.letter}: ${z.title}. Ansicht öffnen`}
        >
          <span className="arch-stack__badge">{z.letter}</span>
          <span>
            <span className="arch-stack__title">{z.title}</span>
            {z.role !== z.title && <span className="arch-stack__role">{z.role}</span>}
          </span>
        </a>
        <span className="arch-stack__items">{items}</span>
      </div>
    );
  };
  const chips = (list: ArchSource[]) =>
    list.map((s) => (
      <span key={s.id} className={`arch-stack__chip${s.demo ? ' arch__source--demo' : ''}`}>
        {s.label}
        {s.demo && <span className="arch-stack__demo">Demo</span>}
      </span>
    ));
  const plain = (list: string[]) =>
    list.map((l) => (
      <span key={l} className="arch-stack__chip">
        {l}
      </span>
    ));
  return (
    <figure className="arch arch-stack" aria-label="Architektur der Datenplattform">
      {zone('a', chips(sourcesA))}
      {zone('b', chips(sourcesB))}
      <p className="arch-stack__flow">↓ pseudonymisiert</p>
      {zone(
        'c',
        <>
          {STAGES_C.map((s) => (
            <a
              key={s.label}
              href={stageHref(href, s.tab)}
              className="arch-stack__chip arch-stack__chip--link"
              aria-label={stageLabel(s.label)}
            >
              {s.label}
            </a>
          ))}
          <a
            href={href('/gate')}
            className="arch-stack__chip arch-stack__chip--link arch-stack__chip--gate"
            aria-label={GATE_LABEL}
          >
            Privacy Gate
          </a>
        </>,
      )}
      <p className="arch-stack__flow">
        ↓ Aggregate <span className="arch-stack__noreturn">kein Rückfluss</span>
      </p>
      {zone('d', plain(OUT_D))}
    </figure>
  );
}
