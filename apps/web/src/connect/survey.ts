import type { Tone } from '../design/components';
import type { Connector, MappingRow } from './types';

const TAG = {
  scale5: { label: 'Skala 1–5', tone: 'accent' },
  scale10: { label: 'Skala 0–10', tone: 'accent' },
  choice: { label: 'Einfachauswahl', tone: 'accent' },
  text: { label: 'Freitext', tone: 'warning' },
  notExported: { label: 'bleibt in Zone B', tone: 'neutral' },
  para: { label: 'Paradaten', tone: 'neutral' },
  hashed: { label: 'Pseudonym (HMAC)', tone: 'violet' },
  dropped: { label: 'wird verworfen', tone: 'danger' },
  consent: { label: 'Einwilligung', tone: 'success' },
} satisfies Record<string, { label: string; tone: Tone }>;

const row = (object: string, source: string, target: string, ...tags: (keyof typeof TAG)[]) =>
  ({ object, source, target, tags: tags.map((t) => TAG[t]) }) satisfies MappingRow;

/** Questions and fields of a typical satisfaction survey, as the tools would deliver them. */
const mapping = (q: (id: string) => string, meta: Record<string, string>): MappingRow[] => [
  row('questions', `${q('1')} Gesamtzufriedenheit`, 'satisfaction_overall', 'scale5'),
  row('questions', `${q('2')} Zufriedenheit Service`, 'satisfaction_service', 'scale5'),
  row('questions', `${q('3')} Weiterempfehlung`, 'nps', 'scale10'),
  row('questions', `${q('4')} Hauptgrund`, 'main_reason', 'choice'),
  row('questions', `${q('5')} Anmerkungen`, 'comment', 'text', 'notExported'),
  row('metadata', meta.reference, 'customer_id', 'hashed'),
  row('metadata', meta.duration, 'duration_sec', 'para'),
  row('metadata', meta.device, 'device', 'para'),
  row('metadata', meta.ip, '–', 'dropped'),
  row('consent', `${q('C1')} Einwilligung Verknüpfung`, 'consent_linkage', 'consent'),
];

/** Example survey tools for the connection preview (#32). Names only, no logos. */
export const SURVEY_CONNECTORS: Connector[] = [
  {
    id: 'qualtrics',
    name: 'Qualtrics',
    short: 'Qualtrics',
    category: 'Survey-Plattform',
    kind: 'form',
    auth: {
      method: 'API-Token',
      fields: [
        { id: 'url', label: 'Rechenzentrum-URL', value: 'https://demo.qualtrics.example' },
        { id: 'survey', label: 'Survey-ID', value: 'SV_demo123' },
        { id: 'token', label: 'API-Token', value: 'demo-token', secret: true },
      ],
    },
    objects: [
      { id: 'questions', label: 'Fragen', records: 1_420 },
      { id: 'metadata', label: 'Metadaten', records: 1_420 },
      { id: 'consent', label: 'Einwilligungen', records: 1_380 },
    ],
    mapping: mapping((id) => `Q${id}`, {
      reference: 'ExternalReference',
      duration: 'Duration (in seconds)',
      device: 'UserAgent',
      ip: 'IPAddress',
    }),
  },
  {
    id: 'limesurvey',
    name: 'LimeSurvey',
    short: 'LimeSurvey',
    category: 'Open Source, selbst gehostet',
    kind: 'form',
    auth: {
      method: 'RemoteControl-API (JSON-RPC)',
      fields: [
        {
          id: 'url',
          label: 'API-URL',
          value: 'https://umfrage.demo.example/index.php/admin/remotecontrol',
        },
        { id: 'survey', label: 'Umfrage-ID', value: '123456' },
        { id: 'user', label: 'Benutzer', value: 'demo' },
        { id: 'password', label: 'Passwort', value: 'demo-passwort', secret: true },
      ],
    },
    objects: [
      { id: 'questions', label: 'Fragen', records: 960 },
      { id: 'metadata', label: 'Metadaten', records: 960 },
      { id: 'consent', label: 'Einwilligungen', records: 905 },
    ],
    mapping: mapping((id) => `G1Q0${id}`, {
      reference: 'token',
      duration: 'interviewtime',
      device: 'refurl',
      ip: 'ipaddr',
    }),
  },
  {
    id: 'google-forms',
    name: 'Google Forms',
    short: 'Google Forms',
    category: 'Formular-Tool',
    kind: 'form',
    auth: {
      method: 'OAuth 2.0 (Google-Konto)',
      fields: [
        { id: 'form', label: 'Formular-ID', value: '1FAIpQLSd-demo' },
        { id: 'account', label: 'Konto', value: 'umfragen@demo.example' },
      ],
    },
    objects: [
      { id: 'questions', label: 'Fragen', records: 610 },
      { id: 'metadata', label: 'Metadaten', records: 610 },
      { id: 'consent', label: 'Einwilligungen', records: 590 },
    ],
    mapping: mapping((id) => `item_${id}`, {
      reference: 'URL-Parameter ref',
      duration: 'createTime → lastSubmittedTime',
      device: '– (nicht verfügbar)',
      ip: 'respondentEmail',
    }),
  },
  {
    id: 'surveymonkey',
    name: 'SurveyMonkey',
    short: 'SurveyMonkey',
    category: 'Survey-Plattform',
    kind: 'form',
    auth: {
      method: 'OAuth 2.0 Access-Token',
      fields: [
        { id: 'survey', label: 'Survey-ID', value: '400000001' },
        { id: 'token', label: 'Access-Token', value: 'demo-token', secret: true },
      ],
    },
    objects: [
      { id: 'questions', label: 'Fragen', records: 1_050 },
      { id: 'metadata', label: 'Metadaten', records: 1_050 },
      { id: 'consent', label: 'Einwilligungen', records: 1_010 },
    ],
    mapping: mapping((id) => `question_${id}`, {
      reference: 'custom_variables.ref',
      duration: 'total_time',
      device: 'metadata.respondent.user_agent',
      ip: 'ip_address',
    }),
  },
];
