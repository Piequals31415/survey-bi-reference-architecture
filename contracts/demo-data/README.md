# Datenvertrag: Demo-Datenpaket

Das Web-Frontend ([apps/web](../../apps/web/README.md)) liest genau ein JSON-Dokument nach [`demo-data.schema.json`](demo-data.schema.json) (JSON Schema 2020-12).

| Datei | Inhalt |
|---|---|
| `demo-data.schema.json` | Schema, Version 1.x |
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
```

## Regeln

- **Zone D enthält nur Ausgaben nach dem Privacy Gate.** Unterdrückte Zellen tragen weder Fallzahl noch Schätzer (`n`, `mean`, `ciLow`, `ciHigh` = `null`); das Schema erzwingt das.
- **Zone A enthält keine Klardatensätze**, nur Schema, Feldeinstufung und Kennzahlen.
- `meta.source = "example"` kennzeichnet illustrative Werte; die Oberfläche weist dann darauf hin.

## Beispieldaten und echter Export

Die Beispieldaten orientieren sich an den Kategorien des Simulators und am [Evaluationsdesign](../../docs/EVALUATIONSDESIGN.md), stammen aber nicht aus einem Pipeline-Lauf. Die Demo-Pipeline (#18) erzeugt das Paket später mit `methods-core` nach genau diesem Schema und setzt `meta.source = "pipeline"`. Die Tests in `apps/web` validieren das eingebundene Paket gegen das Schema.
