# Datenbank: Schemas, Rollen und Rechte

Dieses Dokument beschreibt, wie das Zonenmodell ([ARCHITEKTUR.md, Abschnitt 5](ARCHITEKTUR.md#5-zonenmodell)) in PostgreSQL umgesetzt ist. Die Trennung der Vertrauenszonen wird durch Datenbankrechte erzwungen, nicht nur per Konvention (Prinzipien P1–P3, Anforderungen R1 und R3).

## Grundprinzip: Push stromabwärts

Daten fließen nur in Richtung BI: A und B → C → D. Eine Zone übergibt Daten, indem sie in den Eingang der nachgelagerten Zone **schreibt**. Lesen darf sie dort nichts. Keine Rolle hat Lesezugriff auf eine vorgelagerte Zone. Damit kann z. B. die BI-Rolle (Zone D) technisch weder Befragungsantworten (Zone B) noch Identitäten (Zone A) abfragen.

## Rollen

Alle Rollen sind Gruppenrollen ohne Login (`NOLOGIN`). Login-Rollen für die Dienste werden später als Mitglieder dieser Gruppenrollen angelegt.

| Rolle | Zweck |
|---|---|
| `schema_owner` | Besitzt alle Schemas und Objekte. Einzige Rolle, die Tabellen anlegen oder ändern darf (DDL); Migrationen laufen später über diese Rolle. |
| `control_plane` | Plattform-Service: Lese- und Schreibzugriff auf die Control Plane, Anlegen neuer Mandanten. |
| `zone_a` | Zone A – Unternehmen |
| `zone_b` | Zone B – Forschung |
| `zone_c` | Zone C – Treuhänder |
| `zone_d` | Zone D – BI |

## Schemas

| Schema | Zone | Inhalt |
|---|---|---|
| `control` | – | Control Plane: Mandanten, Läufe, Audit-Log, Einwilligungsregister (Tabellen folgen mit dem Plattform-Service) |
| `<mandant>__zone_a` | A | Unternehmensdaten einschließlich Identitäten |
| `<mandant>__zone_b` | B | Antworten, Paradaten, Einwilligungen |
| `<mandant>__zone_c_inbox` | C | Eingang des Treuhänders: pseudonymisierte Exporte aus A und B |
| `<mandant>__zone_c` | C | Verknüpfte Daten und Zwischenstände der Methodik |
| `<mandant>__zone_d` | D | Ausgaben des Privacy Gate, Data Mart |

Der Eingang von Zone C ist ein eigenes Schema, damit A und B dort zwar Exporte ablegen, aber nicht in die verknüpften Daten von Zone C schreiben können.

### Namensschema für Mandanten

Jeder Mandant erhält fünf Schemas nach dem Muster **`<mandant>__<zone>`**, z. B. `stadtwerke_musterstadt__zone_a`.

- Die Mandantenkennung besteht aus Kleinbuchstaben, Ziffern und einzelnen Unterstrichen, beginnt mit einem Buchstaben und ist höchstens 40 Zeichen lang (regulärer Ausdruck `^[a-z][a-z0-9]*(_[a-z0-9]+)*$`).
- Der doppelte Unterstrich trennt Mandant und Zone eindeutig, da er in der Kennung nicht vorkommen darf.
- Die Längenbegrenzung hält den Schemanamen unter der PostgreSQL-Grenze von 63 Zeichen.

Beim ersten Start werden die beiden Demo-Mandanten `stadtwerke_musterstadt` und `online_shop` angelegt.

## Rechtematrix

S = `SELECT`, I = `INSERT`, U = `UPDATE`, D = `DELETE`, – = kein Zugriff

| Rolle | `control` | `zone_a` | `zone_b` | `zone_c_inbox` | `zone_c` | `zone_d` |
|---|---|---|---|---|---|---|
| `control_plane` | S I U D | – | – | – | – | – |
| `zone_a` | – | S I U D | – | I | – | – |
| `zone_b` | – | – | S I U D | I | – | – |
| `zone_c` | – | – | – | S D | S I U D | I |
| `zone_d` | – | – | – | – | – | S I U D |

Ergänzend gilt:

- Keine Zonenrolle darf Tabellen anlegen, ändern oder leeren (`CREATE`, `ALTER`, `TRUNCATE`); das ist `schema_owner` vorbehalten.
- Sequenzen sind dort nutzbar, wo `INSERT` erlaubt ist.
- `PUBLIC` hat weder Verbindungsrecht auf die Datenbank noch Zugriff auf das Schema `public`. Funktionen sind nicht mehr automatisch für alle ausführbar.
- Die Rechte werden als *Default Privileges* von `schema_owner` vergeben. Sie gelten damit automatisch für jede Tabelle, die später in diesen Schemas angelegt wird.

## Mandanten anlegen

```sql
SELECT control.provision_tenant('neuer_mandant');
```

Die Funktion legt die fünf Schemas an und vergibt die Rechte gemäß Matrix. Sie ist idempotent, prüft die Mandantenkennung und darf nur von `control_plane` (und Superusern) ausgeführt werden. Ein neuer Mandant erfordert damit keine Codeänderung (R5).

## Initialisierung

Die Skripte unter `infra/postgres/init/` laufen beim ersten Start von `docker compose up` automatisch in alphabetischer Reihenfolge:

| Skript | Inhalt |
|---|---|
| `01_roles.sql` | Rollen, Rechte auf Datenbankebene, Einschränkung von `PUBLIC` |
| `02_control.sql` | Schema `control` und Funktion `control.provision_tenant` |
| `03_tenants.sql` | Demo-Mandanten |

PostgreSQL führt diese Skripte nur aus, wenn das Datenverzeichnis leer ist. Nach Änderungen an den Skripten muss die Datenbank neu angelegt werden (löscht alle Daten):

```bash
docker compose down -v
docker compose up -d
```

## Rechte prüfen

```bash
infra/postgres/test-privileges.sh
```

Das Skript `infra/postgres/tests/privileges.sql` legt in einer Transaktion einen Testmandanten mit je einer Probetabelle pro Schema an und prüft anschließend die vollständige Rechtematrix: Jede Rolle versucht `SELECT`, `INSERT`, `UPDATE` und `DELETE` auf jedem Schema. Unzulässige Zugriffe müssen mit einem Rechtefehler (`SQLSTATE 42501`) scheitern, zulässige gelingen. Zusätzlich wird geprüft, dass Zonenrollen keine Tabellen anlegen dürfen, nur `control_plane` Mandanten anlegt, ungültige Mandantenkennungen abgewiesen werden, `PUBLIC` keine Verbindung erhält und die Demo-Mandanten existieren. Zum Schluss wird ein Lesezugriff von Zone D auf Zone A beispielhaft vorgeführt. Die Transaktion wird zurückgerollt, die Datenbank bleibt unverändert.

Weicht ein Zugriff von der Matrix ab, wird er einzeln gemeldet und das Skript endet mit einem Fehlercode.

## Grenzen der Umsetzung

- **Logische statt organisatorischer Trennung:** Alle Zonen liegen in einer Datenbank (siehe ARCHITEKTUR.md, Abschnitt 9.3). Ein Superuser kann weiterhin alles lesen.
- **Rollen je Zone, nicht je Mandant:** Die Rolle `zone_a` hat Zugriff auf die Zone-A-Schemas aller Mandanten. Die Trennung zwischen Mandanten übernimmt der Plattform-Service. Eigene Rollen je Zone und Mandant sind eine mögliche Ausbaustufe.
- **Metadaten sind sichtbar:** Über den Systemkatalog (`pg_catalog`) kann jede Rolle Schema- und Tabellennamen anderer Zonen sehen, nicht aber deren Inhalte.
