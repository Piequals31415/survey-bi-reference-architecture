import { ConnectWizard } from '../connect/ConnectWizard';
import { ERP_CONNECTORS } from '../connect/erp';
import { fmtInt } from '../lib/format';
import { PageHeader } from './shared';

export function ConnectErp() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Zone A · Demo"
        eyebrowIcon="plug"
        title="ERP / CRM anbinden"
        lead="Vorschau – ohne echte Verbindung."
      />
      <ConnectWizard
        zone="a"
        connectors={ERP_CONNECTORS}
        targetLabel="Standardfeld"
        checks={(c, objects) => [
          `Verbindung zu ${c.name} aufbauen`,
          `Schema lesen: ${objects.length} Objekte`,
          'Feldzuordnung prüfen',
          'Identifikatoren pseudonymisieren (HMAC)',
          `Probeexport: ${fmtInt(objects.reduce((s, o) => s + o.records, 0))} Datensätze`,
        ]}
      />
    </div>
  );
}
