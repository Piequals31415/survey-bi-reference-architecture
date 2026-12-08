import { Badge, Callout, Card, KpiTile, Switch } from '../design/components';
import { useEffect, useState } from 'react';
import { useAppState } from '../app/state';
import type { Run } from '../data/types';
import { fmtInt, fmtNum, fmtPct } from '../lib/format';
import { HeatLegend, HeatTable, PageHeader, type CellRef, type HeatSelection } from './shared';

const SUPPRESSION = {
  primary: 'primär unterdrückt (n < k)',
  secondary: 'sekundär unterdrückt (Schutz vor Rückrechnung)',
};

/** Before/after summary of one cell; also the touch replacement for a tooltip. */
function CellComparison({
  gate,
  cell,
  pinned,
}: {
  gate: Run['gate'];
  cell: CellRef | null;
  pinned: boolean;
}) {
  const match = (c: CellRef) => c.row === cell?.row && c.col === cell.col;
  const before = gate.before.find(match);
  const after = gate.after.find(match);
  return (
    <div className="gate-detail" role="status" aria-label="Zellenvergleich">
      {cell && before && after ? (
        <>
          <p className="gate-detail__segment">
            <strong>
              {cell.row} × {cell.col}
            </strong>
            {pinned && <span className="text-2">fixiert · erneut wählen oder Esc zum Lösen</span>}
          </p>
          <dl>
            <div>
              <dt>Vorher</dt>
              <dd>
                Mittelwert {fmtNum(before.mean)}, n = {fmtInt(before.n)}
              </dd>
            </div>
            <div>
              <dt>Nachher</dt>
              <dd>
                {after.status === 'published'
                  ? `freigegeben: Mittelwert ${fmtNum(after.mean)}, n = ${fmtInt(after.n)}`
                  : SUPPRESSION[after.status]}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="text-2">
          Zelle überfahren oder antippen, um Vorher und Nachher zu vergleichen.
        </p>
      )}
    </div>
  );
}

export function Gate() {
  const { run, ks, setK } = useAppState();
  const g = run.gate;
  const [showMeans, setShowMeans] = useState(true);
  const [pinnedChoice, setPinned] = useState<CellRef | null>(null);
  const [hovered, setHovered] = useState<CellRef | null>(null);
  const [focused, setFocused] = useState<CellRef | null>(null);
  // Switching the tenant changes the categories; ignore cells that no longer exist.
  const known = (c: CellRef | null) =>
    c && g.rows.includes(c.row) && g.cols.includes(c.col) ? c : null;
  const pinned = known(pinnedChoice);
  const active = pinned ?? known(hovered) ?? known(focused);
  const selection: HeatSelection = {
    active,
    pinned,
    onHover: setHovered,
    onFocus: setFocused,
    onToggle: (cell) => {
      if (pinned?.row !== cell.row || pinned.col !== cell.col) return setPinned(cell);
      // Unpinning also drops the preview, otherwise the cell would stay highlighted.
      setPinned(null);
      setHovered(null);
      setFocused(null);
    },
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPinned(null);
      setHovered(null);
      setFocused(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const primary = g.after.filter((c) => c.status === 'primary').length;
  const secondary = g.after.filter((c) => c.status === 'secondary').length;
  const affected = g.before
    .filter((c) => g.after.find((a) => a.row === c.row && a.col === c.col)?.status !== 'published')
    .reduce((s, c) => s + c.n, 0);
  const total = g.before.reduce((s, c) => s + c.n, 0);
  const rowLabel = g.quasiIdentifiers[0];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Stufe 7 · Statistische Geheimhaltung"
        eyebrowIcon="filter"
        title="Privacy Gate"
        lead="Einziger Ausgang aus Zone C."
      />

      <Callout tone="warning" title="Synthetisches Beispiel">
        <p>„Vor dem Gate“ sieht nur der Treuhänder.</p>
      </Callout>

      <div data-tour="gate.kpis" className="grid grid--kpi">
        <KpiTile
          label="Schwellenwert"
          value={`k = ${g.k}`}
          icon="filter"
          tone="accent"
          detail={g.quasiIdentifiers.join(' × ')}
        />
        <KpiTile
          label="Primär unterdrückt"
          value={primary}
          icon="x"
          tone="danger"
          detail={`Zellen mit n < ${g.k}`}
        />
        <KpiTile label="Sekundär unterdrückt" value={secondary} icon="lock" tone="warning" />
        <KpiTile
          label="Betroffene Fälle"
          value={fmtPct(affected / total)}
          icon="users"
          meter={affected / total}
          detail={`${fmtInt(affected)} von ${fmtInt(total)}`}
        />
      </div>

      <div data-tour="gate.compare" className="row gate-controls">
        <span className="field__label">k ausprobieren:</span>
        {ks.map((k) => (
          <button
            key={k}
            type="button"
            className={`btn btn--sm ${k === g.k ? 'btn--primary' : 'btn--secondary'}`}
            aria-pressed={k === g.k}
            onClick={() => setK(k)}
          >
            k = {k}
          </button>
        ))}
        <span className="gate-controls__switch">
          <Switch checked={showMeans} onChange={setShowMeans} label="Mittelwerte anzeigen" />
        </span>
      </div>

      <div className="gate-sync">
        <div className="grid grid--2 gate-compare">
          <Card
            title="Vor dem Gate"
            subtitle="nur Zone C"
            actions={<Badge tone="warning">intern</Badge>}
            accent="c"
          >
            <HeatTable
              rows={g.rows}
              cols={g.cols}
              rowLabel={rowLabel}
              showValues={showMeans}
              caption="Tabelle vor dem Privacy Gate"
              cells={g.before.map((c) => ({ ...c, status: 'published' as const }))}
              selection={selection}
            />
          </Card>
          <Card
            title="Nach dem Gate"
            subtitle="an Zone D"
            actions={
              <Badge tone="success" dot>
                freigegeben
              </Badge>
            }
            accent="d"
          >
            <HeatTable
              rows={g.rows}
              cols={g.cols}
              rowLabel={rowLabel}
              showValues={showMeans}
              caption="Tabelle nach dem Privacy Gate"
              cells={g.after}
              selection={selection}
            />
            <HeatLegend />
          </Card>
        </div>
        <CellComparison gate={g} cell={active} pinned={pinned != null} />
      </div>
    </div>
  );
}
