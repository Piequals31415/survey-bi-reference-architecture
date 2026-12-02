import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { demoData } from '../data/demoData';
import { CHECK_MS } from './ConnectWizard';

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  window.scrollTo = () => {};
});
beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}
const click = (el: HTMLElement) => act(() => el.click());
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('ERP connector demo', () => {
  it('walks through the wizard and adds the source to the architecture', () => {
    render(<App data={demoData} />);
    go('#/connect/erp');
    expect(button('Weiter')).toBeDisabled();

    click(screen.getByRole('radio', { name: /Salesforce Sales Cloud/ }));
    click(button('Weiter'));

    // Credentials: demo notice, password field, nothing to send.
    expect(screen.getByText('Nur Demo')).toBeInTheDocument();
    expect(screen.getByLabelText('Client-Secret')).toHaveAttribute('type', 'password');
    click(button('Weiter'));

    // Mapping preview follows the selected objects.
    expect(screen.getByText('Contact.Email')).toBeInTheDocument();
    expect(screen.getByText('Case.Status')).toBeInTheDocument();
    click(screen.getByRole('checkbox', { name: /Case/ }));
    expect(screen.queryByText('Case.Status')).not.toBeInTheDocument();

    click(button('Verbinden'));
    expect(screen.queryByText(/verbunden \(Demo\)/)).not.toBeInTheDocument();
    // Each check schedules the next one after rendering.
    for (let i = 0; i < 5; i++) act(() => vi.advanceTimersByTime(CHECK_MS));
    expect(screen.getByText('Salesforce Sales Cloud verbunden (Demo)')).toBeInTheDocument();
    expect(window.localStorage.getItem('survey-bi.demo-sources')).toContain('salesforce');

    // The architecture on the home page shows the new source as a demo source.
    click(screen.getByRole('link', { name: 'In der Architektur ansehen' }));
    go('#/');
    const zoneA = screen.getByRole('link', { name: /^Zone A:/ });
    expect(within(zoneA).getByText('Salesforce')).toBeInTheDocument();
    expect(within(zoneA).getByText('Demo')).toBeInTheDocument();
  });

  it('removes a connected demo source', () => {
    window.localStorage.setItem(
      'survey-bi.demo-sources',
      JSON.stringify([
        { connectorId: 'odoo', zone: 'a', label: 'Odoo', kind: 'db', records: 30000 },
      ]),
    );
    render(<App data={demoData} />);
    go('#/connect/erp');
    expect(screen.getByText('Verbundene Demo-Quellen')).toBeInTheDocument();
    click(button('Entfernen'));
    expect(screen.queryByText('Verbundene Demo-Quellen')).not.toBeInTheDocument();
    go('#/');
    expect(screen.queryByText('Odoo')).not.toBeInTheDocument();
  });

  it('ignores a corrupt demo store', () => {
    window.localStorage.setItem('survey-bi.demo-sources', '{kaputt');
    render(<App data={demoData} />);
    go('#/');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('is reachable from zone A', () => {
    render(<App data={demoData} />);
    go('#/zone/a');
    expect(screen.getByRole('link', { name: 'ERP / CRM anbinden' })).toHaveAttribute(
      'href',
      expect.stringContaining('#/connect/erp'),
    );
  });
});

describe('survey connector demo', () => {
  it('maps questions and adds the tool to the survey zone', () => {
    render(<App data={demoData} />);
    go('#/connect/survey');
    click(screen.getByRole('radio', { name: /LimeSurvey/ }));
    click(button('Weiter'));
    expect(screen.getByLabelText('Passwort')).toHaveAttribute('type', 'password');
    click(button('Weiter'));

    // Question/field mapping with detected scales; free text stays in zone B, IP is dropped.
    expect(screen.getByText('G1Q01 Gesamtzufriedenheit')).toBeInTheDocument();
    expect(screen.getByText('Skala 0–10')).toBeInTheDocument();
    expect(screen.getByText('bleibt in Zone B')).toBeInTheDocument();
    expect(screen.getByText('wird verworfen')).toBeInTheDocument();
    click(screen.getByRole('checkbox', { name: /Metadaten/ }));
    expect(screen.queryByText('interviewtime')).not.toBeInTheDocument();

    click(button('Verbinden'));
    expect(screen.queryByText(/pseudonymisieren/)).not.toBeInTheDocument();
    for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(CHECK_MS));
    expect(screen.getByText('LimeSurvey verbunden (Demo)')).toBeInTheDocument();

    go('#/');
    const zoneB = screen.getByRole('link', { name: /^Zone B:/ });
    expect(within(zoneB).getByText('LimeSurvey')).toBeInTheDocument();
    expect(within(zoneB).getByText('Demo')).toBeInTheDocument();

    go('#/zone/b');
    expect(screen.getByText('Angebundene Umfrage-Tools (Demo)')).toBeInTheDocument();
  });

  it('is reachable from zone B', () => {
    render(<App data={demoData} />);
    go('#/zone/b');
    expect(screen.getByRole('link', { name: 'Umfrage-Tool anbinden' })).toHaveAttribute(
      'href',
      expect.stringContaining('#/connect/survey'),
    );
  });
});
