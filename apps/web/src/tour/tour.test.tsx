import { act, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { App } from '../App';
import { NAV } from '../app/routes';
import { demoData } from '../data/demoData';
import { STEPS } from './steps';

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
const sync = () => act(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
const startButton = () => screen.getByRole('button', { name: 'Präsentation' });

describe('presentation mode', () => {
  it('replaces the old guide: no guide toggle or notes remain', () => {
    render(<App data={demoData} />);
    expect(screen.queryByRole('button', { name: 'Guide' })).not.toBeInTheDocument();
    for (const item of NAV) {
      go(`#${item.path}`);
      expect(document.querySelector('[data-guide]')).toBeNull();
    }
  });

  it('every step opens its view and highlights an existing area', () => {
    go('#/');
    render(<App data={demoData} />);
    act(() => startButton().click());
    STEPS.forEach((step, i) => {
      sync();
      expect(window.location.hash.split('?')[0]).toBe(`#${step.path}`);
      expect(screen.getByText(`Schritt ${i + 1} von ${STEPS.length}`)).toBeInTheDocument();
      const target = document.querySelector(`[data-tour="${step.target}"]`);
      expect(target, step.target).not.toBeNull();
      expect(target).toHaveClass('tour-target');
      if (i < STEPS.length - 1) act(() => screen.getByRole('button', { name: /Weiter/ }).click());
    });
    act(() => screen.getByRole('button', { name: 'Beenden' }).click());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.tour-target')).toBeNull();
  });

  it('goes back, keeps the configuration and ends with Escape', () => {
    go('#/?t=' + demoData.tenants[1].id);
    render(<App data={demoData} />);
    act(() => startButton().click());
    const back = screen.getByRole('button', { name: /Zurück/ });
    expect(back).toBeDisabled();
    act(() => screen.getByRole('button', { name: /Weiter/ }).click());
    act(() => screen.getByRole('button', { name: /Zurück/ }).click());
    expect(screen.getByText(`Schritt 1 von ${STEPS.length}`)).toBeInTheDocument();
    for (let i = 0; i < 5; i++) act(() => screen.getByRole('button', { name: /Weiter/ }).click());
    sync();
    expect(window.location.hash).toContain(`t=${demoData.tenants[1].id}`);
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds no references to the paper', () => {
    const paper =
      /Forschungsfrage|Design Science|Architekturprinzip|Hypothes|Referenzarchitektur|ADEMP|Sweeney|Trennungsgebot|\b[PRH][1-9]\b/;
    for (const s of STEPS) expect(`${s.title} ${s.text}`).not.toMatch(paper);
  });
});
