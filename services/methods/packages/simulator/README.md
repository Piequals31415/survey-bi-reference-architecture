# Simulator

Erzeugt fiktive Mandanten mit bekannter Ground Truth: **Stadtwerke Musterstadt** und **Online-Shop GmbH**. Beide haben ein eigenes Quellschema; die Abbildung auf das gemeinsame kanonische Datenmodell erfolgt nur per Mapping-Konfiguration (R5, siehe unten). Damit lässt sich im Simulationsexperiment messen, wie gut Imputation, Gewichtung und Geheimhaltung die wahren Werte treffen.

## Aufruf

```bash
uv run simulate packages/simulator/configs/stadtwerke_musterstadt.yaml --out data/sim
uv run simulate packages/simulator/configs/stadtwerke_musterstadt.yaml --out data/sim --seed 7
uv run simulate packages/simulator/configs/online_shop.yaml --out data/sim_shop
```

Gleiche Konfiguration und gleicher Seed erzeugen identische Daten. Die verwendete Konfiguration wird als `config.yaml` neben die Daten geschrieben.

## Konfiguration

| Schlüssel | Bedeutung |
|---|---|
| `model` | Strukturmodell und Quellschema: `stadtwerk` (Standard) oder `online_shop` |
| `tenant`, `seed`, `n_customers` | Mandantenkennung, Zufallsstartwert, Anzahl Kund:innen |
| `invitation_share` | Anteil der Kund:innen, die eingeladen werden (einfache Zufallsstichprobe) |
| `response_rate` | Rücklaufquote unter den Eingeladenen |
| `missing_mechanism` | `MCAR`, `MAR` oder `MNAR` – gilt für Unit- und Item-Nonresponse |
| `mnar_strength` | Effekt der latenten Zufriedenheit (Log-Odds je Standardabweichung) auf die Teilnahme, nur bei MNAR |
| `item_nonresponse_rate` | Mittlerer Anteil fehlender Werte je Frage |
| `speeder_share`, `straightliner_share` | Anteile auffälliger Teilnehmender |
| `linkage_consent_share` | Anteil mit Einwilligung in die Verknüpfung |
| `reference_date` | Einladungsdatum |

## Ausgabe Stadtwerke Musterstadt

```
<out>/
├── zone_a/customers.csv           Kundennummer, Region, Tarif, Alter, Haushaltsgröße, Vertragslaufzeit, Verbrauch, Umsatz, Kündigung
├── zone_b/invitations.csv         Einladung ↔ Kundennummer (Stichprobenrahmen; wird an der Quelle pseudonymisiert)
├── zone_b/responses.csv           Zufriedenheit (1–5), NPS (0–10), Likert-Items item_1–item_5, Bearbeitungszeit
├── zone_b/consents.csv            Befragungs- und Verknüpfungseinwilligung
├── ground_truth/satisfaction.csv  Wahre latente Zufriedenheit, potenzielle Gesamtbewertung aller Kund:innen, Teilnahmewahrscheinlichkeit, Typ – nur für die Evaluation
└── config.yaml
```

Die Ground Truth ist nie Teil der Plattform.

## Ausgabe Online-Shop GmbH

Das Quellsystem des Shops weicht bewusst ab: deutsche Spaltennamen, Codes statt Klartext, umgekehrt codierte Likert-Skala, Millisekunden und deutsches Datumsformat.

```
<out>/
├── zone_a/kunden.csv              kd_nr, kundengruppe (1 Neukunde, 2 Stammkunde, 3 Premium), land (DE/AT/CH), plz_region (z. B. DE-4),
│                                  bestellungen_12m, warenkorb_avg, retourenquote, abgewandert (J/N)
├── zone_b/einladungen.csv         einladung_nr, kd_nr, versand_am (TT.MM.JJJJ HH:MM:SS)
├── zone_b/antworten.csv           antwort_nr, einladung_nr, abgeschickt_am, dauer_ms, liefer_zufriedenheit (sehr_unzufrieden … sehr_zufrieden),
│                                  empfehlung_0_10 (NPS), aussage_1–aussage_5 (1 = stimme voll zu)
├── zone_b/einwilligungen.csv      antwort_nr, teilnahme_ok (J/N), verknuepfung_ok (J/N)
├── ground_truth/satisfaction.csv  wie beim Stadtwerk, in kanonischen Spaltennamen (true_satisfaction_overall = wahre Lieferzufriedenheit)
└── config.yaml
```

## Kanonisches Datenmodell und Mapping

Das kanonische Modell (`simulator.canonical`) legt je Tabelle die Pflichtspalten fest; weitere mandantenspezifische Spalten (z. B. Kundenmerkmale) sind erlaubt.

| Tabelle | Zone | Pflichtspalten |
|---|---|---|
| `customers` | A | `customer_id`, `segment`, `region`, `churned` |
| `invitations` | B | `invitation_id`, `customer_id`, `invited_at` |
| `responses` | B | `response_id`, `invitation_id`, `submitted_at`, `duration_seconds`, `satisfaction_overall` (1–5), `nps` (0–10), `item_1`–`item_5` (1–5, 5 = beste Bewertung) |
| `consents` | B | `response_id`, `survey_consent`, `linkage_consent` |

