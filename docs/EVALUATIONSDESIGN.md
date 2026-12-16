# Evaluationsdesign: Simulationsexperiment

Dieses Dokument legt das Design des Simulationsexperiments fest, bevor es im Paket `evaluation` umgesetzt wird. Das Experiment bildet den empirischen Teil der Hausarbeit (Kapitel 3 und 4) und dient im Sinne von Design Science Research der **Evaluation des Artefakts**: Es prüft, ob die Referenzarchitektur die Anforderungen R1 (Anonymität) und die methodischen Ziele der Survey-Methodik ([ARCHITEKTUR.md](ARCHITEKTUR.md)) gleichzeitig erfüllen kann.

Die Struktur folgt dem ADEMP-Schema für Simulationsstudien (Morris, White & Crowther 2019): **A**ims, **D**ata-generating mechanisms, **E**stimands, **M**ethods, **P**erformance measures.

## 1. Ziele (Aims)

1. **Schätzgüte:** Wie stark verringern Imputation und Gewichtung den Nonresponse-Bias – insbesondere, wenn CRM-Merkmale aus Zone A als Hilfsvariablen genutzt werden (Modus M2)?
2. **Geheimhaltung:** Welchen Preis hat das Privacy Gate (unterdrückte Zellen, Informationsverlust), und hält es das Offenlegungsrisiko auch nach der Imputation unter Kontrolle?

## 2. Datenerzeugung (Data-generating mechanism)

Daten erzeugt der Simulator ([services/methods/packages/simulator](../services/methods/packages/simulator/README.md)) für den Mandanten *Stadtwerke Musterstadt*.

**Feste Parameter** (in allen Bedingungen gleich):

| Parameter | Wert |
|---|---|
| Kund:innen `n_customers` | 10 000 |
| Einladungsquote | 0,5 (≈ 5 000 Eingeladene) |
| Rücklaufquote | 0,25 (≈ 1 250 Teilnehmende) |
| Item-Nonresponse | 0,05 je Frage |
| Speeder / Straightliner | 0,05 / 0,03 |
| Verknüpfungseinwilligung | 0,6 (≈ 750 verknüpfbare Fälle) |
| MNAR-Stärke `mnar_strength` | 0,8 |

**Variierter Faktor der Datenerzeugung:** Missing-Mechanismus (MCAR / MAR / MNAR). Er gilt gemeinsam für Unit- und Item-Nonresponse.

### 2.1 Zweite Datenquelle: echte Daten als Grundgesamtheit (Plasmode)

Das Strukturmodell des Simulators ist eine Annahme (§9). Deshalb läuft dasselbe Experiment zusätzlich auf echten Personendaten: dem **General Social Survey (GSS) 1972–2024**, Release 3a, von NORC an der University of Chicago. Herkunft, Lizenz, Filter und Variablen-Mapping beschreibt [DATENQUELLE.md](DATENQUELLE.md).

Für Nichtteilnehmende gibt es in keinem echten Datensatz Antworten. Darum dienen die **60 852 GSS-Befragten mit vollständigen Angaben als bekannte Grundgesamtheit** („Plasmode-Simulation“): Ihre echten Antworten sind die Wahrheit, Verteilungen und Zusammenhänge sind echt. Simuliert werden nur Einladung, Teilnahme, Einwilligung und Lücken (`simulator.plasmode`), nach denselben Regeln wie im Simulator.

| Parameter | Simulator | GSS |
|---|---|---|
| Grundgesamtheit | 10 000 fiktive Kund:innen | 60 852 echte Befragte |
| Einladungen | Anteil 0,5 (≈ 5 000) | ≈ 5 000 (Anteil 5 000 / 60 852) |
| Rücklauf, Item-Nonresponse, Speeder/Straightliner, Verknüpfungseinwilligung, MNAR-Stärke | wie oben | wie oben |
| Zielgröße | Gesamtzufriedenheit 1–5 | Zufriedenheit mit der finanziellen Lage (`satfin`) 1–3 |
| Segmente θ₃ | Region (5) × Tarif (4) | Region (4) × Bildungsabschluss (5) |
| Kreuztabelle Block B | Region × Tarif × Altersgruppe × Laufzeitklasse (240 Zellen) | Region × Abschluss × Altersgruppe × Einkommensklasse (240 Zellen) |
| CRM-Merkmale (M2) | Alter, Vertragslaufzeit, Verbrauch | Alter, Schuljahre, Einkommen |
| MAR-Treiber der Teilnahme | Alter, Vertragslaufzeit, Öko-Tarif | Alter, Einkommen, Bachelor oder höher |

