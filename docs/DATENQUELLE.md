# Datenquelle: General Social Survey 1972–2024

Das Simulationsexperiment ([EVALUATIONSDESIGN.md](EVALUATIONSDESIGN.md)) läuft zusätzlich zum eigenen Simulator auf **echten, öffentlich zugänglichen Personendaten**. Dieses Dokument beschreibt Herkunft, Lizenz, Aufbereitung und die Rolle jeder Variable.

## Zitation

> Davern, Michael; Bautista, Rene; Freese, Jeremy; Herd, Pamela; and Morgan, Stephen L. *General Social Survey 1972–2024* [Machine-readable data file]. Principal Investigator, Michael Davern; Co-Principal Investigators, Rene Bautista, Jeremy Freese, Pamela Herd and Stephen L. Morgan. NORC ed. Chicago: NORC at the University of Chicago, 2026. 1 datafile and 1 codebook (2024 Release 3a). <https://gss.norc.org/get-the-data>

| | |
|---|---|
| Datensatz | GSS 1972–2024 Cross-Sectional Cumulative Data, Release 3a (Juli 2026), Stata-Format |
| Herausgeber | NORC at the University of Chicago, gefördert von der National Science Foundation |
| Download | <https://gss.norc.org/content/dam/gss/get-the-data/documents/stata/GSS_stata.zip> (ohne Login) |
| Datei im Archiv | `GSS_stata/gss7224_r3a.dta` (75 699 Befragte, 6 943 Variablen) |
| SHA-256 des Archivs | `d4fd4e5057d53d6023e55d5114685430321c3ab00ef2bc11099c2358efc65dfe` |
| Abgerufen | 16.12.2026 |

## Lizenz und Weitergabe

