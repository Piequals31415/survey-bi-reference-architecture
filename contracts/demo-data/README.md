# Datenvertrag: Demo-Datenpaket

Das Web-Frontend ([apps/web](../../apps/web/README.md)) liest genau ein JSON-Dokument nach [`demo-data.schema.json`](demo-data.schema.json) (JSON Schema 2020-12).

| Datei | Inhalt |
|---|---|
| `demo-data.schema.json` | Schema, Version 1.x (aktuell 1.2.0) |
| `example/demo-data.json` | Beispieldaten nach dem Schema |
| `scripts/generate-example.mjs` | Erzeugt die Beispieldaten deterministisch (`node scripts/generate-example.mjs`) |

## Aufbau

```
meta        Schemaversion, Erzeugungszeitpunkt, Quelle (example | pipeline)
tenants[]   Mandant mit Dimensionen (z. B. Region × Tarif), Zone A und B (laufunabhängig)
  runs[]    ein Lauf je Konfiguration (Modus M1/M2 × k ∈ {3, 5, 10})
    config    Modus, k, min-n, Verfahren, Seed, Konfigurations-Hash
    zoneA–D   je Zone nur, was die Rolle sehen darf
    pipeline  Stufen 1–8 (6a–6d) mit Protokoll und Lineage
    gate      Erklärbeispiel vor/nach dem Privacy Gate (synthetisch)
evaluation  Block A (Schätzgüte), Block B (Geheimhaltung), Hypothesen H1–H6
evaluations dieselbe Auswertung je Datenquelle (echte GSS-Daten, Simulator), optional
```

## Regeln

- **Zone D enthält nur Ausgaben nach dem Privacy Gate.** Unterdrückte Zellen tragen weder Fallzahl noch Schätzer (`n`, `mean`, `ciLow`, `ciHigh` = `null`); das Schema erzwingt das.
- **Zone A enthält keine Klardatensätze**, nur Schema, Feldeinstufung und Kennzahlen.
- `meta.source = "example"` kennzeichnet illustrative Werte; die Oberfläche weist dann darauf hin.

## Versionen

| Version | Änderung |
|---|---|
| 1.0.0 | Erste Fassung (#19) |
| 1.1.0 | Optional `meta.evaluationSource` (Herkunft des Evaluationsblocks) und `tenant.dimensions.detail` (dritte Dimension der Detailtabelle, `cell.ageGroup` trägt deren Wert; fehlt sie, gilt die Altersgruppe). Abwärtskompatibel (#18) |
| 1.2.0 | Optional `evaluations[]` (Evaluation je Datenquelle, erster Eintrag = Standardansicht), in `evaluation` optional `dataSource` (Herkunft, Zitation, Rollen der Variablen) und `walkthrough` (einzelne Replikationen Schritt für Schritt). Abwärtskompatibel (#64) |

## Beispieldaten und echter Export

Die Beispieldaten orientieren sich an den Kategorien des Simulators und am [Evaluationsdesign](../../docs/EVALUATIONSDESIGN.md), stammen aber nicht aus einem Pipeline-Lauf. Der echte Export kommt aus [demo-export](../../services/methods/packages/demo-export/README.md): Er führt die Pipeline mit `methods-core` aus, setzt `meta.source = "pipeline"`, validiert gegen dieses Schema und schreibt nach `apps/web/public/data/demo-data.json`. Die Tests in `apps/web` validieren das eingebundene Paket gegen das Schema.
