# evaluation

Experiment-Runner für das Simulationsexperiment aus [EVALUATIONSDESIGN.md](../../../../docs/EVALUATIONSDESIGN.md). Er nutzt ausschließlich `methods-core` und den `simulator` – evaluierter Code ist ausgelieferter Code. Ergebnisse: [docs/ERGEBNISSE.md](../../../../docs/ERGEBNISSE.md).

Zwei Datenquellen (`--source`):

| Quelle | Daten | Ergebnisse |
|---|---|---|
| `simulator` (Standard) | fiktiver Mandant Stadtwerke Musterstadt aus dem Simulator | `results/` |
| `gss` | echte Befragte des General Social Survey 1972–2024 als Grundgesamtheit, Ausfälle simuliert (Plasmode, [DATENQUELLE.md](../../../../docs/DATENQUELLE.md)) | `results/gss/` |

## Aufruf

Aus dem Projektwurzelverzeichnis:

```bash
uv run --project services/methods evaluate pilot   --workers 8 --out results   # R = 20, beide Blöcke, Laufzeit
uv run --project services/methods evaluate block-a --workers 8 --out results   # R = 1 000 (24 000 Analysen)
uv run --project services/methods evaluate block-b --workers 8 --out results   # R = 200 (2 400 Analysen)
uv run --project services/methods evaluate report  --out results                # Tabellen, Grafiken, JSON neu bauen
```

Echte Daten (GSS): einmalig herunterladen und aufbereiten, dann dieselben Befehle mit `--source gss`:

```bash
uv run --project services/methods evaluate gss-data                                        # lädt nach data/gss/, prüft SHA-256
uv run --project services/methods evaluate pilot   --source gss --workers 8 --out results  # → results/gss/pilot
uv run --project services/methods evaluate block-a --source gss --workers 8 --out results  # → results/gss/block-a
uv run --project services/methods evaluate block-b --source gss --workers 8 --out results  # → results/gss/block-b
```

Optionen: `--source simulator|gss`, `--reps R` (Replikationen), `--workers N` (Prozesse), `--m` (Imputationen, Standard 20). Die Rohdaten des GSS liegen nicht im Repository; `GSS_DATA_DIR` wählt einen anderen Ablageort als `data/gss/`.

## Ablauf je Replikation

1. **Daten:** Simulator mit den festen Parametern aus §2, Seed `20260 + r`. Bei `--source gss` zieht `simulator.plasmode` mit demselben Seed Einladung, Teilnahme, Lücken und Einwilligung auf der GSS-Grundgesamtheit (`evaluation.gss`); die Rollen der Variablen legt `evaluation.design.GSS` fest. Je Mechanismus und Replikation entsteht genau ein Datensatz, auf den alle Methoden angewendet werden (Common Random Numbers). Da der Seed nicht vom Mechanismus abhängt, sind auch die Kund:innen in MCAR, MAR und MNAR identisch. Block B verwendet die MAR-Datensätze.
2. **Aufbereitung wie in der Plattform** (`prepare.py`):
   - Pseudonyme an der Quelle: HMAC-SHA256 über die Kundennummer mit dem Schlüssel des Treuhänders; Klar-IDs erreichen die Analysedaten nie.
   - Stufe 2: Speeder und Straightliner (`flag_quality`) werden ausgeschlossen. Stufe 4: Befragungseinwilligung.
   - **M1:** alle Teilnehmenden. **M2:** nur Teilnehmende mit Verknüpfungseinwilligung, über das Pseudonym mit Zone A verknüpft.
3. **Methoden** (`replication.py`): CC, Hot-Deck in Region × Tarif, MICE ohne CRM (Bearbeitungszeit und Fragebogenmerkmale), MICE mit CRM (zusätzlich Alter, Vertragslaufzeit in Monaten, Verbrauch; nur M2). MICE mit m = 20, 10 Iterationen, PMM, Zusammenführung nach Rubin mit Freiheitsgraden nach Barnard & Rubin. Raking auf Region, Tarif und Altersgruppe mit den Randverteilungen aus Zone A.
4. **Block B:** Veröffentlicht werden die θ₃-Tabelle (Region × Tarif) und die Kreuztabelle Region × Tarif × Altersgruppe × Laufzeitklasse, mit Privacy Gate (k = 3, 5, 10) und ohne. Bei MICE ist der Wert einer Person der Mittelwert ihrer m Imputationen – das Zellmittel entspricht damit dem gepoolten Schätzer. Der Angreifer (`methods_core.attack`) kennt die Analysepopulation mit ihren Quasi-Identifikatoren; gezählt wird eine Offenlegung nur, wenn die abgeleitete Bewertung der wahren Gesamtbewertung entspricht.

### Annahme zu M1