NORC stellt die Daten frei zum Download bereit; Nutzende verpflichten sich zu „responsible use of all data, software and documentation“ ([Terms and Conditions](https://gss.norc.org/terms-and-conditions.html)). Eine offene Lizenz (z. B. Creative Commons) gibt es nicht, und die Bedingungen regeln die Weitergabe der Rohdaten nicht ausdrücklich. **Die Rohdaten werden deshalb nicht eingecheckt.** Im Repository liegen nur das Download-Skript mit Prüfsumme, die Aufbereitung und aggregierte Ergebnisse (Schätzer, Kennzahlen) unter [`results/gss/`](../results/gss/).

## Abruf und Aufbereitung

```bash
uv run --project services/methods evaluate gss-data
```

Der Befehl (`evaluation.gss.prepare_data`) lädt das Archiv nach `data/gss/` (durch `.gitignore` ausgeschlossen; anderer Ort über `GSS_DATA_DIR`), prüft die SHA-256-Prüfsumme und bricht bei Abweichung ab, liest nur die benötigten Variablen und schreibt `population.parquet` und `population.json` (Filterprotokoll, Inhalts-Hash). Gleiches Archiv ergibt dieselbe Grundgesamtheit; der Inhalts-Hash `1333797762d12226bd83c9401e6c1d00db54f13c6503615c7f45cdea11cb52cd` steht in jeder `meta.json` des Laufs.

### Filter

Alle Jahrgänge 1972–2024 werden verwendet. Aufgenommen wird, wer in allen genutzten Variablen einen gültigen Wert hat; die GSS-Codes für „don't know“, „no answer“, „iap“ usw. sind fehlend. Die GSS-Gewichte werden nicht verwendet: Die Grundgesamtheit ist die Menge dieser Befragten, nicht die US-Bevölkerung.

| Schritt | Personen |
|---|---|
| GSS 1972–2024, alle Befragten | 75 699 |
| `satfin` gültig | 71 013 |
| `region` gültig | 71 013 |
| `sex` gültig | 70 883 |
| `degree` gültig | 70 714 |
| `happy`, `finrela`, `finalter`, `class` gültig (`class` = 5 „no class“ gilt als fehlend) | 67 719 |
| `age`, `educ`, `realinc` gültig | **60 852** |

Die meisten Ausfälle betreffen `satfin` (2002–2006 nur in einem Teil der Fragebogenversionen gestellt) und `realinc` (Einkommen verweigert oder unbekannt).

## Variablen und Rollen

Die echten Befragten übernehmen die Rolle des Kundenstamms. Merkmale, die ein Unternehmen im CRM führen würde, übernehmen die „Unternehmensdaten“; die Antworten im Fragebogen bleiben Antworten.

| Rolle in der Plattform | Simulator | GSS-Variable(n) | Aufbereitung |
|---|---|---|---|
| Zielgröße (θ₁–θ₃) | Gesamtzufriedenheit 1–5 | `satfin` – Zufriedenheit mit der finanziellen Lage | umgepolt: 3 = pretty well, 2 = more or less, 1 = not at all satisfied |
| θ₂ | Top-2-Box (4–5) | `satfin` = 3 | Top-Box („pretty well satisfied“) |
| weitere Antworten (Imputationsmodell, Straightliner-Prüfung) | NPS, fünf Likert-Items | `happy`, `finrela`, `finalter`, `class` | so gepolt, dass größer = besser/höher |
| Region | 5 Stadtteile | `region` | 4 Census-Regionen |
| Segment (θ₃ = Region × Segment) | Tarif (4) | `degree` | 5 Abschlüsse: unter High School, High School, Junior College, Bachelor, Graduate |
| Altersgruppe | aus Alter | `age` | dieselben Grenzen: bis 35, 36–50, 51–65, über 65 |
| vierte Dimension der Kreuztabelle | Vertragslaufzeit-Klasse (3) | `realinc` | Einkommensklasse: Terzile der Grundgesamtheit |
| weiteres Fragebogenmerkmal (M1) | – | `sex` | männlich, weiblich |
| CRM-Merkmale im engeren Sinn (nur M2) | Alter, Laufzeit in Monaten, Verbrauch | `age`, `educ`, `realinc` | exaktes Alter, Schuljahre, Log des Familieneinkommens in konstanten Dollar |
| Raking-Ränder | Region, Tarif, Altersgruppe | `region`, `degree`, Altersgruppe, `sex` | Randverteilungen der Grundgesamtheit |

### Begründung der Wahl

- **`satfin` statt `satjob`:** `satjob` wird nur Erwerbstätigen gestellt und fehlt bei 28 % der Befragten; `satfin` wird allen gestellt und ist für 94 % gültig. Damit ist die Zielgröße für die ganze Grundgesamtheit definiert, wie es die Schätzziele verlangen. Zugleich hängt `satfin` deutlich mit Einkommen (Spearman ρ = 0,32), Alter (0,16) und Bildung zusammen – genau die Merkmale, von denen unter MAR die Teilnahme abhängt. Der Nachteil ist die Skala mit nur drei Stufen; Bias und RMSE sind deshalb in Punkten auf der Skala 1–3 zu lesen, nicht 1–5.
- **Vier statt neun Regionen:** Release 3a enthält in `region` für alle Jahrgänge nur noch die vier Census-Regionen; die neun Divisions (`region_7222`) enden 2022. Mit vier Regionen bleiben alle Jahrgänge erhalten, und die Struktur entspricht genau der des Simulators: **4 × 5 = 20 Segmente** für θ₃ und **4 × 5 × 4 × 3 = 240 Zellen** in der Kreuztabelle von Block B (Simulator: 5 × 4 = 20 und 5 × 4 × 4 × 3 = 240). Unterschiede in der Geheimhaltung beruhen damit auf den Daten, nicht auf einer anderen Tabellengröße.
- **Bildungsabschluss als Segment:** Er hängt von den verfügbaren Merkmalen am stärksten mit `satfin` zusammen und ist wie der Tarif eine kleine, feste Zahl von Gruppen.
- **Echte Zusatzantworten:** `happy`, `finrela`, `finalter` und `class` sind in fast allen Jahrgängen erhoben und mit `satfin` korreliert (ρ = 0,14 bis 0,43). Sie spielen die Rolle der übrigen Fragebogenitems.

## Was simuliert wird und was echt ist

| Echt (GSS) | Simuliert (`simulator.plasmode`) |
|---|---|
| alle Antworten, alle Merkmale, ihre Verteilungen und Zusammenhänge | Einladung (≈ 5 000 von 60 852, einfache Zufallsstichprobe) |
| die Wahrheit θ₁, θ₂, θ₃ (Werte aller 60 852 Personen) | Teilnahme (Rücklauf 0,25) nach MCAR, MAR oder MNAR |
| | Speeder und Straightliner (5 % / 3 %), deren Antworten ersetzt werden |
| | Item-Nonresponse (5 % je Frage) nach demselben Mechanismus |
| | Bearbeitungszeit, Verknüpfungseinwilligung (60 %) |

Die Regeln sind dieselben wie im Simulator: Unter MAR hängt die Teilnahme mit 0,5 · Alter + 0,3 · log Einkommen + 0,3 · Bachelor oder höher ab (alle standardisiert; Simulator: Alter, Vertragslaufzeit, Öko-Tarif), unter MNAR zusätzlich mit Stärke 0,8 von der standardisierten echten Antwort. Die Verknüpfungseinwilligung ist wie im Simulator bei Zufriedenen wahrscheinlicher (Effekt 0,4).

Mit rund 5 000 Einladungen entspricht die Stichprobe der des Simulators (≈ 1 250 Teilnehmende). Die Ergebnisse beider Quellen unterscheiden sich daher in den Daten, nicht im Stichprobenumfang.

## Grenzen

- Die Befragten von 50 Jahren werden gemeinsam als ein Kundenstamm behandelt; zeitliche Veränderungen spielen keine Rolle.
- Die Grundgesamtheit ist eine Auswahl aus den GSS-Befragten mit vollständigen Angaben, keine repräsentative Abbildung der USA.
- Nur die Daten sind echt, nicht der Ausfallprozess: Teilnahme, Einwilligung und Lücken folgen weiterhin angenommenen Modellen.
