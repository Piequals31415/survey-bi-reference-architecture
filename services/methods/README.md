# Methoden-Service

Python-Workspace (uv) mit fünf Paketen unter `packages/`:

| Paket | Inhalt |
|---|---|
| `methods-core` | Statistische Methodik (Imputation, Gewichtung, Skalen, Geheimhaltung) |
| `methods-api` | Schlanker, zustandsloser FastAPI-Wrapper um `methods-core` |
| `simulator` | Erzeugung synthetischer Mandanten einschließlich Ground Truth |
| `evaluation` | Simulationsexperiment für die Hausarbeit |
| `demo-export` | Pipeline-Lauf auf Simulatordaten, Export des Datenpakets für die statische Web-Oberfläche |

`methods-api` und `evaluation` verwenden dasselbe Workspace-Paket `methods-core`. Details: [methods-core](packages/methods-core/README.md), [Simulator](packages/simulator/README.md), [demo-export](packages/demo-export/README.md).

## Entwicklung

Voraussetzung: [uv](https://docs.astral.sh/uv/). Alle Befehle laufen in `services/methods/`.

```bash
uv sync                  # Umgebung gemäß Lockfile anlegen
uv run pytest            # Tests
uv run ruff check        # Linting
uv run ruff format       # Formatierung
uv run uvicorn methods_api.main:app --reload   # API lokal starten
```

Der Health-Endpoint antwortet unter `GET /health` (lokal Port 8000).
