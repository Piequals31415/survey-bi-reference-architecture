import type { CSSProperties, ReactNode } from 'react';
import { Card, Icon, type IconName } from '../design/components';
import type { ZoneId } from '../app/routes';
import { ZONES } from '../app/routes';
import { fmtInt, fmtNum } from '../lib/format';

interface PageHeaderProps {
  eyebrow?: ReactNode;
  eyebrowIcon?: IconName;
  title: ReactNode;
  lead?: ReactNode;
  zone?: ZoneId;
  aside?: ReactNode;
}

export function PageHeader({ eyebrow, eyebrowIcon, title, lead, zone, aside }: PageHeaderProps) {
  const style = zone ? ({ '--eyebrow': `var(--zone-${zone})` } as CSSProperties) : undefined;
  return (
    <header className="page-header" style={style}>
      <div>
        {eyebrow && (
          <p className="page-header__eyebrow">
            {eyebrowIcon && <Icon name={eyebrowIcon} size={18} />}
            {eyebrow}
          </p>
        )}
        <h1>{title}</h1>
        {lead && <p className="page-header__lead">{lead}</p>}
      </div>
      {aside}
    </header>
  );
}

/** Zone page header with role and purpose from ARCHITEKTUR.md §9.1. */
export function ZoneHeader({ zone, lead }: { zone: ZoneId; lead: ReactNode }) {
  const z = ZONES[zone];
  return (
    <PageHeader
      zone={zone}
      eyebrow={`Zone ${z.letter} · Rolle: ${z.role}`}
      eyebrowIcon="users"
      title={z.title}
      lead={lead}
    />
  );
}

/** Explicitly shows what the role can NOT see. */
export function NotVisible({
  items,
  zone,
}: {
  items: { label: string; why: string }[];
  zone: ZoneId;
}) {
  return (
    <Card
      className="not-visible"
      title={
        <span className="row">
          <Icon name="eyeOff" size={18} /> Diese Rolle sieht nicht
        </span>
      }
      subtitle={`Durch Zonenmodell und Datenbankrollen ausgeschlossen – nicht bloß ausgeblendet (Zone ${ZONES[zone].letter}).`}
    >
      <ul className="list-plain not-visible__list">
        {items.map((i) => (
          <li key={i.label}>
            <span className="not-visible__label">
              <Icon name="lock" size={16} />
              {i.label}
            </span>
            <span className="text-2">{i.why}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export interface HeatCell {
  row: string;
  col: string;
  n: number | null;
  mean: number | null;
  status: 'published' | 'primary' | 'secondary';
}

interface HeatTableProps {
  rows: string[];
  cols: string[];
  cells: HeatCell[];
  caption: string;
  rowLabel: string;
  /** Domain of the mean used for the color intensity. */
  domain?: [number, number];
  showValues?: boolean;
}

export function HeatTable({
  rows,
  cols,
  cells,
  caption,
  rowLabel,
  domain = [2.4, 4.6],
  showValues = true,
}: HeatTableProps) {
  const find = (r: string, c: string) => cells.find((x) => x.row === r && x.col === c);
  return (
    <div className="heat-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="heat">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" style={{ textAlign: 'start' }}>
              {rowLabel}
            </th>
            {cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row">{r}</th>
              {cols.map((c) => {
                const cell = find(r, c);
                if (!cell) return <td key={c}>–</td>;
                if (cell.status !== 'published') {
                  const label =
                    cell.status === 'primary' ? 'primär unterdrückt' : 'sekundär unterdrückt';
                  return (
                    <td key={c} className={`is-suppressed is-${cell.status}`} title={label}>
                      <span className="heat__v">{cell.status === 'primary' ? '✕' : '◇'}</span>
                      <span className="heat__n">
                        {cell.status === 'primary' ? 'primär' : 'sekundär'}
                      </span>
                    </td>
                  );
                }
                const t =
                  cell.mean == null
                    ? 0
                    : Math.max(0, Math.min(1, (cell.mean - domain[0]) / (domain[1] - domain[0])));
                return (
                  <td
                    key={c}
                    style={{ '--heat': t } as CSSProperties}
                    className={t > 0.62 ? 'is-strong' : undefined}
                    title={`${r} × ${c}: Mittelwert ${fmtNum(cell.mean)}, n = ${fmtInt(cell.n)}`}
                  >
                    {showValues && <span className="heat__v">{fmtNum(cell.mean)}</span>}
                    <span className="heat__n">n = {fmtInt(cell.n)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HeatLegend({ withSecondary = true }: { withSecondary?: boolean }) {
  return (
    <ul className="legend heat-legend">
      <li>
        <i className="heat-scale" aria-hidden="true" /> Mittelwert (niedrig → hoch)
      </li>
      <li>
        <i
          className="swatch swatch--hatch"
          style={{ boxShadow: 'inset 0 0 0 2px var(--color-danger)' }}
        />{' '}
        ✕ primär unterdrückt (n &lt; k)
      </li>
      {withSecondary && (
        <li>
          <i
            className="swatch swatch--hatch"
            style={{ boxShadow: 'inset 0 0 0 2px var(--color-warning)' }}
          />{' '}
          ◇ sekundär unterdrückt (Schutz vor Rückrechnung)
        </li>
      )}
    </ul>
  );
}
