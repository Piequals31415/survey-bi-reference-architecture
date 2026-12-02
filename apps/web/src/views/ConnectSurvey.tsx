import { ConnectWizard } from '../connect/ConnectWizard';
import { SURVEY_CONNECTORS } from '../connect/survey';
import { fmtInt } from '../lib/format';
import { PageHeader } from './shared';

export function ConnectSurvey() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Zone B · Demo"
        eyebrowIcon="plug"
        title="Umfrage-Tool anbinden"
        lead="Vorschau – ohne echte Verbindung."
      />
      <ConnectWizard
        zone="b"
        connectors={SURVEY_CONNECTORS}
        targetLabel="Item / Feld"
        checks={(c, objects) => {
          const has = (id: string) => objects.some((o) => o.id === id);
          return [
            `Verbindung zu ${c.name} aufbauen`,
            has('questions') ? 'Fragebogen lesen und Skalen erkennen' : 'Fragebogen lesen',
            ...(has('consent') ? ['Einwilligungen zuordnen'] : []),
            ...(has('metadata') ? ['Kundenreferenz pseudonymisieren (HMAC)'] : []),
            `Probeimport: ${fmtInt(Math.max(...objects.map((o) => o.records)))} Antworten`,
          ];
        }}
      />
    </div>
  );
}