`satisfaction_overall` ist die Hauptbewertung des Mandanten: beim Stadtwerk die Gesamtzufriedenheit, beim Shop die Lieferzufriedenheit. `segment` ist beim Stadtwerk der Tarif, beim Shop die Kundengruppe.

Je Mandant liegt eine Mapping-Datei unter `configs/mappings/<tenant>.yaml`. Sie ordnet jeder kanonischen Tabelle eine Quelltabelle (`<zone>/<tabelle>`) zu und beschreibt jede Spalte:

| Option | Wirkung |
|---|---|
| `from` / Kurzform `spalte: quellspalte` | Quellspalte (Umbenennung) |
| `value` | Konstante statt Quellspalte |
| `map` | Umcodierung; nicht abgebildete Werte führen zu einem Fehler |
| `reverse: [min, max]` | Skala umkehren (`min + max − x`) |
| `factor` | Multiplikation, z. B. ms → s |
| `datetime_format` | Zeitstempel parsen |
| `dtype` | Typ für Zusatzspalten (`str`, `int`, `float`, `bool`, `datetime`); Pflichtspalten erhalten ihren kanonischen Typ automatisch |

```python
from simulator import apply_mapping, load_mapping

tables = apply_mapping(
    load_mapping("packages/simulator/configs/mappings/online_shop.yaml"), "data/sim_shop"
)
tables["responses"]  # kanonische Spalten, unabhängig vom Mandanten
```

Ein neuer Mandant braucht damit nur eine Simulations- und eine Mapping-Konfiguration; die nachgelagerte Pipeline (#18) arbeitet ausschließlich auf dem kanonischen Modell.

## Strukturmodell Stadtwerke Musterstadt

1. **Kundenmerkmale** (Zone A) werden aus festen Verteilungen gezogen.
2. **Latente Zufriedenheit** η = Tarif- und Regionseffekt + Vertragslaufzeit + Alter − Verbrauch + Rauschen, standardisiert (Mittelwert 0, Varianz 1).
3. **Kündigung** ~ logit⁻¹(−2 − 0,9 η + 0,3 · Grundversorgung).
4. **Teilnahme** unter den Eingeladenen ~ logit⁻¹(α + x'β [MAR] + γ η [MNAR]); α wird so kalibriert, dass die Rücklaufquote erreicht wird. Unter MCAR ist die Wahrscheinlichkeit konstant.
5. **Antworten** entstehen aus η mit Messfehler (Likert-Items mit Ladungen 0,6–0,8). Die Gesamtbewertung wird für alle Kund:innen erzeugt (`true_satisfaction_overall`); Teilnehmende berichten genau diesen Wert. Speeder antworten zufällig und schnell, Straightliner geben bei allen Items denselben Wert.
6. **Item-Nonresponse** folgt demselben Mechanismus (MAR: abhängig vom Alter; MNAR: zusätzlich von η).
7. **Verknüpfungseinwilligung** ist bei zufriedenen Teilnehmenden leicht wahrscheinlicher – die verknüpfbare Teilstichprobe ist damit selbst selektiv.

## Strukturmodell Online-Shop GmbH

Befragungsteil (Schritte 4–7) wie beim Stadtwerk; abweichend:

1. **Kundenmerkmale**: Kundengruppe, Land und PLZ-Region, Bestellungen der letzten 12 Monate (abhängig von der Kundengruppe), durchschnittlicher Warenkorbwert, Retourenquote.
2. **Latente Zufriedenheit** η = Kundengruppen- und Ländereffekt + Bestellhäufigkeit + Warenkorbwert − Retourenquote + Rauschen, standardisiert.
3. **Abwanderung** ~ logit⁻¹(−1,5 − 0,9 η + 0,4 · Neukunde).
4. **Teilnahme** unter MAR abhängig von Bestellhäufigkeit, Warenkorbwert und Premium-Kundengruppe; **Item-Nonresponse** unter MAR abhängig von der Retourenquote.

## Plasmode: echte Daten als Grundgesamtheit

`simulator.plasmode.simulate_survey(population, config)` zieht den Befragungsprozess auf einem **echten** Datensatz: Einladung, Teilnahme (MCAR/MAR/MNAR), Speeder und Straightliner, Item-Nonresponse, Bearbeitungszeit und Verknüpfungseinwilligung folgen denselben Regeln wie beim Stadtwerk, die Antworten aber sind die echten. Die Ground Truth enthält die echten Antworten aller Personen. Die Ausgabe hat die Struktur von `SimulatedTenant` (`zone_a["customers"]`, `zone_b`, `ground_truth["satisfaction"]`).

`PlasmodePopulation` beschreibt den Datensatz: Merkmale je Person, vollständige Antworten, Zielvariable, Skalen, Items sowie die Treiber für MAR-Teilnahme und Item-Nonresponse. Genutzt wird das für den General Social Survey im Paket `evaluation` ([DATENQUELLE.md](../../../../docs/DATENQUELLE.md)).

