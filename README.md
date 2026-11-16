# Referenzarchitektur zur Integration von Befragungs- und Unternehmensdaten

Prototyp zur Hausarbeit im Modul **Online-Marktforschung**.

Das Projekt zeigt, wie sich Befragungsdaten (Surveys) und Unternehmensdaten (CRM, ERP, Transaktionen) für Business-Intelligence-Auswertungen verknüpfen lassen, ohne die Grundprinzipien der Marktforschung zu verletzen:

- **Anonymität** der Befragten
- **Einwilligung** und Zweckbindung
- **Trennungsgebot** zwischen Marktforschung und forschungsfremden Tätigkeiten

Methodisch folgt die Arbeit dem Ansatz der **Design Science Research**: Die Referenzarchitektur ist das Artefakt, dieser Prototyp ihre Instanziierung.

Die Architektur ist in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) beschrieben.

## Status

Frühe Projektphase – aktuell existiert nur ein minimales Grundgerüst.

## Projektstruktur

| Verzeichnis | Inhalt |
|---|---|
| `apps/web/` | Frontend (React) |
| `services/platform/` | Plattform-Service (Spring Boot) |
| `services/methods/` | Methoden-Service, Simulator und Evaluation (Python) |
| `contracts/` | API-Verträge (OpenAPI) |
| `infra/` | Infrastruktur (Datenbank-Initialisierung, Reverse Proxy) |
| `docs/` | Dokumentation |

## Schnellstart

Voraussetzung: Docker mit Docker Compose.

```bash
cp .env.example .env    # optional, sonst greifen die Standardwerte
docker compose up -d
docker compose ps       # postgres sollte "healthy" sein
```

## Konventionen

Siehe [docs/KONVENTIONEN.md](docs/KONVENTIONEN.md).
