# Ergebnisse des Simulationsexperiments

Dieses Dokument fasst den Volllauf des Experiments aus [EVALUATIONSDESIGN.md](EVALUATIONSDESIGN.md) zusammen. Erzeugt wurden alle Zahlen mit dem Paket [`evaluation`](../services/methods/packages/evaluation/README.md); Rohdaten, Kennzahlen, Grafiken und Metadaten (Seeds, Paketversionen, Git-Commit) liegen unter [`results/`](../results/).

| | Block A | Block B |
|---|---|---|
| Bedingungen | 24 | 12 |
| Replikationen R | 1 000 | 200 |
| Analysen | 24 000 | 2 400 |
| Imputationen m | 20 | 20 |
| Seeds | 20260 – 21259 | 20260 – 20459 (MAR-Datensätze von Block A) |

Wiederholen: `uv run --project services/methods evaluate block-a --out results` bzw. `block-b`; gleicher Seed ergibt identische Kennzahlen.

## Pilotlauf und Laufzeit

Pilot mit R = 20 und m = 20 auf 8 Prozessen (`results/pilot/`):

| Block | Arbeitseinheiten | Laufzeit Pilot | Mittel je Einheit | Hochrechnung Volllauf |
|---|---|---|---|---|
| A | 60 | 54 s | 6,6 s | ≈ 45 min |
| B | 20 | 34 s | 11,0 s | ≈ 6 min |

Eine Arbeitseinheit ist ein Datensatz (Mechanismus × Replikation) mit allen Methoden. Die Annahme aus §6 (2 s je MICE-Lauf, unter einer Stunde auf 8 Kernen) hält; **m und R wurden nicht reduziert**. Der Volllauf von Block A wurde einmal unterbrochen und über die Fortsetzungsfunktion abgeschlossen; das Ergebnis hängt davon nicht ab.

## Lesehilfe

- Bias, RMSE auf der Skala 1–5 (θ₁, θ₃) bzw. als Anteil (θ₂). Für θ₃ steht in den Tabellen der **mittlere absolute Bias** der 20 Segmente, der RMSE über alle Zellen und die mittlere Abdeckung; Einzelzellen in `results/block-a/metrics_cells.csv`.
- Monte-Carlo-Standardfehler (MCSE) in Klammern. Bei R = 1 000 liegt der MCSE des Bias für θ₁ bei etwa 0,001, der der Abdeckung bei höchstens 0,016.
- Relative Effizienz = RMSE / RMSE(CC ohne Gewichtung); < 1 ist besser.
- Grafiken: [Nested-Loop-Plot](../results/block-a/figures/nested_loop.png), [Unterdrückung vs. Offenlegung](../results/block-b/figures/suppression_vs_disclosure.png).

## Überblick

| | Hypothese | Ergebnis |
|---|---|---|
| H1 | MICE mit CRM senkt Bias unter MAR | **verworfen** |
| H2 | Unter MCAR alle unverzerrt, CRM verbessert RMSE | **verworfen** (CC, Hot-Deck, MICE ohne CRM unverzerrt; MICE mit CRM nicht) |
| H3 | Unter MNAR nur teilweise Biasreduktion, keine nominale Abdeckung | **teilweise** (Abdeckung ja, Biasreduktion nein) |
| H4 | Raking senkt Bias unter MAR deutlich, aber weniger als MICE mit CRM | **teilweise** (erster Teil ja, zweiter nein) |
| H5 | Mit Gate (k ≥ 5) Offenlegungsrate null, ohne Gate > 0 | **bestätigt** |
| H6 | Unterdrückung steigt mit k und ist in M2 höher | **bestätigt** |

Die Urteile entstehen regelbasiert (`results/hypotheses.json`, Regeln unten je Hypothese); „signifikant“ heißt dort: Unterschied größer als zwei kombinierte MCSE.

