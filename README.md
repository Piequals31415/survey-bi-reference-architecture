# Referenzarchitektur zur Integration von Befragungs- und Unternehmensdaten

Prototyp zur Hausarbeit im Modul **Online-Marktforschung**.

Das Projekt zeigt, wie sich Befragungsdaten (Surveys) und Unternehmensdaten (CRM, ERP, Transaktionen) für Business-Intelligence-Auswertungen verknüpfen lassen, ohne die Grundprinzipien der Marktforschung zu verletzen:

- **Anonymität** der Befragten
- **Einwilligung** und Zweckbindung
- **Trennungsgebot** zwischen Marktforschung und forschungsfremden Tätigkeiten

Methodisch folgt die Arbeit dem Ansatz der **Design Science Research**: Die Referenzarchitektur ist das Artefakt, dieser Prototyp ihre Instanziierung.

Die Architektur ist in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) beschrieben, die Umsetzung der Vertrauenszonen in der Datenbank in [docs/DATENBANK.md](docs/DATENBANK.md). Der Leitfaden für das Experteninterview liegt in [docs/interviews/LEITFADEN_SOLUTION_ARCHITEKT.md](docs/interviews/LEITFADEN_SOLUTION_ARCHITEKT.md), eine vereinfachte Abbildung der Architektur in [docs/abbildungen/](docs/abbildungen/).

## PoC ansehen

Ohne Installation, direkt im Browser:

- **Online:** <https://piequals31415.github.io/survey-bi-reference-architecture/>
- **Offline:** [`survey-bi-poc.html`](https://github.com/Piequals31415/survey-bi-reference-architecture/releases/latest/download/survey-bi-poc.html) herunterladen und per Doppelklick öffnen – alles ist in der einen Datei enthalten, eine Internetverbindung ist nicht nötig. Das [Release](https://github.com/Piequals31415/survey-bi-reference-architecture/releases/latest) enthält zusätzlich ein ZIP mit der Seite als Ordner (`index.html` öffnen).

Die [Kurzanleitung](docs/KURZANLEITUNG.md) beschreibt die Bedienung auf einer Seite.

Warum es nicht genügt, Befragungs- und CRM-Daten einfach zu verknüpfen, zeigt das Notebook „Woran naives Verknüpfen scheitert“: [auf GitHub](notebooks/warum-naiver-join-scheitert.ipynb) oder als [HTML-Seite](https://piequals31415.github.io/survey-bi-reference-architecture/notebooks/warum-naiver-join-scheitert.html).

## Status

Frühe Projektphase. Die Weboberfläche ([apps/web](apps/web/README.md)) ist als statischer Prototyp mit Beispieldaten nutzbar; die Datenbasis folgt aus der Demo-Pipeline.

## Projektstruktur

| Verzeichnis | Inhalt |
|---|---|
| `apps/web/` | Frontend (React, TypeScript, Vite) |
| `services/platform/` | Plattform-Service (Spring Boot) |
| `services/methods/` | Methoden-Service, Simulator und Evaluation (Python) |
| `notebooks/` | Ausgeführte Jupyter Notebooks zur Methodik, z. B. [warum ein naiver Join scheitert](notebooks/warum-naiver-join-scheitert.ipynb) |
| `contracts/` | Verträge: Datenpaket des Frontends (JSON-Schema), API-Verträge (folgt) |
| `infra/` | Infrastruktur (Datenbank-Initialisierung, Reverse Proxy) |
| `docs/` | Dokumentation |

## Schnellstart

Voraussetzung: Docker mit Docker Compose.

```bash
cp .env.example .env    # optional, sonst greifen die Standardwerte
docker compose up -d
docker compose ps       # postgres und methods sollten "healthy" sein
curl http://localhost:8000/health   # Methoden-Service
infra/postgres/test-privileges.sh   # prüft die Rechte der Vertrauenszonen
```

Beim ersten Start legt PostgreSQL Rollen und Schemas je Vertrauenszone sowie zwei Demo-Mandanten an. Die Entwicklung des Python-Teils beschreibt [services/methods/README.md](services/methods/README.md).

### Weboberfläche

```bash
cd apps/web
npm install
npm run dev
```

`npm run build` erzeugt die Seite in `dist/`, `npm run build:single` die Einzeldatei `dist-single/survey-bi-poc.html`.

### Automatisierung

| Workflow | Auslöser | Ergebnis |
|---|---|---|
| CI | Pull Request, `main` | Python-Tests und Ruff, Web-Lint, Vitest, Build und Einzeldatei |
| Pages | `main` | Deployment auf GitHub Pages |
| Release | Tag `v*` | Release mit `survey-bi-poc.html` und `survey-bi-poc-<version>.zip` |

## Konventionen

Siehe [docs/KONVENTIONEN.md](docs/KONVENTIONEN.md).
