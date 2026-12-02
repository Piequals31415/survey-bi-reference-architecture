import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ArchitectureDiagram, DEFAULT_SOURCES_A } from './ArchitectureDiagram';

const href = (p: string) => `#${p}`;

describe('ArchitectureDiagram', () => {
  it('links every zone to its role view', () => {
    render(<ArchitectureDiagram href={href} />);
    for (const [letter, path] of [
      ['A', '#/zone/a'],
      ['B', '#/zone/b'],
      ['C', '#/zone/c'],
      ['D', '#/zone/d'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(`^Zone ${letter}:`) })).toHaveAttribute(
        'href',
        path,
      );
    }
  });

  it('draws a shape per component type and the blocked way back', () => {
    const { container } = render(<ArchitectureDiagram href={href} />);
    expect(container.querySelectorAll('.arch__hex')).toHaveLength(4);
    expect(container.querySelector('.arch__gate')).not.toBeNull();
    expect(container.querySelectorAll('.arch__pipe')).toHaveLength(3);
    expect(screen.getByText('kein Rückfluss')).toBeInTheDocument();
  });

  it('shows additional sources and tags demo connections', () => {
    const { container } = render(
      <ArchitectureDiagram
        href={href}
        sourcesA={[
          ...DEFAULT_SOURCES_A,
          { id: 'x', label: 'Neue Quelle', kind: 'cloud', demo: true },
        ]}
      />,
    );
    expect(screen.getByText('Neue Quelle')).toBeInTheDocument();
    expect(container.querySelectorAll('.arch__source--demo')).toHaveLength(1);
    expect(screen.getByText('Demo')).toBeInTheDocument();
  });
});

describe('ArchitectureDiagram on phones', () => {
  it('stacks the zones vertically and keeps links and demo sources', () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: q.includes('max-width'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const { container } = render(
        <ArchitectureDiagram
          href={href}
          sourcesA={[...DEFAULT_SOURCES_A, { id: 'x', label: 'Neu', kind: 'db', demo: true }]}
        />,
      );
      expect(container.querySelector('svg')).toBeNull();
      const zones = [...container.querySelectorAll('.arch-stack__zone')];
      expect(zones.map((z) => z.getAttribute('href'))).toEqual([
        '#/zone/a',
        '#/zone/b',
        '#/zone/c',
        '#/zone/d',
      ]);
      expect(screen.getByText('Privacy Gate')).toBeInTheDocument();
      expect(screen.getByText('kein Rückfluss')).toBeInTheDocument();
      expect(container.querySelectorAll('.arch__source--demo')).toHaveLength(1);
    } finally {
      window.matchMedia = original;
    }
  });
});
