import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { App } from '../App';
import { NAV } from '../app/routes';
import { demoData } from '../data/demoData';
import { availableModes, findRun, findTenant } from '../data/load';
import { fmtInt, fmtNum } from '../lib/format';
import type { DemoData } from '../data/types';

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
          `#/pipeline?m=M2&s=${id}`,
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

describe('privacy gate comparison', () => {
  const tenant = findTenant(demoData, undefined);
  const { gate } = findRun(tenant, availableModes(tenant)[0], 10);
  const first = (status: string) => gate.after.find((c) => c.status === status)!;

  function open() {
    window.location.hash = '';
    render(<App data={demoData} />);
    go('#/gate?k=10');
    return userEvent.setup();
  }
  const table = (when: 'vor' | 'nach') =>
    screen.getByRole('table', { name: `Tabelle ${when} dem Privacy Gate` });
  const button = (when: 'vor' | 'nach', c: { row: string; col: string }) =>
    within(table(when)).getByRole('button', {
      name: (name) => name.startsWith(`${c.row} × ${c.col}:`),
    });
  const summary = () => screen.getByRole('status', { name: 'Zellenvergleich' });
  const expectHighlight = (c: { row: string; col: string } | null) => {
    const marked = [...document.querySelectorAll('.heat td.is-active')];
    expect(marked).toEqual(
      c ? [button('vor', c), button('nach', c)].map((b) => b.parentElement) : [],
    );
  };

  it('previews a hovered cell in both tables', async () => {
    const user = open();
    const cell = first('published');
    await user.hover(button('nach', cell));
    expectHighlight(cell);
    expect(summary()).toHaveTextContent(`${cell.row} × ${cell.col}`);
    expect(summary()).toHaveTextContent(`freigegeben: Mittelwert ${fmtNum(cell.mean)}`);
    expect(summary()).toHaveTextContent(`n = ${fmtInt(cell.n)}`);
    await user.unhover(table('nach'));
    expectHighlight(null);
  });

  it.each([
    ['primary', 'primär unterdrückt (n < k)'],
    ['secondary', 'sekundär unterdrückt (Schutz vor Rückrechnung)'],
  ])('explains a %s suppression with the values before the gate', async (status, reason) => {
    const user = open();
    const cell = first(status);
    const before = gate.before.find((c) => c.row === cell.row && c.col === cell.col)!;
    await user.click(button('nach', cell));
    expect(summary()).toHaveTextContent(
      `Mittelwert ${fmtNum(before.mean)}, n = ${fmtInt(before.n)}`,
    );
    expect(summary()).toHaveTextContent(reason);
  });

  it('pins on click, ignores other hovers and unpins on a second click or Escape', async () => {
    const user = open();
    const cell = first('primary');
    const other = first('published');
    await user.click(button('vor', cell));
    expect(button('vor', cell)).toHaveAttribute('aria-pressed', 'true');
    expect(button('nach', cell)).toHaveAttribute('aria-pressed', 'true');
    await user.hover(button('nach', other));
    expectHighlight(cell);
    await user.click(button('vor', cell));
    expect(button('vor', cell)).toHaveAttribute('aria-pressed', 'false');
    expectHighlight(null);
    await user.click(button('nach', other));
    await user.keyboard('{Escape}');
    expectHighlight(null);
  });

  it('pins and unpins by tapping', async () => {
    const user = open();
    const cell = first('secondary');
    const tap = () => user.pointer({ keys: '[TouchA]', target: button('nach', cell) });
    await tap();
    expectHighlight(cell);
    await tap();
    expectHighlight(null);
  });

  it('works with the keyboard', async () => {
    const user = open();
    const [row, nextRow] = gate.rows;
    const [col, nextCol] = gate.cols;
    act(() => button('vor', { row, col }).focus());
    expectHighlight({ row, col });
    await user.keyboard('{ArrowRight}{ArrowDown}');
    const target = { row: nextRow, col: nextCol };
    expect(button('vor', target)).toHaveFocus();
    expectHighlight(target);
    await user.keyboard('{Enter}');
    expect(button('nach', target)).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard(' ');
    expect(button('nach', target)).toHaveAttribute('aria-pressed', 'false');
  });

  it('leaves the zone D tables static', () => {
    render(<App data={demoData} />);
    go('#/zone/d');
    for (const t of screen.getAllByRole('table'))
      expect(within(t).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('evaluation', () => {
  const sim = demoData.evaluation;
  const step = (rep: number, truth: number) => ({
    rep,
    seed: 20259 + rep,
    population: 60852,
    invited: 4948,
    responded: 1234,
    analysed: 1067,
    targetMissing: 51,
    linked: 636,
    truth,
    estimates: (['CC', 'Hot-Deck', 'MICE ohne CRM', 'MICE mit CRM'] as const).flatMap((method) =>
      [false, true].map((weighting) => ({ method, weighting, estimate: truth + 0.1 })),
    ),
  });
  const real: DemoData['evaluation'] = {
    ...sim,
    tenant: 'gss_1972_2024',
    dataSource: {
      id: 'gss',
      label: 'General Social Survey 1972–2024 (echte Daten)',
      kind: 'real',
      description: 'Echte Befragte bilden die Grundgesamtheit.',
      population: 60852,
      invited: 5000,
      target: {
        variable: 'satfin',
        label: 'Zufriedenheit mit der finanziellen Lage',
        scaleMin: 1,
        scaleMax: 3,
        topBox: 'Top-Box: „pretty well satisfied“ (3)',
      },
      roles: [{ role: 'Segmente (θ₃)', value: 'Region × Bildungsabschluss' }],
      citation:
        'Davern, Michael; Bautista, Rene; Freese, Jeremy; Herd, Pamela; and Morgan, Stephen L.',
      url: 'https://gss.norc.org/get-the-data',
    },
    walkthrough: [step(1, 2.016), step(2, 2.111)],
  };
  const data: DemoData = { ...demoData, evaluations: [real, { ...sim, dataSource: undefined }] };

  it('asks the two guiding questions and shows the procedure in five steps', () => {
    render(<App data={data} />);
    go('#/evaluation');
    expect(screen.getByText(/Kann jemand einzelne Antworten ablesen\?/)).toBeInTheDocument();
    expect(screen.getByText(/Stimmt das Ergebnis trotzdem\?/)).toBeInTheDocument();
    const steps = screen.getByRole('heading', { name: 'Ablauf' }).closest('section')!;
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((li) => li.querySelector('strong')!.textContent),
    ).toEqual([
      'Echte Daten',
      'Befragung nachspielen',
      'Durch die Plattform',
      'Mit der Wahrheit vergleichen',
      'Wiederholen',
    ]);
    expect(within(steps).getByText(/1\.000-mal \(Frage 2\), 200-mal \(Frage 1\)/));
    expect(screen.getByRole('link', { name: 'General Social Survey' })).toHaveAttribute(
      'href',
      'https://gss.norc.org/get-the-data',
    );
    expect(screen.getByText(/rund 61\.000 Befragte/)).toBeInTheDocument();
  });

  it('shows both results in plain words and keeps the rest collapsed', () => {
    render(<App data={data} />);
    go('#/evaluation');
    const privacy = screen.getByRole('heading', { name: 'Frage 1: Antworten ablesbar?' });
    const card = privacy.closest('section')!;
    expect(
      within(card).getByText('ablesbar mit Privacy Gate').parentElement!.parentElement,
    ).toHaveTextContent('0 %');
    expect(within(card).getByText(/Mit Gate ist niemand ablesbar/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Frage 2: Wie weit daneben?' }));
    expect(screen.getByText(/kürzer ist besser/)).toBeInTheDocument();
    expect(screen.getByText(/Gewichtung/, { selector: '.term__trigger' })).toBeInTheDocument();
    expect(screen.queryByText(/Zufallsstartwert/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Begriffe kurz erklärt' }),
    ).not.toBeInTheDocument();
    const details = screen.getByText('Details').closest('details')!;
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(/Davern, Michael/)).toBeInTheDocument();
  });

  it('switches the data source unobtrusively and keeps it in the URL', async () => {
    const user = userEvent.setup();
    render(<App data={data} />);
    go('#/evaluation');
    expect(screen.queryByRole('radiogroup', { name: 'Datenquelle' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Simulator zeigen' }));
    expect(window.location.hash).toContain('quelle=simulator');
    expect(screen.getByText(/Ein Simulator erzeugt/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Echte Daten und Simulator im Vergleich/ }));
    await user.click(screen.getByRole('button', { name: 'Echte Daten zeigen' }));
    expect(window.location.hash).not.toContain('quelle=');
    expect(screen.getByText(/rund 61\.000 Befragte/)).toBeInTheDocument();
  });

  it('explains technical terms in one-sentence tooltips', () => {
    render(<App data={data} />);
    go('#/evaluation');
    const term = screen.getAllByRole('button', { name: 'MAR' })[0];
    expect(term).toHaveAccessibleDescription(/bekannten Merkmalen/);
    // One sentence: no sentence end followed by a new sentence ("z. B." is fine).
    for (const tip of screen.getAllByRole('tooltip', { hidden: true }))
      expect(tip.textContent!.replaceAll('z. B.', '')).not.toMatch(/[.!?]\s+[A-ZÄÖÜ]/);
  });

  it('still works with a package without data sources', () => {
    render(<App data={{ ...demoData, evaluations: undefined }} />);
    go('#/evaluation');
    expect(screen.queryByRole('button', { name: /zeigen$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Frage 1: Antworten ablesbar?' }));
  });
});