Ohne Verknüpfung fehlen Region, Tarif und Altersgruppe zunächst. Angenommen wird, dass sie – zusammen mit der Vertragslaufzeit-Klasse – **im Fragebogen als Selbstauskunft** erhoben werden (im Simulator fehlerfrei). Sie stehen damit allen Teilnehmenden zur Verfügung: als Hot-Deck-Klassen, Raking-Variablen, Prädiktoren von „MICE ohne CRM“ und Dimensionen der veröffentlichten Tabellen. CRM-Merkmale im engeren Sinn sind exaktes Alter, Laufzeit in Monaten und Verbrauch; sie erfordern M2.

## Reproduzierbarkeit und Fortsetzen

- Methoden-Zufall: eigener Strom je (Replikation, Mechanismus, Methode), unabhängig von Reihenfolge und Worker-Zahl. Gleicher Seed ergibt identische Rohdaten und Kennzahlen (Test).
- Jede Arbeitseinheit (Mechanismus, Replikation) schreibt atomar ein Teilstück nach `<out>/<block>/parts/`. Ein abgebrochener Lauf wird mit demselben Befehl fortgesetzt; vorhandene Teilstücke werden übersprungen. Teilstücke mit anderen Einstellungen werden abgelehnt.
- Prozesse laufen mit je einem BLAS-Thread; parallelisiert wird über Prozesse.

## Ausgabe

```
results/
├── block-a/  raw.parquet  metrics.csv  metrics_cells.csv  meta.json  figures/nested_loop.png
├── block-b/  raw.parquet  metrics.csv  meta.json  figures/suppression_vs_disclosure.png
├── pilot/    wie oben mit R = 20, dazu runtime.json (Hochrechnung)
├── hypotheses.json        Prüfregeln H1–H6 mit Einzelergebnissen
├── web/evaluation.json    Export für das Web-Frontend
└── gss/                   dieselbe Struktur für die echten Daten (--source gss)
```

- `meta.json`: Datenquelle (bei GSS mit Release, Prüfsumme des Archivs und Inhalts-Hash der Grundgesamtheit), Einstellungen, Seeds, Laufzeit, Paketversionen, Git-Commit.
- `metrics.csv` (Block A): je Mechanismus × Methode × Gewichtung × Schätzziel Bias, EmpSE, RMSE, Abdeckung und relative Effizienz (RMSE relativ zu CC ohne Gewichtung), jeweils mit MCSE nach Morris et al. (2019); relative Effizienz mit gepaartem Jackknife. θ₃ ist zusammengefasst (mittlerer |Bias| der 20 Zellen, RMSE über die Zellen, mittlere Abdeckung; MCSE als quadratisches Mittel der Zell-MCSE); Einzelzellen in `metrics_cells.csv`.
- `metrics.csv` (Block B): Mittelwerte über Replikationen mit MCSE für Anteil unterdrückter (besetzter) Zellen, RMSE von θ₃ über die veröffentlichten Zellen, Populationsanteil in unterdrückten θ₃-Zellen und Offenlegungsrate mit bzw. ohne Gate.

### JSON-Export für das Web-Frontend

`results/web/evaluation.json` ist genau das Objekt `evaluation` aus [`contracts/demo-data/demo-data.schema.json`](../../../../contracts/demo-data/demo-data.schema.json) (`$defs/evaluation`); der Demo-Export (#18) übernimmt es unverändert in das Datenpaket. Abbildung:

| Schema | Quelle |
|---|---|
| `blockA[].bias`, `rmse`, `coverage`, `mcseBias`, `mcseCoverage` | `block-a/metrics.csv`; für θ3 die Zusammenfassung über die Zellen |
| `blockB[].suppressedShare` | Anteil unterdrückter besetzter Zellen beider Tabellen |
| `blockB[].informationLoss` | Populationsanteil in unterdrückten θ₃-Zellen |
| `blockB[].disclosureWithGate`, `disclosureWithoutGate` | Offenlegungsrate mit bzw. ohne Gate |
| `hypotheses[].verdict` | Prüfregeln in `report.py` (siehe [ERGEBNISSE.md](../../../../docs/ERGEBNISSE.md)) |
| `dataSource` | Herkunft, Zielgröße, Rollen der Variablen, bei GSS Zitation und Link (`report.DATA_SOURCES`) |
| `walkthrough[]` | die ersten fünf Replikationen unter MAR: Fallzahlen von Einladung bis Analyse und θ₁ je Verfahren neben der Wahrheit (aus den Daten der Replikation neu berechnet, Schätzer aus `raw.parquet`) |

Der Demo-Export übernimmt `results/web/evaluation.json` als `evaluation` und – falls vorhanden – beide Quellen als `evaluations` (echte Daten zuerst).

Ein Test validiert den Export gegen das Schema.

## Literatur

- Collins, L. M., Schafer, J. L. & Kam, C.-M. (2001): A comparison of inclusive and restrictive strategies in modern missing data procedures. *Psychological Methods*, 6(4), 330–351.
- Morris, T. P., White, I. R. & Crowther, M. J. (2019): Using simulation studies to evaluate statistical methods. *Statistics in Medicine*, 38(11), 2074–2102.
- Rücker, G. & Schwarzer, G. (2014): Presenting simulation results in a nested loop plot. *BMC Medical Research Methodology*, 14, 129.
