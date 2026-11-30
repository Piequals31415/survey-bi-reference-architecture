import { useState } from 'react';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataTable,
  Icon,
  iconNames,
  KpiTile,
  SegmentedControl,
  Select,
  Switch,
  Tabs,
} from '../design/components';
import { PageHeader } from './shared';

const COLOR_GROUPS: { title: string; tokens: string[] }[] = [
  {
    title: 'Flächen und Text',
    tokens: ['bg', 'surface', 'surface-2', 'surface-3', 'border', 'text', 'text-2'],
  },
  {
    title: 'Akzent',
    tokens: ['accent', 'accent-hover', 'accent-subtle', 'violet', 'violet-subtle'],
  },
  {
    title: 'Status',
    tokens: ['success', 'success-subtle', 'warning', 'warning-subtle', 'danger', 'danger-subtle'],
  },
];
const ZONE_TOKENS = ['zone-a', 'zone-b', 'zone-c', 'zone-d', 'zone-g'];
const CHART_TOKENS = ['chart-1', 'chart-2', 'chart-3', 'chart-4'];
const SPACES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
const TYPE = [
  { token: '4xl', label: 'Display', weight: 700 },
  { token: '3xl', label: 'Überschrift 1', weight: 700 },
  { token: 'xl', label: 'Überschrift 2', weight: 600 },
  { token: 'lg', label: 'Überschrift 3 / Lead', weight: 600 },
  { token: 'md', label: 'Fließtext', weight: 400 },
  { token: 'sm', label: 'Sekundärtext, Tabellen', weight: 400 },
  { token: 'xs', label: 'Beschriftung', weight: 600 },
];

function Swatch({ token }: { token: string }) {
  return (
    <div className="swatch-card">
      <span className="swatch-card__chip" style={{ background: `var(--${token})` }} />
      <code>--{token}</code>
    </div>
  );
}