**Zentraler Befund:** Die Kernaussage der Arbeit hält nur zur Hälfte. Das Privacy Gate schützt zuverlässig (H5) – auch nach CRM-gestützter Imputation. CRM-gestützte Imputation reduziert den Bias aber **nicht**, sondern vergrößert ihn deutlich. Ursache ist nicht die Imputation, sondern die Auswahl der Fälle: MICE mit CRM ist nur für Teilnehmende mit Verknüpfungseinwilligung möglich (M2), und diese Einwilligung ist im Strukturmodell bei zufriedenen Teilnehmenden wahrscheinlicher (Simulator, Schritt 7). Der Selektionseffekt der Einwilligung (≈ +0,14 auf θ₁ schon unter MCAR) überwiegt jeden Gewinn durch die Hilfsvariablen. Imputation kann außerdem nur Item-Nonresponse ausgleichen; der Bias unter MAR entsteht überwiegend durch Unit-Nonresponse, und dagegen wirkt nur Gewichtung.

## H1 – MICE mit CRM unter MAR

*Regel:* |Bias| von MICE mit CRM signifikant kleiner als bei CC und bei MICE ohne CRM, je θ₁, θ₂, θ₃ (ohne Gewichtung). **Ergebnis: verworfen** (0 von 6 Vergleichen).

| Methode (MAR, ohne Raking) | Bias θ₁ | Bias θ₂ | mittl. \|Bias\| θ₃ | RMSE θ₁ | Abdeckung θ₁ |
|---|---|---|---|---|---|
| CC | 0,106 (0,001) | 0,036 (0,000) | 0,091 (0,005) | 0,111 | 0,128 |
| Hot-Deck | 0,107 (0,001) | 0,036 (0,000) | 0,091 (0,005) | 0,112 | 0,115 |
| MICE ohne CRM | 0,109 (0,001) | 0,037 (0,000) | 0,093 (0,005) | 0,113 | 0,103 |
| MICE mit CRM | 0,249 (0,001) | 0,086 (0,001) | 0,217 (0,006) | 0,252 | 0,000 |

Die drei M1-Verfahren unterscheiden sich praktisch nicht: Item-Nonresponse (5 %) trägt kaum zum Bias bei. MICE mit CRM verdoppelt den Bias, weil die verknüpfbare Teilstichprobe selektiv ist.

## H2 – MCAR

*Regel:* standardisierter Bias |Bias| / EmpSE < 0,4 (Collins et al. 2001) für alle Verfahren; zusätzlich relative Effizienz von MICE mit CRM signifikant < 1. **Ergebnis: verworfen.**

| Methode (MCAR, ohne Raking) | Bias θ₁ | Bias θ₂ | RMSE θ₁ | Abdeckung θ₁ | rel. Effizienz θ₁ |
|---|---|---|---|---|---|
| CC | −0,000 (0,001) | −0,000 (0,000) | 0,032 | 0,961 (0,006) | 1,000 |
| Hot-Deck | −0,001 (0,001) | −0,001 (0,000) | 0,033 | 0,948 (0,007) | 1,029 |
| MICE ohne CRM | −0,000 (0,001) | −0,000 (0,000) | 0,032 | 0,957 (0,006) | 0,987 |
| MICE mit CRM | 0,141 (0,001) | 0,047 (0,001) | 0,147 | 0,105 (0,010) | 4,541 |

CC, Hot-Deck und MICE ohne CRM sind unverzerrt und halten die nominale Abdeckung (leichte Überdeckung durch die nicht berücksichtigte Endlichkeitskorrektur, Auswahlsatz ≈ 10 %). MICE mit CRM ist selbst unter MCAR verzerrt – der Bias stammt allein aus der selektiven Einwilligung – und hat den vierfachen RMSE.

## H3 – MNAR

*Regel:* MICE mit CRM senkt |Bias| gegenüber CC signifikant, bleibt aber verzerrt; keine Bedingung erreicht 95 % Abdeckung. **Ergebnis: teilweise.**

