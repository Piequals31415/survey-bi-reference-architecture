import type { FieldRole, FieldTreatment } from '../data/types';
import type { Tone } from '../design/components';
import type { Connector, MappingRow } from './types';

const ROLE: Record<FieldRole, { label: string; tone: Tone }> = {
  identifier: { label: 'Identifikator', tone: 'danger' },
  quasi: { label: 'Quasi-Identifikator', tone: 'warning' },
  attribute: { label: 'Merkmal', tone: 'neutral' },
};
const TREATMENT: Record<FieldTreatment, { label: string; tone: Tone }> = {
  hashed: { label: 'Pseudonym (HMAC)', tone: 'violet' },
  dropped: { label: 'bleibt in Zone A', tone: 'neutral' },
  generalized: { label: 'vergröbert', tone: 'accent' },
  exported: { label: 'exportiert', tone: 'success' },
};

const row = (
  object: string,
  source: string,
  target: string,
  role: FieldRole,
  treatment: FieldTreatment,
): MappingRow => ({ object, source, target, tags: [ROLE[role], TREATMENT[treatment]] });

/** Example ERP/CRM systems for the connection preview (#31). Names only, no logos. */
export const ERP_CONNECTORS: Connector[] = [
  {
    id: 'sap-s4hana',
    name: 'SAP S/4HANA',
    short: 'SAP S/4HANA',
    category: 'ERP',
    kind: 'db',
    auth: {
      method: 'OData-Dienst mit technischem Benutzer',
      fields: [
        { id: 'url', label: 'OData-Endpunkt', value: 'https://s4.demo.example/sap/opu/odata' },
        { id: 'client', label: 'Mandant', value: '100' },
        { id: 'user', label: 'Benutzer', value: 'DEMO_EXPORT' },
        { id: 'password', label: 'Passwort', value: 'demo-passwort', secret: true },
      ],
    },
    objects: [
      { id: 'BUT000', label: 'Geschäftspartner (BUT000)', records: 9_850 },
      { id: 'VBAK', label: 'Kundenaufträge (VBAK)', records: 54_120 },
      { id: 'VBRK', label: 'Fakturen (VBRK)', records: 51_340 },
    ],
    mapping: [
      row('BUT000', 'BUT000.PARTNER', 'customer_id', 'identifier', 'hashed'),
      row('BUT000', 'BUT000.NAME_FIRST / NAME_LAST', 'name', 'identifier', 'dropped'),
      row('BUT000', 'ADRC.POST_CODE1', 'region', 'quasi', 'generalized'),
      row('BUT000', 'BUT000.BIRTHDT', 'age_group', 'quasi', 'generalized'),
      row('VBAK', 'VBAK.NETWR', 'order_value', 'attribute', 'exported'),
      row('VBAK', 'VBAK.ERDAT', 'order_date', 'attribute', 'exported'),
      row('VBRK', 'VBRK.FKART', 'invoice_type', 'attribute', 'exported'),
    ],
  },
  {
    id: 'salesforce',
    name: 'Salesforce Sales Cloud',
    short: 'Salesforce',
    category: 'CRM',
    kind: 'cloud',
    auth: {
      method: 'OAuth 2.0 (Client Credentials)',
      fields: [
        { id: 'url', label: 'Instanz-URL', value: 'https://demo.my.salesforce.example' },
        { id: 'clientId', label: 'Client-ID', value: '3MVG9-demo-client' },
        { id: 'secret', label: 'Client-Secret', value: 'demo-secret', secret: true },
      ],
    },
    objects: [
      { id: 'Contact', label: 'Contact', records: 12_930 },
      { id: 'Account', label: 'Account', records: 10_410 },
      { id: 'Opportunity', label: 'Opportunity', records: 3_120 },
      { id: 'Case', label: 'Case', records: 6_780 },
    ],
    mapping: [
      row('Contact', 'Contact.Id', 'customer_id', 'identifier', 'hashed'),
      row('Contact', 'Contact.Email', 'email', 'identifier', 'dropped'),
      row('Contact', 'Contact.Name', 'name', 'identifier', 'dropped'),
      row('Contact', 'Contact.MailingPostalCode', 'region', 'quasi', 'generalized'),
      row('Contact', 'Contact.Birthdate', 'age_group', 'quasi', 'generalized'),
      row('Account', 'Account.Industry', 'segment', 'attribute', 'exported'),
      row('Opportunity', 'Opportunity.Amount', 'revenue', 'attribute', 'exported'),
      row('Case', 'Case.Status', 'service_case', 'attribute', 'exported'),
    ],
  },
  {
    id: 'dynamics-365',
    name: 'Microsoft Dynamics 365',
    short: 'Dynamics 365',
    category: 'CRM / ERP',
    kind: 'cloud',
    auth: {
      method: 'App-Registrierung (OAuth 2.0)',
      fields: [
        { id: 'url', label: 'Umgebungs-URL', value: 'https://demo.crm4.dynamics.example' },
        { id: 'tenant', label: 'Tenant-ID', value: '00000000-demo-0000-0000-000000000000' },
        { id: 'clientId', label: 'Client-ID', value: 'demo-app-id' },
        { id: 'secret', label: 'Client-Secret', value: 'demo-secret', secret: true },
      ],
    },
    objects: [
      { id: 'contacts', label: 'contacts', records: 11_200 },
      { id: 'salesorders', label: 'salesorders', records: 38_400 },
      { id: 'incidents', label: 'incidents', records: 5_900 },
    ],
    mapping: [
      row('contacts', 'contacts.contactid', 'customer_id', 'identifier', 'hashed'),
      row('contacts', 'contacts.emailaddress1', 'email', 'identifier', 'dropped'),
      row('contacts', 'contacts.address1_postalcode', 'region', 'quasi', 'generalized'),
      row('contacts', 'contacts.birthdate', 'age_group', 'quasi', 'generalized'),
      row('salesorders', 'salesorders.totalamount', 'order_value', 'attribute', 'exported'),
      row('incidents', 'incidents.casetypecode', 'service_case', 'attribute', 'exported'),
    ],
  },
  {
    id: 'odoo',
    name: 'Odoo',
    short: 'Odoo',
    category: 'ERP',
    kind: 'db',
    auth: {
      method: 'XML-RPC mit API-Schlüssel',
      fields: [
        { id: 'url', label: 'Server-URL', value: 'https://odoo.demo.example' },
        { id: 'db', label: 'Datenbank', value: 'demo' },
        { id: 'user', label: 'Benutzer', value: 'export@demo.example' },
        { id: 'key', label: 'API-Schlüssel', value: 'demo-key', secret: true },
      ],
    },
    objects: [
      { id: 'res.partner', label: 'res.partner', records: 8_700 },
      { id: 'sale.order', label: 'sale.order', records: 21_300 },
    ],
    mapping: [
      row('res.partner', 'res.partner.id', 'customer_id', 'identifier', 'hashed'),
      row('res.partner', 'res.partner.email', 'email', 'identifier', 'dropped'),
      row('res.partner', 'res.partner.zip', 'region', 'quasi', 'generalized'),
      row('sale.order', 'sale.order.amount_total', 'order_value', 'attribute', 'exported'),
      row('sale.order', 'sale.order.date_order', 'order_date', 'attribute', 'exported'),
    ],
  },
];