export function Design() {
  const [switchOn, setSwitchOn] = useState(true);
  const [seg, setSeg] = useState('M2');
  const [sel, setSel] = useState('a');

  return (
    <div className="page">
      <PageHeader
        eyebrow="Komponenten-Übersicht"
        eyebrowIcon="palette"
        title="Designsystem"
        lead="Eigene Umsetzung im Stil von Mozillas Acorn: Tokens als CSS-Variablen, 4-px-Raster, Radien 4/8 px, dezente Schatten und deutliche Fokusringe – in Hell und Dunkel."
      />

      <Card title="Farben" subtitle="Semantische Tokens; Werte wechseln mit dem Farbschema">
        <div className="stack">
          {COLOR_GROUPS.map((g) => (
            <div key={g.title}>
              <h4 className="token-heading">{g.title}</h4>
              <div className="swatches">
                {g.tokens.map((t) => (
                  <Swatch key={t} token={`color-${t}`} />
                ))}
              </div>
            </div>
          ))}
          <div className="grid grid--2">
            <div>
              <h4 className="token-heading">Vertrauenszonen</h4>
              <div className="swatches">
                {ZONE_TOKENS.map((t) => (
                  <Swatch key={t} token={t} />
                ))}
              </div>
            </div>
            <div>
              <h4 className="token-heading">Diagramme (feste Reihenfolge, CVD-geprüft)</h4>
              <div className="swatches">
                {CHART_TOKENS.map((t) => (
                  <Swatch key={t} token={t} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid--2">
        <Card
          title="Typografie"
          subtitle="Inter Variable, lokal gebündelt · Fallback Systemschrift"
        >
          <div className="stack">
            {TYPE.map((t) => (
              <div key={t.token} className="type-row">
                <code>--text-{t.token}</code>
                <span
                  style={{
                    fontSize: `var(--text-${t.token})`,
                    fontWeight: t.weight,
                    lineHeight: 1.2,
                  }}
                >
                  {t.label}
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Abstände, Radien, Schatten" subtitle="4-px-Raster">
          <div className="stack">
            {SPACES.map((s) => (
              <div key={s} className="space-row">
                <code>--space-{s}</code>
                <span className="space-row__bar" style={{ width: `var(--space-${s})` }} />
                <span className="text-2 num">{s * 4} px</span>
              </div>
            ))}
            <div className="row" style={{ gap: 'var(--space-4)', marginTop: 'var(--space-3)' }}>
              {['sm', 'md', 'lg'].map((r) => (
                <div
                  key={r}
                  className="radius-demo"
                  style={{ borderRadius: `var(--radius-${r})`, boxShadow: `var(--shadow-${r})` }}
                >
                  <code>radius-{r}</code>
                  <code>shadow-{r}</code>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card title="Buttons">
        <div className="row" style={{ gap: 'var(--space-3)' }}>
          <Button variant="primary" icon="check">
            Primär
          </Button>
          <Button variant="secondary">Sekundär</Button>
          <Button variant="ghost" icon="info">
            Geist
          </Button>
          <Button variant="primary" size="sm">
            Klein
          </Button>
          <Button variant="secondary" disabled>
            Deaktiviert
          </Button>
        </div>
      </Card>

      <div className="grid grid--2">
        <Card title="Eingaben">
          <div className="stack">
            <Select
              label="Auswahlfeld"
              value={sel}
              onChange={setSel}
              options={[
                { value: 'a', label: 'Zone A' },
                { value: 'b', label: 'Zone B' },
              ]}
            />
            <SegmentedControl
              label="Segmentierte Auswahl"
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'M1', label: 'M1' },
                { value: 'M2', label: 'M2' },
                { value: 'M3', label: 'M3' },
              ]}
            />
            <Switch
              checked={switchOn}
              onChange={setSwitchOn}
              label="Schalter"
              description="Mit Beschreibung, role=switch"
            />
          </div>
        </Card>
        <Card title="Badges und Status-Pills">
          <div className="stack">
            <div className="row">
              <Badge>Neutral</Badge>
              <Badge tone="accent">Akzent</Badge>
              <Badge tone="violet">Violett</Badge>
              <Badge tone="success">Erfolg</Badge>
              <Badge tone="warning">Warnung</Badge>
              <Badge tone="danger">Fehler</Badge>
            </div>
            <div className="row">
              <Badge tone="success" dot>
                ok
              </Badge>
              <Badge tone="warning" dot>
                in Bearbeitung
              </Badge>
              <Badge tone="danger" dot>
                blockiert
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid--2">
        <Callout tone="info" title="Hinweis">
          Informationen ohne Handlungsbedarf.
        </Callout>
        <Callout tone="success" title="Erfolg">
          Prüfung bestanden.
        </Callout>
        <Callout tone="warning" title="Warnung">
          Annahme mit Vorsicht interpretieren.
        </Callout>
        <Callout tone="danger" title="Verboten">
          Kein Rückfluss auf Personenebene.
        </Callout>
      </div>

      <div className="grid grid--kpi">
        <KpiTile
          label="Kennzahl"
          value="3,48"
          icon="chart"
          tone="accent"
          detail="95-%-KI 3,42 – 3,54"
        />
        <KpiTile
          label="Mit Meter"
          value="62,4 %"
          icon="link"
          tone="violet"
          meter={0.624}
          detail="Anteil"
        />
        <KpiTile label="Status" value="0" icon="shield" tone="success" detail="Offenlegungen" />
      </div>

      <Card title="Tabs und Tabelle">
        <Tabs
          label="Beispiel-Tabs"
          items={[
            {
              id: 't1',
              label: 'Tabelle',
              content: (
                <DataTable
                  caption="Beispieltabelle"
                  rows={[
                    { z: 'A', r: 'Unternehmen' },
                    { z: 'B', r: 'Marktforschung' },
                    { z: 'C', r: 'Treuhänder' },
                    { z: 'D', r: 'BI-Analyse' },
                  ]}
                  rowKey={(r) => r.z}
                  columns={[
                    { key: 'z', header: 'Zone', render: (r) => <strong>{r.z}</strong> },
                    { key: 'r', header: 'Rolle', render: (r) => r.r },
                  ]}
                />
              ),
            },
            {
              id: 't2',
              label: 'Zweiter Tab',
              content: <p className="text-2">Pfeiltasten, Pos1 und Ende wechseln den Tab.</p>,
            },
          ]}
        />
      </Card>

      <Card title="Icons" subtitle="Eigenes Set auf 24-px-Raster, keine Fremd- oder Markenicons">
        <ul className="icon-grid">
          {iconNames.map((n) => (
            <li key={n}>
              <Icon name={n} size={22} />
              <code>{n}</code>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