| Methode (MNAR) | Bias θ₁ ohne Raking | Bias θ₁ mit Raking | Abdeckung θ₁ | mittl. Abdeckung θ₃ |
|---|---|---|---|---|
| CC | 0,564 (0,001) | 0,478 (0,001) | 0,000 | 0,118 |
| Hot-Deck | 0,562 (0,001) | 0,478 (0,001) | 0,000 | 0,112 |
| MICE ohne CRM | 0,550 (0,001) | 0,466 (0,001) | 0,000 | 0,122 |
| MICE mit CRM | 0,667 (0,001) | 0,574 (0,001) | 0,000 | 0,167 |

Keine der 24 MNAR-Bedingungen erreicht die nominale Abdeckung (höchste: 0,247 für θ₃). Der Bias ist rund fünfmal so groß wie unter MAR; Raking senkt ihn um etwa 15 %, MICE ohne CRM um 2 %. MICE mit CRM verringert ihn nicht, sondern erhöht ihn.

## H4 – Raking unter MAR

*Regel:* Raking (bei CC) senkt |Bias| signifikant auf höchstens die Hälfte, und MICE mit CRM (ohne Raking) hat signifikant kleineren |Bias| als CC mit Raking. **Ergebnis: teilweise** (2 von 6 Prüfungen).

| Schätzziel (MAR, CC) | Bias ohne Raking | Bias mit Raking | rel. Effizienz mit Raking | Bias MICE mit CRM |
|---|---|---|---|---|
| θ₁ | 0,106 (0,001) | 0,047 (0,001) | 0,518 | 0,249 (0,001) |
| θ₂ | 0,036 (0,000) | 0,015 (0,000) | 0,529 | 0,086 (0,001) |
| θ₃ (mittl. \|Bias\|) | 0,091 (0,005) | 0,047 (0,005) | 0,943 | 0,217 (0,006) |

Raking auf Region, Tarif und Altersgruppe mehr als halbiert den Bias von θ₁ und θ₂ und halbiert den RMSE; für θ₃ knapp nicht (Regel verlangt ≤ 50 %, erreicht 52 %). Es bleibt ein Restbias, weil die Teilnahme auch von der Vertragslaufzeit und vom Öko-Tarif innerhalb der Rakingzellen abhängt. Der zweite Teil der Hypothese kehrt sich um: Raking ist MICE mit CRM klar überlegen. Raking wirkt auf alle Teilnehmenden, MICE mit CRM nur auf die selektive verknüpfte Teilstichprobe.

## H5 – Offenlegungsrate (Block B)

*Regel:* mit Gate für k ≥ 5 in keiner Replikation eine Offenlegung; ohne Gate Rate signifikant > 0. **Ergebnis: bestätigt.**

| Modus | Methode | ohne Gate | mit Gate k = 3 | k = 5 | k = 10 |
|---|---|---|---|---|---|
| M1 | CC | 4,23 % (0,04) | 0 | 0 | 0 |
| M1 | MICE ohne CRM | 3,81 % (0,04) | 0 | 0 | 0 |
| M2 | CC | 8,46 % (0,07) | 0 | 0 | 0 |
| M2 | MICE mit CRM | 7,69 % (0,07) | 0 | 0 | 0 |

In allen 2 400 Analysen mit Gate leitete der Angreifer keine einzige Gesamtbewertung ab – auch bei k = 3. Ohne Gate legt er 4–8 % der Teilnehmenden offen, in M2 doppelt so viele wie in M1, weil die kleinere verknüpfte Population mehr Einzel- und homogene Zellen erzeugt. Die Imputation senkt die Rate leicht (gemittelte Imputationen sind selten exakt ganzzahlig).

## H6 – Unterdrückte Zellen (Block B)

*Regel:* Anteil unterdrückter besetzter Zellen steigt streng mit k (je Modus und Methode), und M2 > M1 bei jedem k. **Ergebnis: bestätigt** (10 von 10 Prüfungen).

