import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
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
export function ZoneHeader({
  zone,
  lead,
  aside,
}: {
  zone: ZoneId;
  lead: ReactNode;
  aside?: ReactNode;
}) {
  const z = ZONES[zone];
  return (
    <PageHeader
      zone={zone}
      eyebrow={`Zone ${z.letter} · ${z.role}`}
      eyebrowIcon="users"
      title={z.title}
      lead={lead}
      aside={aside}
    />
  );
}

/** Explicitly shows what the role can NOT see. */
export function NotVisible({ items, zone }: { items: string[]; zone: ZoneId }) {
  return (
    <Card
      className="not-visible"
      title={
        <span className="row">
          <Icon name="eyeOff" size={18} /> Diese Rolle sieht nicht
        </span>
      }
      aria-label={`Zone ${ZONES[zone].letter}: nicht sichtbar`}
    >
      <ul data-tour="zone.notVisible" className="list-plain not-visible__list">
        {items.map((i) => (
          <li key={i}>
            <span className="not-visible__label">
              <Icon name="lock" size={16} />
              {i}
            </span>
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

export interface CellRef {
  row: string;
  col: string;
}

/** Makes the cells operable; the owner holds the state, so several tables can share it. */
export interface HeatSelection {
  /** Highlighted cell, either pinned or previewed. */
  active: CellRef | null;
  pinned: CellRef | null;
  onHover: (cell: CellRef | null) => void;
  onFocus: (cell: CellRef | null) => void;
  onToggle: (cell: CellRef) => void;
}

const isSame = (a: CellRef | null | undefined, b: CellRef) => a?.row === b.row && a.col === b.col;

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function moveFocus(e: KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
  const step = ARROWS[e.key];
  if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
  // Keep the arrows away from page scrolling and the tour's global shortcuts.
  e.preventDefault();
  e.stopPropagation();
  e.currentTarget
    .closest('table')
    ?.querySelector<HTMLButtonElement>(`[data-cell="${row + step[0]}:${col + step[1]}"]`)
    ?.focus();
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
  selection?: HeatSelection;
}

export function HeatTable({
  rows,
  cols,
  cells,
  caption,
  rowLabel,
  domain = [2.4, 4.6],
  showValues = true,
  selection,
}: HeatTableProps) {
  const find = (r: string, c: string) => cells.find((x) => x.row === r && x.col === c);
  return (
    <div className="heat-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="heat" onPointerLeave={selection && (() => selection.onHover(null))}>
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
          {rows.map((r, ri) => (
            <tr key={r}>
              <th scope="row">{r}</th>
              {cols.map((c, ci) => {
                const cell = find(r, c);
                if (!cell) return <td key={c}>–</td>;
                const published = cell.status === 'published';
                const t =
                  !published || cell.mean == null
                    ? 0
                    : Math.max(0, Math.min(1, (cell.mean - domain[0]) / (domain[1] - domain[0])));
                const values = `Mittelwert ${fmtNum(cell.mean)}, n = ${fmtInt(cell.n)}`;
                const suppression =
                  cell.status === 'primary' ? 'primär unterdrückt' : 'sekundär unterdrückt';
                const content = published ? (
                  <>
                    {showValues && <span className="heat__v">{fmtNum(cell.mean)}</span>}
                    <span className="heat__n">n = {fmtInt(cell.n)}</span>
                  </>
                ) : (
                  <>
                    <span className="heat__v">{cell.status === 'primary' ? '✕' : '◇'}</span>
                    <span className="heat__n">
                      {cell.status === 'primary' ? 'primär' : 'sekundär'}
                    </span>
                  </>
                );
                const ref = { row: r, col: c };
                const pinned = isSame(selection?.pinned, ref);
                const className = [
                  published ? t > 0.62 && 'is-strong' : `is-suppressed is-${cell.status}`,
                  selection && 'is-interactive',
                  isSame(selection?.active, ref) && 'is-active',
                  pinned && 'is-pinned',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <td
                    key={c}
                    style={published ? ({ '--heat': t } as CSSProperties) : undefined}
                    className={className || undefined}
                    title={
                      selection ? undefined : published ? `${r} × ${c}: ${values}` : suppression
                    }
                    // Touch has no hover; a tap goes straight to the click handler.
                    onPointerEnter={
                      selection && ((e) => e.pointerType !== 'touch' && selection.onHover(ref))
                    }
                  >
                    {selection ? (
                      <button
                        type="button"
                        className="heat__btn"
                        data-cell={`${ri}:${ci}`}
                        aria-pressed={pinned}
                        aria-label={`${r} × ${c}: ${published ? values : suppression}`}
                        onClick={() => selection.onToggle(ref)}
                        onFocus={() => selection.onFocus(ref)}
                        onBlur={() => selection.onFocus(null)}
                        onKeyDown={(e) => moveFocus(e, ri, ci)}
                      >
                        {content}
                      </button>
                    ) : (
                      content
                    )}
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
        <i className="heat-scale" aria-hidden="true" /> Mittelwert
      </li>
      <li>
        <i
          className="swatch swatch--hatch"
          style={{ boxShadow: 'inset 0 0 0 2px var(--color-danger)' }}
        />{' '}
        ✕ primär (n &lt; k)
      </li>
      {withSecondary && (
        <li>
          <i
            className="swatch swatch--hatch"
            style={{ boxShadow: 'inset 0 0 0 2px var(--color-warning)' }}
          />{' '}
          ◇ sekundär
        </li>
      )}
    </ul>
  );
}
