# Projektkonventionen

## Sprache

| Bereich | Sprache |
|---|---|
| Quellcode (Bezeichner, Kommentare, Log-Meldungen) | Englisch |
| API-Verträge (Pfade, Felder) | Englisch |
| Dokumentation (`README.md`, `docs/`) | Deutsch |
| Issues, Pull Requests, Labels | Deutsch |
| Commit-Nachrichten | Deutsch |
| Texte in der Benutzeroberfläche | Deutsch |

## Commits

- Format: `<typ>: <Beschreibung im Imperativ>`, z. B. `feat: Gewichtung per Raking ergänzen`
- Typen: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`
- Bezug auf Issues im Text: `Refs #3` bzw. `Closes #3`

## Branches

- `main` ist immer lauffähig.
- Arbeit erfolgt in `feature/<issue-nr>-<kurzbeschreibung>`, z. B. `feature/4-simulator-stadtwerk`.

## Lokale Dateien

- Das Repository enthält **keine** `.gitignore`. Ignore-Regeln werden lokal in `.git/info/exclude` gepflegt.
- Editor- und Werkzeugkonfigurationen bleiben lokal und werden nicht versioniert.
- Geheimnisse liegen ausschließlich in der lokalen `.env`; versioniert wird nur `.env.example`.

## Infrastruktur

- Alle Dienste werden über `compose.yaml` im Projektwurzelverzeichnis gestartet.
- Image-Versionen werden mindestens auf die Hauptversion festgelegt.
