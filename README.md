# Referenzarchitektur zur Integration von Befragungs- und Unternehmensdaten

Prototyp zur Hausarbeit im Modul **Online-Marktforschung**.

Das Projekt zeigt, wie sich Befragungsdaten (Surveys) und Unternehmensdaten (CRM, ERP, Transaktionen) für Business-Intelligence-Auswertungen verknüpfen lassen, ohne die Grundprinzipien der Marktforschung zu verletzen:

- **Anonymität** der Befragten
- **Einwilligung** und Zweckbindung
- **Trennungsgebot** zwischen Marktforschung und forschungsfremden Tätigkeiten

Methodisch folgt die Arbeit dem Ansatz der **Design Science Research**: Die Referenzarchitektur ist das Artefakt, dieser Prototyp ihre Instanziierung.

Die Architektur ist in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) beschrieben, die Umsetzung der Vertrauenszonen in der Datenbank in [docs/DATENBANK.md](docs/DATENBANK.md). Der Leitfaden für das Experteninterview liegt in [docs/interviews/LEITFADEN_SOLUTION_ARCHITEKT.md](docs/interviews/LEITFADEN_SOLUTION_ARCHITEKT.md), eine vereinfachte Abbildung der Architektur in [docs/abbildungen/](docs/abbildungen/).

## Status

Frühe Projektphase. Die Weboberfläche ([apps/web](apps/web/README.md)) ist als statischer Prototyp mit Beispieldaten nutzbar; die Datenbasis folgt aus der Demo-Pipeline.

## Projektstruktur

| Verzeichnis | Inhalt |
|---|---|
| `apps/web/` | Frontend (React, TypeScript, Vite) |
| `services/platform/` | Plattform-Service (Spring Boot) |
| `services/methods/` | Methoden-Service, Simulator und Evaluation (Python) |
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

## Konventionen

Siehe [docs/KONVENTIONEN.md](docs/KONVENTIONEN.md).