Die Stichprobe hat damit in beiden Quellen dieselbe Größe (≈ 1 250 Teilnehmende) und die veröffentlichten Tabellen dieselbe Zellenzahl. Der Runner wählt die Quelle mit `--source simulator|gss`; die Ergebnisse der GSS-Quelle liegen unter `results/gss/`.

## 3. Schätzziele (Estimands)

Die Ground Truth enthält für **alle** Kund:innen die potenzielle Gesamtbewertung (`true_satisfaction_overall`, Skala 1–5). Daraus ergeben sich die wahren Werte:

| Kürzel | Schätzziel |
|---|---|
| θ₁ | Mittlere Gesamtzufriedenheit aller Kund:innen |
| θ₂ | Anteil zufriedener Kund:innen (Top-2-Box, Bewertung ≥ 4) |
| θ₃ | Mittlere Gesamtzufriedenheit je Segment Region × Tarif (20 Zellen) |

Die Schätzziele beziehen sich auf die Population, nicht auf die Stichprobe: Gemessen wird, ob die Plattform die Zufriedenheit des gesamten Kundenstamms trifft.

## 4. Methoden und Faktoren

Das Design ist bewusst **nicht vollfaktoriell**. Es besteht aus zwei Blöcken mit je eigener Fragestellung.

### Block A – Schätzgüte

| Faktor | Stufen |
|---|---|
| Missing-Mechanismus | MCAR, MAR, MNAR |
| Behandlung fehlender Werte | Complete Case (CC) · Hot-Deck · MICE ohne CRM · MICE mit CRM |
| Gewichtung | nein · Raking auf Region, Tarif und Altersgruppe |

**3 × 4 × 2 = 24 Bedingungen.**

- *Verknüpfungsmodus* ist hier kein eigener Faktor, sondern durch die Methode festgelegt: CC, Hot-Deck und MICE ohne CRM sind in M1 möglich (Imputation nur mit Befragungsvariablen und Paradaten). MICE mit CRM setzt M2 voraus und nutzt die verknüpften Fälle mit Einwilligung.
- *Raking* erfolgt auf bekannte Randverteilungen des Kundenstamms. Diese liefert Zone A als Aggregat, also auch in M1.
- *Hot-Deck:* Zufälliges Hot-Deck innerhalb von Imputationsklassen (Region × Tarif, sofern im Modus verfügbar).
- *MICE:* m = 20 Imputationen, Predictive Mean Matching, Zusammenführung nach Rubins Regeln.
- Speeder und Straightliner werden vor der Imputation nach den Regeln der Qualitätsstufe ausgeschlossen bzw. markiert; die Regeln sind in allen Bedingungen gleich.

### Block B – Geheimhaltung

| Faktor | Stufen |
|---|---|
| Verknüpfungsmodus | M1 · M2 |
| Schwellenwert k (= min-n) | 3 · 5 · 10 |
| Behandlung fehlender Werte | CC · MICE mit CRM (nur M2) bzw. MICE ohne CRM (M1) |

**2 × 3 × 2 = 12 Bedingungen**, jeweils unter MAR. M3 (synthetische Daten) wird nicht untersucht und als Ausblick behandelt.

Ausgegeben wird je Bedingung die Tabelle θ₃ (Region × Tarif) sowie eine Kreuztabelle Region × Tarif × Altersgruppe × Vertragslaufzeit-Klasse, die das Privacy Gate prüft.

## 5. Messgrößen (Performance measures)

