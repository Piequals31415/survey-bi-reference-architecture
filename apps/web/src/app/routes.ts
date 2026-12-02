import type { IconName } from '../design/components';

export type ZoneId = 'a' | 'b' | 'c' | 'd';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  zone?: ZoneId;
  group: 'start' | 'zones' | 'process' | 'connect';
}

export const NAV: NavItem[] = [
  { path: '/', label: 'Überblick', icon: 'home', group: 'start' },
  { path: '/zone/a', label: 'A · Unternehmen', icon: 'building', zone: 'a', group: 'zones' },
  { path: '/zone/b', label: 'B · Marktforschung', icon: 'clipboard', zone: 'b', group: 'zones' },
  { path: '/zone/c', label: 'C · Treuhänder', icon: 'shield', zone: 'c', group: 'zones' },
  { path: '/zone/d', label: 'D · BI-Analyse', icon: 'chart', zone: 'd', group: 'zones' },
  { path: '/pipeline', label: 'Pipeline', icon: 'flow', group: 'process' },
  { path: '/gate', label: 'Privacy Gate', icon: 'filter', group: 'process' },
  { path: '/evaluation', label: 'Evaluation', icon: 'flask', group: 'process' },
  { path: '/connect/erp', label: 'ERP / CRM', icon: 'plug', group: 'connect' },
  { path: '/connect/survey', label: 'Umfrage-Tools', icon: 'clipboard', group: 'connect' },
];

export const GROUP_LABELS: Record<NavItem['group'], string> = {
  start: 'Start',
  zones: 'Rollen & Zonen',
  process: 'Verarbeitung',
  connect: 'Quellen anbinden (Demo)',
};

export const ZONES: Record<
  ZoneId,
  { id: ZoneId; letter: string; title: string; role: string; purpose: string }
> = {
  a: {
    id: 'a',
    letter: 'A',
    title: 'Unternehmensdomäne',
    role: 'Unternehmen (Datenlieferant)',
    purpose: 'Operative Systeme mit Identitäten, Stamm- und Transaktionsdaten',
  },
  b: {
    id: 'b',
    letter: 'B',
    title: 'Forschungsdomäne',
    role: 'Marktforschung',
    purpose: 'Durchführung der Befragung: Antworten, Paradaten, Einwilligungen',
  },
  c: {
    id: 'c',
    letter: 'C',
    title: 'Treuhänder',
    role: 'Treuhänder',
    purpose: 'Verknüpfung, Survey-Methodik und Geheimhaltung auf pseudonymisierten Daten',
  },
  d: {
    id: 'd',
    letter: 'D',
    title: 'BI / Analytics',
    role: 'BI-Analyse',
    purpose: 'Auswertung ausschließlich auf Aggregatebene nach dem Privacy Gate',
  },
};
