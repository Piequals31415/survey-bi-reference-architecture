import { act, render, screen } from '@testing-library/react';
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

  it('links the notebook on the evaluation page', () => {
    render(<App data={demoData} />);
    go('#/evaluation');
    const link = screen.getByRole('link', { name: 'Notebook öffnen' });
    expect(link).toHaveAttribute('href', './notebooks/warum-naiver-join-scheitert.html');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener');
  });

  it('shows a not-found page for unknown routes', () => {
    render(<App data={demoData} />);
    go('#/gibt-es-nicht');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });
});