| Messgröße | Definition | Block |
|---|---|---|
| Bias | Mittelwert über Replikationen von θ̂ − θ | A |
| RMSE | √(Mittelwert von (θ̂ − θ)²) | A |
| Abdeckung | Anteil der Replikationen, deren 95-%-Konfidenzintervall θ enthält | A |
| Relative Effizienz | RMSE relativ zu CC ohne Gewichtung | A |
| Anteil unterdrückter Zellen | Unterdrückte / alle Zellen der geprüften Tabellen | B |
| Informationsverlust | RMSE von θ₃ über die nicht unterdrückten Zellen; Anteil der Population in unterdrückten Zellen | B |
| Offenlegungsrate | Anteil der Teilnehmenden, deren Antwort ein simulierter Angreifer aus den Ausgaben eindeutig ableiten kann | B |

**Simulierter Verknüpfungsangriff:** Der Angreifer sitzt in Zone D und kennt die Kundenmerkmale aus Zone A (Region, Tarif, Altersgruppe, Vertragslaufzeit-Klasse) sowie die Information, wer teilgenommen hat. Er gilt als erfolgreich, wenn er für eine Person deren Gesamtbewertung bestimmen kann – über eine Zelle mit nur einer Person, eine homogene Zelle (alle Antworten gleich) oder durch Differenzbildung zwischen zwei veröffentlichten Tabellen. Die Rate wird auch für Ausgaben **ohne** Privacy Gate berechnet, um den Effekt des Gates zu zeigen.

Zu jeder Messgröße wird der Monte-Carlo-Standardfehler (MCSE) angegeben.

## 6. Replikationen und Seeds

| | Block A | Block B |
|---|---|---|
| Bedingungen | 24 | 12 |
| Replikationen R | 1 000 | 200 |
| Analysen | 24 000 | 2 400 |

**Begründung von R:** Bei einer nominalen Abdeckung von 95 % beträgt der MCSE der Abdeckung √(0,95 · 0,05 / R) ≈ 0,7 Prozentpunkte für R = 1 000; damit sind Unterdeckungen ab etwa 1,5 Prozentpunkten erkennbar. Für Block B genügen 200 Replikationen, weil Anteile unterdrückter Zellen kaum zwischen Replikationen schwanken.

**Echte Daten (§2.1):** Für die GSS-Quelle gelten dieselben Replikationszahlen (R = 1 000 bzw. 200) und Seeds. Der Pilotlauf (R = 20, m = 20, 8 Prozesse) ergab 5,4 s je Arbeitseinheit in Block A und 6,1 s in Block B, hochgerechnet rund 35 bzw. 3 Minuten; R und m mussten nicht gesenkt werden (`results/gss/pilot/runtime.json`).

**Seeds und Common Random Numbers:** Replikation r verwendet den Seed `20260 + r`. Je Mechanismus und Replikation wird **ein** Datensatz erzeugt, auf den alle Methoden angewendet werden. Unterschiede zwischen Methoden beruhen damit nicht auf unterschiedlichen Stichproben, was die Vergleiche präziser macht. Block B verwendet die MAR-Datensätze aus Block A wieder.

**Rechenaufwand:** Es werden 3 × 1 000 = 3 000 Datensätze erzeugt. Der aufwendigste Schritt ist MICE mit m = 20 auf rund 1 250 Fällen. Bei angenommenen 2 Sekunden je MICE-Lauf ergeben sich für die 2 × 2 × 3 000 MICE-Analysen von Block A rund 7 Stunden auf einem Kern bzw. unter einer Stunde parallel auf 8 Kernen. Die Annahme wird mit einem Pilotlauf (R = 20) geprüft; liegt die Laufzeit deutlich höher, wird zuerst m auf 10 gesenkt, dann R in Block A auf 500 (MCSE der Abdeckung ≈ 1 Prozentpunkt).

## 7. Hypothesen