| Modus | Methode | Teilnehmende | k = 3 | k = 5 | k = 10 | Population in unterdr. θ₃-Zellen (k = 10) | RMSE θ₃ veröff. Zellen |
|---|---|---|---|---|---|---|---|
| M1 | CC | 1 049 | 72,2 % | 76,8 % | 82,6 % | 0,0 % | 0,178 |
| M1 | MICE ohne CRM | 1 104 | 71,8 % | 76,4 % | 82,2 % | 0,0 % | 0,176 |
| M2 | CC | 628 | 75,7 % | 80,3 % | 87,4 % | 8,2 % | 0,289 |
| M2 | MICE mit CRM | 661 | 75,2 % | 79,9 % | 86,6 % | 5,4 % | 0,291 |

MCSE der Anteile ≤ 0,15 Prozentpunkte. Der hohe Unterdrückungsanteil stammt fast vollständig aus der vierdimensionalen Kreuztabelle (240 Zellen bei rund 1 000 Teilnehmenden, dazu Sekundärunterdrückung). Die θ₃-Tabelle (20 Segmente) bleibt in M1 vollständig sichtbar; in M2 fallen bei k = 10 Segmente mit 5–8 % der Kund:innen weg. Der Informationsverlust zeigt sich in M2 vor allem im größeren RMSE der veröffentlichten Segmente (0,29 statt 0,18) – Folge der kleineren und selektiven verknüpften Stichprobe.

## Folgerungen

1. **Geheimhaltung (R1):** Das Privacy Gate erfüllt seine Aufgabe ohne Ausnahme, auch nach CRM-gestützter Imputation. Der Preis ist hoch für feine Kreuztabellen, gering für die eigentliche Segmenttabelle θ₃.
2. **Schätzgüte:** Gewichtung mit Randverteilungen aus Zone A (auch in M1 verfügbar) ist der wirksamste Baustein. Imputation allein ändert wenig, weil Item-Nonresponse gering ist.
3. **Verknüpfung (M2):** Der methodische Mehrwert von CRM-Hilfsvariablen ([ARCHITEKTUR.md](ARCHITEKTUR.md) §7) kommt nicht zum Tragen, solange nur einwilligende Fälle analysiert werden. Die Architektur sollte M2-Analysen daher immer mit einer Korrektur der Einwilligungsselektion verbinden, z. B. Gewichtung der verknüpften Fälle auf die Verteilung aller Teilnehmenden (Fragebogenmerkmale aus M1) oder Imputation für alle Teilnehmenden mit CRM-Merkmalen als nur teilweise beobachteten Prädiktoren. Beides ist nicht Teil des freigegebenen Designs und bleibt eine Erweiterung.
4. **MNAR:** Keine untersuchte Methode erreicht gültige Inferenz; MNAR-Szenarien erfordern Sensitivitätsanalysen statt Punktschätzern.

## Annahmen und Grenzen des Laufs

- **M1:** Region, Tarif, Altersgruppe und Vertragslaufzeit-Klasse gelten als im Fragebogen erhoben (Selbstauskunft, fehlerfrei). Sie stehen daher allen Teilnehmenden zur Verfügung; CRM-Merkmale im engeren Sinn sind exaktes Alter, Laufzeit in Monaten und Verbrauch.
- **Angreifer:** kennt die Analysepopulation mit ihren Quasi-Identifikatoren; eine Offenlegung zählt nur, wenn die abgeleitete Bewertung der wahren entspricht. Veröffentlicht werden zwei Mittelwerttabellen je Bedingung (θ₃ und die vierdimensionale Kreuztabelle).
- Die Ergebnisse hängen vom Strukturmodell des Simulators ab, insbesondere von der Stärke der Einwilligungsselektion (`LINKAGE_CONSENT_SATISFACTION_EFFECT` = 0,4) und von `mnar_strength` = 0,8 (§9).

## Literatur

- Collins, L. M., Schafer, J. L. & Kam, C.-M. (2001): A comparison of inclusive and restrictive strategies in modern missing data procedures. *Psychological Methods*, 6(4), 330–351.
- Morris, T. P., White, I. R. & Crowther, M. J. (2019): Using simulation studies to evaluate statistical methods. *Statistics in Medicine*, 38(11), 2074–2102.
