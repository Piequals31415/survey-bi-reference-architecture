# Simulator

Erzeugt den fiktiven Mandanten **Stadtwerke Musterstadt** mit bekannter Ground Truth. Damit lässt sich im Simulationsexperiment messen, wie gut Imputation, Gewichtung und Geheimhaltung die wahren Werte treffen.

## Aufruf

```bash
uv run simulate packages/simulator/configs/stadtwerke_musterstadt.yaml --out data/sim
uv run simulate packages/simulator/configs/stadtwerke_musterstadt.yaml --out data/sim --seed 7
```

Gleiche Konfiguration und gleicher Seed erzeugen identische Daten. Die verwendete Konfiguration wird als `config.yaml` neben die Daten geschrieben.

## Konfiguration

| Schlüssel | Bedeutung |
|---|---|
| `tenant`, `seed`, `n_customers` | Mandantenkennung, Zufallsstartwert, Anzahl Kund:innen |
| `invitation_share` | Anteil der Kund:innen, die eingeladen werden (einfache Zufallsstichprobe) |
| `response_rate` | Rücklaufquote unter den Eingeladenen |
| `missing_mechanism` | `MCAR`, `MAR` oder `MNAR` – gilt für Unit- und Item-Nonresponse |
| `mnar_strength` | Effekt der latenten Zufriedenheit (Log-Odds je Standardabweichung) auf die Teilnahme, nur bei MNAR |
| `item_nonresponse_rate` | Mittlerer Anteil fehlender Werte je Frage |
| `speeder_share`, `straightliner_share` | Anteile auffälliger Teilnehmender |
| `linkage_consent_share` | Anteil mit Einwilligung in die Verknüpfung |
| `reference_date` | Einladungsdatum |

## Ausgabe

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

## Strukturmodell

1. **Kundenmerkmale** (Zone A) werden aus festen Verteilungen gezogen.
2. **Latente Zufriedenheit** η = Tarif- und Regionseffekt + Vertragslaufzeit + Alter − Verbrauch + Rauschen, standardisiert (Mittelwert 0, Varianz 1).
3. **Kündigung** ~ logit⁻¹(−2 − 0,9 η + 0,3 · Grundversorgung).
4. **Teilnahme** unter den Eingeladenen ~ logit⁻¹(α + x'β [MAR] + γ η [MNAR]); α wird so kalibriert, dass die Rücklaufquote erreicht wird. Unter MCAR ist die Wahrscheinlichkeit konstant.
5. **Antworten** entstehen aus η mit Messfehler (Likert-Items mit Ladungen 0,6–0,8). Die Gesamtbewertung wird für alle Kund:innen erzeugt (`true_satisfaction_overall`); Teilnehmende berichten genau diesen Wert. Speeder antworten zufällig und schnell, Straightliner geben bei allen Items denselben Wert.
6. **Item-Nonresponse** folgt demselben Mechanismus (MAR: abhängig vom Alter; MNAR: zusätzlich von η).
7. **Verknüpfungseinwilligung** ist bei zufriedenen Teilnehmenden leicht wahrscheinlicher – die verknüpfbare Teilstichprobe ist damit selbst selektiv.
