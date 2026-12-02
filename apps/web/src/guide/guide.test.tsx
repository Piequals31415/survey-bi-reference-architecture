import { act, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { NAV } from '../app/routes';
import { demoData } from '../data/demoData';
import { GUIDE } from './content';

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  window.scrollTo = () => {};
});

beforeEach(() => window.localStorage.clear());

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

const toggle = () => screen.getByRole('button', { name: 'Guide' });
const notes = () => document.querySelectorAll('[data-guide]');

describe('guide mode', () => {
  it('is off by default and keeps every view slim', () => {
    render(<App data={demoData} />);
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    for (const item of NAV) {
      go(`#${item.path}`);
      expect(notes()).toHaveLength(0);
    }
  });

  it('switches on and off and is remembered', () => {
    const { unmount } = render(<App data={demoData} />);
    go('#/');
    act(() => toggle().click());
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Erklärung: So funktioniert die Demo')).toBeInTheDocument();
    unmount();

    render(<App data={demoData} />);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    act(() => toggle().click());
    expect(notes()).toHaveLength(0);
    expect(window.localStorage.getItem('survey-bi.guide')).toBeNull();
  });

  it('explains every area: each text appears on some page', () => {
    window.localStorage.setItem('survey-bi.guide', 'on');
    render(<App data={demoData} />);
    const seen = new Set<string>();
    for (const item of NAV) {
      go(`#${item.path}`);
      notes().forEach((n) => seen.add(n.getAttribute('data-guide')!));
      expect(notes().length).toBeGreaterThan(1);
    }
    expect([...seen].sort()).toEqual(Object.keys(GUIDE).sort());
  });

  it('adds no references to the paper', () => {
    const paper =
      /Forschungsfrage|Design Science|Architekturprinzip|Hypothes|Referenzarchitektur|ADEMP|Sweeney|Trennungsgebot|\b[PRH][1-9]\b/;
    for (const g of Object.values(GUIDE)) expect(`${g.title} ${g.text}`).not.toMatch(paper);
  });
});
