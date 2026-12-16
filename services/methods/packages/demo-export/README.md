# demo-export

Erzeugt das Datenpaket der statischen Web-Oberfläche ([apps/web](../../../../apps/web/README.md)) nach [contracts/demo-data](../../../../contracts/demo-data/README.md). Die Pipeline (Stufen 1–8) läuft mit dem echten `methods-core` auf den Simulatordaten beider Mandanten – evaluierter Code ist ausgelieferter Code (ARCHITEKTUR.md §9.3).

## Aufruf

Aus dem Repository-Wurzelverzeichnis:

```bash
uv run --project services/methods demo-export --out apps/web/public/data
```

| Option | Wirkung |
|---|---|
| `--out` | Zielverzeichnis, geschrieben wird `demo-data.json` |
| `--evaluation` | Evaluationsergebnisse (Standard `results/web/evaluation.json` aus #16) |
| `--evaluation-real` | Evaluation auf echten Daten (Standard `results/gss/web/evaluation.json` aus #64) |
| `--tenant` | Nur diesen Mandanten exportieren (mehrfach möglich) |
| `--m` | Anzahl Imputationen (Standard 20) |

Laufzeit etwa 30 s, Paketgröße etwa 250 KiB.

## Läufe

Je Mandant ein Lauf je Konfiguration Modus M1/M2 × k ∈ {3, 5, 10}. Imputation und Gewichtung hängen nicht von k ab und werden je Mandant und Modus einmal gerechnet; k wirkt nur im Privacy Gate.

| Stufe | Umsetzung |
|---|---|
| 1 Ingest | Simulator-Konfiguration, Quelldateien je Zone |
| 2 Validierung | `flag_quality`; Speeder und Straightliner werden ausgeschlossen (Attention Checks erzeugt der Simulator nicht) |
| 3 Harmonisierung | Mapping-Konfiguration → kanonisches Modell; Dimensionen generalisiert (Altersgruppe bzw. Bestellhäufigkeit) |
| 4 Consent-Gate | Befragungseinwilligung; in M2 zusätzlich Verknüpfungseinwilligung |
| 5 Linkage | HMAC-SHA256-Pseudonyme mit einem nur für den Lauf gültigen Schlüssel. M1 übernimmt nur die gemeinsamen Dimensionen, M2 zusätzlich CRM-Merkmale; Match-Rate nur in M2 |
| 6a–6d | `missing_summary`, `little_mcar_test`, `mice` (PMM, m = 20), `rake` an Randverteilungen aus Zone A, Rubins Regeln |
| 7 Gate | `tabulate` + `apply_gate` für Haupt- und Detailtabelle; veröffentlichte Zellen mit gepooltem gewichteten Mittelwert und KI. Leere Zellen gelten als unterdrückt. Erklärbeispiel: Stichprobe von 150 Fällen |
| 8 Bereitstellung | Zone D enthält nur die Gate-Ausgabe |

Mandantenspezifisches (Dimensionen, Labels, Einstufung der Felder) steht in `tenants.py`. Der Online-Shop kennt kein Alter; seine Detailtabelle gliedert nach Bestellhäufigkeit (Schema 1.1: `dimensions.detail`).

## Prüfungen

Der Export bricht mit Exit-Code 1 ab und schreibt nichts, wenn

- das Paket nicht gegen `demo-data.schema.json` validiert,
- R1 verletzt ist: veröffentlichte Zelle mit n < k, unterdrückte Zelle mit Werten, Kennzahl auf weniger als k Fällen, Spalte nach Kennung oder Freitext (`check_output`), Kundennummer, Antwort-ID oder Pseudonym in Zone D,
- das Paket 5 MB oder größer ist.

`tests/test_demo_export.py` belegt die Abbrüche mit manipulierten Ausgaben.

## Evaluation

Liegt `results/web/evaluation.json` vor (#16), wird es übernommen (`meta.evaluationSource = "pipeline"`). Sonst übernimmt der Export die Beispielwerte aus `contracts/demo-data/example` und setzt `evaluationSource = "example"`; die Evaluationsansicht weist dann auf vorläufige Werte hin. Liegt zusätzlich `results/gss/web/evaluation.json` vor (#64), enthält das Paket `evaluations` mit beiden Quellen, die echten Daten zuerst (Schema 1.2).
