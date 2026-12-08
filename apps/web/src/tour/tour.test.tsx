import { readFileSync } from 'node:fs';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { NAV } from '../app/routes';
import { demoData } from '../data/demoData';
import { STEPS } from './steps';
import { prefersTop, SETTLE_MS } from './placement';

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

const dialog = () => screen.getByRole('dialog');
const dot = (i: number) =>
  screen.getByRole('button', { name: `Schritt ${i + 1}: ${STEPS[i].title}` });

describe('step dots', () => {
  it('offers one dot per step and jumps to any of them', () => {
    go('#/');
    render(<App data={demoData} />);
    act(() => startButton().click());
    STEPS.forEach((_, i) => expect(dot(i)).toBeInTheDocument());
    expect(dot(0)).toHaveAttribute('aria-current', 'step');

    for (const i of [13, STEPS.length - 1, 1]) {
      act(() => dot(i).click());
      sync();
      expect(screen.getByText(`Schritt ${i + 1} von ${STEPS.length}`)).toBeInTheDocument();
      expect(window.location.hash.split('?')[0]).toBe(`#${STEPS[i].path}`);
      expect(document.querySelector(`[data-tour="${STEPS[i].target}"]`)).toHaveClass('tour-target');
      expect(document.querySelectorAll('.tour-target')).toHaveLength(1);
      expect(dialog().querySelectorAll('[aria-current="step"]')).toHaveLength(1);
      expect(dot(i)).toHaveAttribute('aria-current', 'step');
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 1));
    }
  });

  it('keeps arrow key navigation after a jump', () => {
    go('#/');
    render(<App data={demoData} />);
    act(() => startButton().click());
    act(() => dot(5).click());
    sync();
    const press = (key: string) =>
      act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key })));
    press('ArrowRight');
    expect(dot(6)).toHaveAttribute('aria-current', 'step');
    press('ArrowLeft');
    press('ArrowLeft');
    expect(dot(4)).toHaveAttribute('aria-current', 'step');
  });
});

describe('highlighted navigation on phones', () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it('marks the bottom tabs, which stay fixed and cast no shadow', () => {
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    go('#/');
    render(<App data={demoData} />);
    act(() => startButton().click());
    act(() => dot(1).click());
    expect(document.querySelector('.mtabs')).toHaveClass('tour-target');

    // jsdom does not apply the stylesheet, so check the rules themselves.
    const css = readFileSync('src/tour/tour.css', 'utf8');
    expect(css).toMatch(/\.mtabs\.tour-target \{[^}]*position: fixed;/);
    expect(css).toMatch(/\.mtabs\.tour-target \{\s*box-shadow: none;/);
  });
});

describe('panel placement', () => {
  const panel = { left: 620, right: 1000, height: 220 };
  const box = (top: number, bottom: number, left = 300, right = 990) => ({
    top,
    bottom,
    left,
    right,
  });

  it('moves to the top only when that hides less of the target', () => {
    // Covering less at the top is not enough if it hides the start of the target.
    expect(prefersTop(box(220, 900), panel, 800, 24, 12)).toBe(false);
    // Once the start has scrolled out of view, the smaller overlap wins.
    expect(prefersTop(box(-400, 700), panel, 800, 24, 600)).toBe(true);
    expect(prefersTop(box(100, 300), panel, 800, 24, 76)).toBe(false);
    expect(prefersTop(box(600, 760), panel, 800, 24, 76)).toBe(true);
    // Left of the panel: nothing is covered.
    expect(prefersTop(box(600, 760, 0, 500), panel, 800, 24, 76)).toBe(false);
    // Taller than the viewport: covered either way, so the panel stays.
    expect(prefersTop(box(0, 2000), panel, 800, 24, 76)).toBe(false);
  });

  describe('in the running tour', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    it('follows the target while the page scrolls', () => {
      vi.useFakeTimers();
      let targetTop = window.innerHeight - 100;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const [top, height] = this.classList.contains('tour')
          ? [window.innerHeight - 244, 220]
          : this.classList.contains('tour-target')
            ? [targetTop, 80]
            : [0, 0];
        return { top, bottom: top + height, left: 600, right: 980, height } as DOMRect;
      });
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(220);

      go('#/');
      render(<App data={demoData} />);
      act(() => startButton().click());
      act(() => void vi.advanceTimersByTime(SETTLE_MS));
      expect(dialog()).toHaveClass('tour--top');
      expect(dialog().style.top).toBe('12px');

      targetTop = 300;
      act(() => void window.dispatchEvent(new Event('scroll')));
      act(() => void vi.advanceTimersByTime(SETTLE_MS));
      expect(dialog()).not.toHaveClass('tour--top');
      expect(dialog().style.top).toBe('');
    });
  });
});
