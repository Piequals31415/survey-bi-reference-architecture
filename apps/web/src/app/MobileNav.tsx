import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../design/components';
import { GROUP_LABELS, NAV, ZONES, type ZoneId } from './routes';
import { useAppState, useHref } from './state';

interface Tab {
  label: string;
  icon: IconName;
  path: string;
  active: (path: string) => boolean;
}

// Bottom tabs on phones (#45): the most used views, everything else in the menu.
const TABS: Tab[] = [
  { label: 'Überblick', icon: 'home', path: '/', active: (p) => p === '/' },
  { label: 'Zonen', icon: 'users', path: '/zone/a', active: (p) => p.startsWith('/zone/') },
  { label: 'Pipeline', icon: 'flow', path: '/pipeline', active: (p) => p.startsWith('/pipeline') },
  { label: 'Gate', icon: 'filter', path: '/gate', active: (p) => p.startsWith('/gate') },
];

export function MobileTabs() {
  const { path } = useAppState();
  const href = useHref();
  // The menu remembers the view it was opened on, so navigating closes it.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menu = menuAt === path;
  const setMenu = (open: boolean) => setMenuAt(open ? path : null);

  return (
    <>
      <nav className="mtabs" aria-label="Hauptnavigation" data-tour="nav">
        {TABS.map((t) => (
          <a
            key={t.path}
            href={href(t.path)}
            className="mtabs__item"
            aria-current={t.active(path) ? 'page' : undefined}
          >
            <Icon name={t.icon} size={20} />
            <span>{t.label}</span>
          </a>
        ))}
        <button
          type="button"
          className="mtabs__item"
          aria-expanded={menu}
          aria-controls="mobile-menu"
          onClick={() => setMenu(!menu)}
        >
          <Icon name="menu" size={20} />
          <span>Menü</span>
        </button>
      </nav>
      {menu && <MobileMenu onClose={() => setMenu(false)} />}
    </>
  );
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const { path, run } = useAppState();
  const href = useHref();
  const groups = [...new Set(NAV.map((n) => n.group))];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="msheet" onClick={onClose}>
      <div
        id="mobile-menu"
        className="msheet__panel"
        role="dialog"
        aria-modal="true"
        aria-label="Alle Seiten"
        onClick={(e) => e.stopPropagation()}
      >
        {groups.map((g) => (
          <div key={g} className="msheet__group">
            <p className="sidenav__heading">{GROUP_LABELS[g]}</p>
            <ul>
              {NAV.filter((n) => n.group === g).map((item) => (
                <li key={item.path}>
                  <a
                    href={href(item.path)}
                    className={`sidenav__link${item.zone ? ` zone-${item.zone}` : ''}`}
                    aria-current={path === item.path ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <Icon name={item.icon} size={18} />
                    <span>{item.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="sidenav__foot">
          <span className="sidenav__run mono">{run.id}</span>
          <span>Konfiguration {run.config.configHash}</span>
        </div>
      </div>
    </div>
  );
}

/** Zone switcher above a zone view on phones. */
export function ZoneSwitch() {
  const { path } = useAppState();
  const href = useHref();
  return (
    <nav className="zswitch" aria-label="Zonen">
      {(Object.keys(ZONES) as ZoneId[]).map((id) => (
        <a
          key={id}
          href={href(`/zone/${id}`)}
          className={`zswitch__item zone-${id}`}
          aria-current={path === `/zone/${id}` ? 'page' : undefined}
        >
          <b>{ZONES[id].letter}</b> {ZONES[id].role.split(' ')[0]}
        </a>
      ))}
    </nav>
  );
}
