import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { App } from '../App';
import { NAV } from '../app/routes';
import { demoData } from '../data/demoData';

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  window.scrollTo = () => {};
});

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('views', () => {
  for (const tenant of demoData.tenants) {
    for (const mode of ['M1', 'M2']) {
      it(`render every route for ${tenant.id} (${mode})`, () => {
        render(<App data={demoData} />);
        for (const item of NAV) {
          go(`#${item.path}?t=${tenant.id}&m=${mode}&k=10`);
          expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
        }
      });
    }
  }

  it('contains no references to the paper', () => {
    // Research question, requirements (R1…), principles (P1…), hypotheses (H1…), citations.
    const paper =
      /Forschungsfrage|Design Science|Architekturprinzip|Hypothes|Referenzarchitektur|ADEMP|Sweeney|Trennungsgebot|\b[PRH][1-9]\b/;
    render(<App data={demoData} />);
    for (const mode of ['M1', 'M2']) {
      for (const item of NAV) {
        go(`#${item.path}?m=${mode}`);
        // Tab panels other than the first are not rendered, so open each tab once.
        const tabs = screen.queryAllByRole('tab');
        for (const tab of tabs.length ? tabs : [null]) {
          if (tab) act(() => tab.click());
          expect(document.body.textContent).not.toMatch(paper);
        }
      }
    }
  });

  it('marks the active navigation entry', () => {
    render(<App data={demoData} />);
    go('#/zone/c');
    expect(screen.getByRole('link', { name: /C · Treuhänder/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Treuhänder');
  });

  it('opens the Zone C tab named in the URL and falls back to consent', () => {
    render(<App data={demoData} />);
    const selected = () => screen.getByRole('tab', { selected: true });
    go('#/zone/c?tab=linkage');
    expect(selected()).toHaveTextContent('Linkage');
    go('#/zone/c?tab=audit');
    expect(selected()).toHaveTextContent('Audit-Log');
    go('#/zone/c?tab=unknown');
    expect(selected()).toHaveTextContent('Einwilligungsregister');
    go('#/zone/c');
    expect(selected()).toHaveTextContent('Einwilligungsregister');
  });

  it('writes the Zone C tab to the URL and keeps the configuration', async () => {
    render(<App data={demoData} />);
    go('#/zone/c?t=online_shop&m=M2&k=10');
    act(() => screen.getByRole('tab', { name: 'Linkage' }).click());
    await waitFor(() =>
      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('Linkage'),
    );
    expect(window.location.hash).toBe('#/zone/c?t=online_shop&m=M2&k=10&tab=linkage');
  });

  it('explains the active linkage mode on the Linkage tab', () => {
    render(<App data={demoData} />);
    const panel = () => screen.getByRole('tabpanel');
    go('#/zone/c?m=M1&tab=linkage');
    expect(panel()).toHaveTextContent(/M1 · Aggregat-Join.*ohne Personenbezug/);
    go('#/zone/c?m=M2&tab=linkage');
    expect(panel()).toHaveTextContent('M2 · Pseudonymisierter HMAC-Abgleich');
  });

  it('links each Zone C tab to its pipeline stages', () => {
    render(<App data={demoData} />);
    const stages = { consent: ['4'], linkage: ['5'], missing: ['6a'], methods: ['6b', '6c'] };
    for (const [tab, ids] of Object.entries(stages)) {
      go(`#/zone/c?m=M2&tab=${tab}`);
      for (const id of ids) {
        expect(screen.getByRole('link', { name: `Pipeline-Stufe ${id}` })).toHaveAttribute(
          'href',
          `#/pipeline?m=M2&tab=${tab}&s=${id}`,
        );
      }
    }
  });

  it('shows what the role cannot see', () => {
    render(<App data={demoData} />);
    go('#/zone/d');
    expect(screen.getByText('Diese Rolle sieht nicht')).toBeInTheDocument();
  });

  it('no longer offers the design system page', () => {
    render(<App data={demoData} />);
    expect(screen.queryByRole('link', { name: /Designsystem/ })).not.toBeInTheDocument();
    go('#/design');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });

  it('uses a short prototype title on the home page', () => {
    render(<App data={demoData} />);
    go('#/');
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('Survey-BI Prototyp einer Datenplattform');
    expect(h1).not.toHaveTextContent(/verknüpfen/);
  });

  it('highlights the active linkage mode card, switches on M1/M2 click or keyboard, and keeps M3 non-selectable', async () => {
    render(<App data={demoData} />);
    go('#/?m=M1');

    const group = screen.getByRole('group', { name: 'Verknüpfungsmodi' });
    const m1 = within(group).getByRole('button', { name: /M1 · Aggregat/ });
    const m2 = within(group).getByRole('button', { name: /M2 · Pseudonymisiert/ });

    // M1 is active by default; M2 is selectable but inactive.
    expect(m1).toHaveAttribute('aria-pressed', 'true');
    expect(m1).toHaveClass('mode-card--active');
    expect(within(m1).getByText('Aktiv')).toBeInTheDocument();
    expect(m2).toHaveAttribute('aria-pressed', 'false');
    expect(m2).not.toHaveClass('mode-card--active');
    expect(within(m2).queryByText('Aktiv')).not.toBeInTheDocument();

    // M3 is rendered as a non-interactive outlook card, not a button.
    expect(within(group).queryByRole('button', { name: /M3/ })).not.toBeInTheDocument();
    const m3Title = within(group).getByText('M3 · Synthetisch');
    const m3Card = m3Title.closest('.mode-card')!;
    expect(m3Card).toHaveClass('mode-card--disabled');
    expect(m3Card).toHaveTextContent('Ausblick');
    expect(m3Card).toHaveTextContent('Nicht wählbar');

    // Clicking M3 does not switch the mode.
    await userEvent.click(m3Card);
    expect(window.location.hash).toContain('m=M1');
    expect(m1).toHaveAttribute('aria-pressed', 'true');

    // Clicking M2 switches the active mode and syncs the topbar control.
    await userEvent.click(m2);
    expect(window.location.hash).toContain('m=M2');
    expect(m2).toHaveAttribute('aria-pressed', 'true');
    expect(m2).toHaveClass('mode-card--active');
    expect(within(m2).getByText('Aktiv')).toBeInTheDocument();
    expect(m1).toHaveAttribute('aria-pressed', 'false');
    expect(m1).not.toHaveClass('mode-card--active');
    expect(screen.getByRole('radio', { name: 'M2' })).toHaveAttribute('aria-checked', 'true');

    // Keyboard activation on M1 switches back to M1.
    m1.focus();
    await userEvent.keyboard('{Enter}');
    expect(window.location.hash).toContain('m=M1');
    expect(m1).toHaveAttribute('aria-pressed', 'true');
    expect(m2).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('radio', { name: 'M1' })).toHaveAttribute('aria-checked', 'true');
  });

  it('offers k only on the privacy gate, not in the header', () => {
    render(<App data={demoData} />);
    go('#/gate?k=5');
    const header = document.querySelector('.topbar')!;
    expect(header.textContent).not.toMatch(/\bk\b/);
    act(() => screen.getByRole('button', { name: 'k = 10' }).click());
    expect(window.location.hash).toContain('k=10');
    go('#/?k=10');
    expect(screen.getByText(/k = 10/)).toBeInTheDocument();
  });

  it('uses bottom tabs, a menu and a zone switcher on phones', () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: q.includes('max-width'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      render(<App data={demoData} />);
      go('#/zone/b');
      expect(document.querySelector('.sidenav')).toBeNull();
      const tabs = screen.getByRole('navigation', { name: 'Hauptnavigation' });
      expect(tabs).toHaveClass('mtabs');
      expect(screen.getByRole('link', { name: /Zonen/ })).toHaveAttribute('aria-current', 'page');
      const zones = screen.getByRole('navigation', { name: 'Zonen' });
      expect(zones.querySelectorAll('a')).toHaveLength(4);
      act(() => screen.getByRole('button', { name: /Menü/ }).click());
      const menu = screen.getByRole('dialog', { name: 'Alle Seiten' });
      for (const item of NAV) expect(menu).toHaveTextContent(item.label);
      act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
      expect(screen.queryByRole('dialog', { name: 'Alle Seiten' })).not.toBeInTheDocument();
      for (const item of NAV) {
        go(`#${item.path}`);
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      }
    } finally {
      window.matchMedia = original;
    }
  });

  it('shows a not-found page for unknown routes', () => {
    render(<App data={demoData} />);
    go('#/gibt-es-nicht');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });
});
