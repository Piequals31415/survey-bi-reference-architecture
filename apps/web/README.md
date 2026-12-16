# Web-Frontend

Statische Oberfläche des Prototyps (React, TypeScript, Vite). Sie zeigt das Zonenmodell, die Rollenansichten A–D, die Pipeline, das Privacy Gate und die Evaluation. Fachlogik enthält das Frontend nicht: Alle Zahlen stammen aus dem Datenpaket nach [contracts/demo-data](../../contracts/demo-data/README.md).

## Entwicklung

Voraussetzung: Node.js ≥ 20.

```bash
npm install
npm run dev            # Entwicklungsserver
npm test               # Vitest
npm run lint           # ESLint
npm run format:check   # Prettier
npm run build          # Typprüfung + Build nach dist/
npm run demo-data      # Beispieldaten neu erzeugen
```

## Ansichten

| Route                   | Inhalt                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#/`                    | Überblick mit Architekturdiagramm und Verknüpfungsmodi                                                                                                                    |
| `#/zone/a` … `#/zone/d` | Rollenansichten nach [ARCHITEKTUR.md §9.1](../../docs/ARCHITEKTUR.md#91-mandanten-und-rollen), jeweils mit „Diese Rolle sieht nicht“                                      |
| `#/pipeline`            | Stufen 1–8 mit Protokoll und Lineage                                                                                                                                      |
| `#/gate`                | Tabelle vor und nach dem Privacy Gate (synthetisches Erklärbeispiel)                                                                                                      |
| `#/evaluation`          | Experiment in einfacher Sprache: zwei Leitfragen, Ablauf mit durchklickbarer Wiederholung, Ergebnisse; Datenquelle echte Daten (GSS) oder Simulator (`?quelle=simulator`) |
| `#/connect/erp`         | Demo: Anbindung einer ERP-/CRM-Quelle (SAP, Salesforce, Dynamics, Odoo) – ohne echte Verbindung                                                                           |
| `#/connect/survey`      | Demo: Anbindung eines Umfrage-Tools (Qualtrics, LimeSurvey, Google Forms, SurveyMonkey) mit Fragen-Mapping                                                                |

Mandant, Modus und k stehen in der URL (`#/zone/d?t=online_shop&m=M2&k=10`), jede Ansicht ist damit verlinkbar.

## Quellen anbinden (Demo)

Ein Assistent zeigt, wie eine neue Quelle angebunden würde: System wählen, Zugangsdaten (vorbelegte Demo-Werte), Mapping-Vorschau, simulierte Prüfungen. Es wird nichts kontaktiert oder übertragen. Verbundene Demo-Quellen erscheinen gestrichelt mit „Demo“-Tag in der Architektur der Startseite und lassen sich wieder entfernen; gespeichert wird nur diese Liste im Browser (`localStorage`). Das gilt für ERP-/CRM-Quellen (Zone A) und Umfrage-Tools (Zone B, mit Fragen- und Feld-Mapping inkl. erkannter Skalen). Kataloge: `src/connect/erp.ts`, `src/connect/survey.ts`.

## Guide-Modus

Die Ansichten sind bewusst knapp beschriftet. Der Schalter **Guide** in der Kopfzeile blendet Erklärungen zu allen Bereichen ein (gestrichelte Hinweise, plus eine Einführung unter der Kopfzeile). Die Texte stehen zentral in `src/guide/content.ts`; der Zustand bleibt im Browser gespeichert (`localStorage`, Standard: aus).

## Auslieferung ohne Server

- **Hash-Routing** und `base: './'`: Die Seite funktioniert unter jedem Unterpfad, z. B. GitHub Pages.
- **Keine externen Ressourcen:** keine CDNs, Schrift _Inter_ ist lokal gebündelt.
- **Datenpaket als Modul:** Das JSON wird beim Build in das Bundle eingebettet (Alias `@demo-data`), es gibt kein `fetch`. Eingebunden wird der Pipeline-Export `public/data/demo-data.json` ([demo-export](../../services/methods/packages/demo-export/README.md)), ohne ihn die Beispieldaten aus `contracts/`. `DEMO_DATA_PATH=/pfad/demo-data.json npm run build` erzwingt ein anderes Paket.
- Die Einzeldatei für den Offline-Start per Doppelklick erzeugt der Build aus #20.

## Designsystem

Eigene Umsetzung im Stil von Mozillas Acorn, ohne deren Logos, Icons oder Markennamen (`src/design/`):

- Tokens als CSS-Variablen (`tokens.css`): Violett/Blau als Akzent, Ink/Grau für Text und Flächen, Grün/Gelb/Rot für Status, 4-px-Raster, Radien 4/8 px
- Hell- und Dunkelmodus nach `prefers-color-scheme`, umschaltbar in der Kopfzeile
- Komponenten (`components/`): Button, Karte, Tabelle, Tabs, Badge/Status-Pill, Hinweisbox, Schalter, Auswahlfeld, segmentierte Auswahl, Kennzahl-Kachel, Icons
- Diagramme als eigenes SVG (`src/charts/`); die Diagrammfarben sind für Farbsehschwächen geprüft
- Eine eigene Showcase-Seite gibt es nicht; Tokens und Komponenten sind direkt im Code dokumentiert
- Barrierefreiheit: Tastaturbedienung (Tabs, Radiogruppen), ARIA-Rollen, sichtbare Fokusringe, Sprunglink
