import { type ReactNode } from 'react';
import { Icon, SegmentedControl, Select } from '../design/components';
import type { Mode } from '../data/types';
import { Guide, GuideToggle } from '../guide/Guide';
import { useGuide } from '../guide/GuideContext';
import { Logo } from './Logo';
import { GROUP_LABELS, NAV, type NavItem } from './routes';
import { useAppState, useHref } from './state';
import type { ThemePreference } from './theme';

const MODE_TITLES: Record<Mode, string> = {
  M1: 'Aggregat-Verknüpfung über gemeinsame Dimensionen',
  M2: 'Pseudonymisierte Verknüpfung beim Treuhänder',
  M3: 'Synthetische Mikrodaten',
};

const THEME_NEXT: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};
const THEME_LABEL: Record<ThemePreference, string> = {
  system: 'Systemeinstellung',
  light: 'Hell',
  dark: 'Dunkel',
};

interface LayoutProps {
  children: ReactNode;
  theme: ThemePreference;
  onTheme: (t: ThemePreference) => void;
}

function isActive(item: NavItem, path: string) {
  return item.path === '/' ? path === '/' : path.startsWith(item.path);
}

export function Layout({ children, theme, onTheme }: LayoutProps) {
  const { data, tenant, run, modes, ks, path, setTenant, setMode, setK } = useAppState();
  const href = useHref();
  const groups = [...new Set(NAV.map((n) => n.group))];
  const guide = useGuide();

  return (
    <div className="shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Zum Inhalt springen
      </a>
      <header className="topbar">
        <a className="brand" href={href('/')} aria-label="Survey-BI, Startseite">
          <Logo />
          <span className="brand__text">
            <span className="brand__name">Survey-BI</span>
            <span className="brand__sub">Datenplattform · Demo</span>
          </span>
        </a>
        <div className="topbar__controls" role="group" aria-label="Mandant und Konfiguration">
          <Select
            label="Mandant"
            value={tenant.id}
            options={data.tenants.map((t) => ({ value: t.id, label: t.name }))}
            onChange={setTenant}
          />
          <SegmentedControl
            label="Modus"
            value={run.config.mode}
            options={modes.map((m) => ({ value: m, label: m, title: MODE_TITLES[m] }))}
            onChange={(m) => setMode(m as Mode)}
          />
          <SegmentedControl
            label="k = min-n"
            value={String(run.config.k)}
            options={ks.map((k) => ({ value: String(k), label: String(k) }))}
            onChange={(k) => setK(Number(k))}
          />
        </div>
        <GuideToggle />
        <button
          type="button"
          className="btn btn--ghost theme-toggle"
          onClick={() => onTheme(THEME_NEXT[theme])}
          aria-label={`Farbschema: ${THEME_LABEL[theme]}. Wechseln zu ${THEME_LABEL[THEME_NEXT[theme]]}`}
          title={`Farbschema: ${THEME_LABEL[theme]}`}
        >
          <Icon name={theme === 'system' ? 'monitor' : theme === 'light' ? 'sun' : 'moon'} />
        </button>
      </header>

      {guide.on && (
        <div className="guide-banner">
          <Guide id="shell" />
        </div>
      )}

      {data.meta.source === 'example' && (
        <div className="example-banner" role="note">
          <Icon name="info" size={16} />
          <span>
            <strong>Beispieldaten:</strong> Die Werte folgen dem Datenvertrag, sind aber illustrativ
            und stammen noch nicht aus einem Pipeline-Lauf.
          </span>
        </div>
      )}

      <div className="shell__body">
        <nav className="sidenav" aria-label="Hauptnavigation">
          {groups.map((g) => (
            <div key={g} className="sidenav__group">
              <p className="sidenav__heading">{GROUP_LABELS[g]}</p>
              <ul>
                {NAV.filter((n) => n.group === g).map((item) => {
                  const active = isActive(item, path);
                  return (
                    <li key={item.path}>
                      <a
                        href={href(item.path)}
                        className={`sidenav__link${item.zone ? ` zone-${item.zone}` : ''}`}
                        aria-current={active ? 'page' : undefined}
                      >
                        <Icon name={item.icon} size={18} />
                        <span>{item.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div className="sidenav__foot">
            <span className="sidenav__run mono">{run.id}</span>
            <span>Konfiguration {run.config.configHash}</span>
          </div>
        </nav>
        <main id="main" className="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
