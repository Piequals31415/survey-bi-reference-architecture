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

  it('shows a not-found page for unknown routes', () => {
    render(<App data={demoData} />);
    go('#/gibt-es-nicht');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });
});