| | Hypothese | Prüfung |
|---|---|---|
| **H1** | Unter MAR reduziert MICE mit CRM-Hilfsvariablen den Bias gegenüber CC und gegenüber MICE ohne CRM. | Bias θ₁, θ₂, θ₃ in Block A, MAR |
| **H2** | Unter MCAR sind alle Verfahren annähernd unverzerrt; CRM-gestützte Imputation verbessert vor allem den RMSE. | Bias und RMSE, MCAR |
| **H3** | Unter MNAR verringert CRM-gestützte Imputation den Bias nur teilweise; keine Methode erreicht die nominale Abdeckung. | Bias und Abdeckung, MNAR |
| **H4** | Raking allein reduziert den Bias unter MAR deutlich, aber weniger als MICE mit CRM, weil nur Randverteilungen genutzt werden. | Bias, MAR, Gewichtung ja/nein |
| **H5** | Mit Privacy Gate bleibt die Offenlegungsrate für k ≥ 5 bei null – auch nach CRM-gestützter Imputation. Ohne Gate ist sie deutlich größer als null. | Offenlegungsrate, Block B |
| **H6** | Der Anteil unterdrückter Zellen steigt mit k und ist in M2 höher als in M1, weil nur Teilnehmende mit Einwilligung verknüpft werden. | Anteil unterdrückter Zellen, Block B |

H1 und H5 zusammen entsprechen der Kernaussage der Arbeit: *CRM-gestützte Imputation reduziert den Bias unter MAR, ohne das Re-Identifikationsrisiko über den Schwellenwert zu heben.*

## 8. Auswertung und Darstellung

- Je Messgröße eine Tabelle Bedingung × Schätzziel mit MCSE.
- Nested-Loop-Plot (Rücker & Schwarzer 2014) für Bias und Abdeckung über alle Bedingungen von Block A.
- Für Block B eine Grafik Anteil unterdrückter Zellen gegen Offenlegungsrate je k und Modus.
- Alle Ergebnisse werden mit Konfiguration, Seeds und Paketversionen gespeichert, sodass jeder Lauf reproduzierbar ist.

## 9. Grenzen

- Das Strukturmodell des Simulators ist eine Annahme. Die Ergebnisse gelten für Daten, die diesem Modell ähneln; insbesondere die Stärke von MNAR ist frei gewählt. Die zweite Quelle (§2.1) ersetzt das Modell der Antworten durch echte Daten; der Ausfallprozess bleibt aber auch dort angenommen.
- Die Verknüpfung ist im Simulator fehlerfrei (exakte Pseudonyme). Linkage-Fehler, z. B. bei Bloom-Filtern, werden nicht untersucht.
- Der Angreifer ist bewusst einfach modelliert; stärkere Angriffe (z. B. über viele Abfragen hinweg) liegen außerhalb des Experiments.

## 10. Offene Punkte

- [x] Rückmeldung des Betreuers zur Simulation als empirischem Teil eingeholt: Design freigegeben.
- [x] Pilotlauf zur Laufzeitschätzung (Abschnitt 6): R = 20, m = 20, 8 Prozesse. Block A: 60 Arbeitseinheiten (je ein Datensatz mit allen 8 Methoden-Gewichtungs-Kombinationen) in 54 s, im Mittel 6,6 s je Einheit bei voller Auslastung; hochgerechnet rund 45 Minuten für R = 1 000. Block B: 20 Einheiten in 34 s, hochgerechnet rund 6 Minuten für R = 200. Die Annahme aus Abschnitt 6 hält; m und R werden nicht reduziert. Details: [ERGEBNISSE.md](ERGEBNISSE.md), `results/pilot/runtime.json`.

## Literatur

- Morris, T. P., White, I. R. & Crowther, M. J. (2019): Using simulation studies to evaluate statistical methods. *Statistics in Medicine*, 38(11), 2074–2102.
- Rubin, D. B. (1987): *Multiple Imputation for Nonresponse in Surveys*. New York: Wiley.
- Rücker, G. & Schwarzer, G. (2014): Presenting simulation results in a nested loop plot. *BMC Medical Research Methodology*, 14, 129.
- Sweeney, L. (2002): k-Anonymity: A Model for Protecting Privacy. *International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems*, 10(5), 557–570.
