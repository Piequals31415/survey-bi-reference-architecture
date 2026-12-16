# Ergebnisse des Simulationsexperiments

Dieses Dokument fasst die Volläufe des Experiments aus [EVALUATIONSDESIGN.md](EVALUATIONSDESIGN.md) zusammen – auf zwei Datenquellen:

1. **Simulator** (Stadtwerke Musterstadt, §2): alle Abschnitte bis „Folgerungen“; Dateien unter [`results/`](../results/).
2. **Echte Daten** (General Social Survey 1972–2024 als Grundgesamtheit, Ausfälle simuliert, §2.1 und [DATENQUELLE.md](DATENQUELLE.md)): Abschnitt [Echte Daten im Vergleich](#echte-daten-gss-im-vergleich-zum-simulator); Dateien unter [`results/gss/`](../results/gss/).

Erzeugt wurden alle Zahlen mit dem Paket [`evaluation`](../services/methods/packages/evaluation/README.md); Rohdaten, Kennzahlen, Grafiken und Metadaten (Seeds, Paketversionen, Git-Commit, bei GSS Prüfsumme und Inhalts-Hash der Daten) liegen in den genannten Verzeichnissen.

| | Block A | Block B |
|---|---|---|
| Bedingungen | 24 | 12 |
| Replikationen R (beide Quellen) | 1 000 | 200 |
| Analysen je Quelle | 24 000 | 2 400 |
| Imputationen m | 20 | 20 |
| Seeds | 20260 – 21259 | 20260 – 20459 (MAR-Datensätze von Block A) |

Wiederholen: `uv run --project services/methods evaluate block-a --out results` bzw. `block-b`, für die echten Daten zuerst `evaluate gss-data`, dann dieselben Befehle mit `--source gss`; gleicher Seed ergibt identische Kennzahlen.

## Pilotlauf und Laufzeit

Pilot mit R = 20 und m = 20 auf 8 Prozessen (`results/pilot/`):

| Block | Arbeitseinheiten | Laufzeit Pilot | Mittel je Einheit | Hochrechnung Volllauf |
|---|---|---|---|---|
| A | 60 | 54 s | 6,6 s | ≈ 45 min |
| B | 20 | 34 s | 11,0 s | ≈ 6 min |
| A (GSS) | 60 | 45 s | 5,4 s | ≈ 35 min (tatsächlich 34 min) |
| B (GSS) | 20 | 20 s | 6,1 s | ≈ 3 min (tatsächlich 2,7 min) |

Eine Arbeitseinheit ist ein Datensatz (Mechanismus × Replikation) mit allen Methoden. Die Annahme aus §6 (2 s je MICE-Lauf, unter einer Stunde auf 8 Kernen) hält; **m und R wurden nicht reduziert**. Der Volllauf von Block A wurde einmal unterbrochen und über die Fortsetzungsfunktion abgeschlossen; das Ergebnis hängt davon nicht ab.

## Lesehilfe

- Bias, RMSE auf der Skala 1–5 (θ₁, θ₃) bzw. als Anteil (θ₂). Für θ₃ steht in den Tabellen der **mittlere absolute Bias** der 20 Segmente, der RMSE über alle Zellen und die mittlere Abdeckung; Einzelzellen in `results/block-a/metrics_cells.csv`.
- Monte-Carlo-Standardfehler (MCSE) in Klammern. Bei R = 1 000 liegt der MCSE des Bias für θ₁ bei etwa 0,001, der der Abdeckung bei höchstens 0,016.
- Relative Effizienz = RMSE / RMSE(CC ohne Gewichtung); < 1 ist besser.
- Grafiken: [Nested-Loop-Plot](../results/block-a/figures/nested_loop.png), [Unterdrückung vs. Offenlegung](../results/block-b/figures/suppression_vs_disclosure.png).

## Überblick

| | Hypothese | Simulator | Echte Daten (GSS) |
|---|---|---|---|
| H1 | MICE mit CRM senkt Bias unter MAR | **verworfen** | **verworfen** |
| H2 | Unter MCAR alle unverzerrt, CRM verbessert RMSE | **verworfen** (CC, Hot-Deck, MICE ohne CRM unverzerrt; MICE mit CRM nicht) | **verworfen** (ebenso) |
| H3 | Unter MNAR nur teilweise Biasreduktion, keine nominale Abdeckung | **teilweise** (Abdeckung ja, Biasreduktion nein) | **teilweise** (ebenso) |
| H4 | Raking senkt Bias unter MAR deutlich, aber weniger als MICE mit CRM | **teilweise** (erster Teil ja, zweiter nein) | **teilweise** (ebenso) |
| H5 | Mit Gate (k ≥ 5) Offenlegungsrate null, ohne Gate > 0 | **bestätigt** | **bestätigt** |
| H6 | Unterdrückung steigt mit k und ist in M2 höher | **bestätigt** | **bestätigt** |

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

## Echte Daten (GSS) im Vergleich zum Simulator

Dasselbe Design, dieselben Seeds und Replikationszahlen (R = 1 000 bzw. 200, m = 20), aber echte Antworten und Merkmale von 60 852 GSS-Befragten als Grundgesamtheit (`results/gss/`, Daten-Hash in `meta.json`). Zielgröße ist die Zufriedenheit mit der finanziellen Lage (`satfin`) auf der Skala **1–3** (Simulator: 1–5); θ₂ ist der Anteil „pretty well satisfied“. Wahre Werte: θ₁ = 2,016, θ₂ = 0,287. Bias und RMSE sind daher Punkte auf einer kürzeren Skala – gleiche Zahlen bedeuten auf echten Daten einen relativ größeren Fehler.

**Ergebnis in einem Satz:** Alle sechs Urteile stimmen überein. Die Befunde aus dem Simulator hängen also nicht an dessen Strukturmodell, sondern halten auf echten Verteilungen und Zusammenhängen.

### Schätzgüte unter MAR (H1, H4)

Bias θ₁ (MCSE), Simulator und GSS:

| Verfahren | Simulator ohne Raking | Simulator mit Raking | GSS ohne Raking | GSS mit Raking |
|---|---|---|---|---|
| CC | 0,106 (0,001) | 0,047 (0,001) | 0,108 (0,001) | 0,044 (0,001) |
| Hot-Deck | 0,107 (0,001) | 0,047 (0,001) | 0,108 (0,001) | 0,044 (0,001) |
| MICE ohne CRM | 0,109 (0,001) | 0,047 (0,001) | 0,110 (0,001) | 0,044 (0,001) |
| MICE mit CRM | 0,249 (0,001) | 0,170 (0,001) | 0,226 (0,001) | 0,156 (0,001) |

Weitere Schätzziele auf GSS (MAR, ohne Raking):

| Verfahren | Bias θ₂ | mittl. \|Bias\| θ₃ | RMSE θ₁ | Abdeckung θ₁ |
|---|---|---|---|---|
| CC | 0,058 (0,000) | 0,080 (0,004) | 0,110 | 0,001 |
| Hot-Deck | 0,058 (0,000) | 0,080 (0,004) | 0,110 | 0,003 |
| MICE ohne CRM | 0,059 (0,000) | 0,082 (0,004) | 0,113 | 0,001 |
| MICE mit CRM | 0,122 (0,001) | 0,192 (0,005) | 0,228 | 0,000 |

Das Muster ist dasselbe: Die drei M1-Verfahren sind gleichauf, MICE mit CRM verdoppelt den Bias, Raking mehr als halbiert ihn (θ₁ auf 41 %, θ₂ auf 35 %, θ₃ knapp nicht: 52 %). Der Einwilligungseffekt ist auf echten Daten ähnlich groß wie im Simulator, weil er in beiden Quellen gleich simuliert wird; neu ist, dass er sich auch auf eine echte, schief verteilte Zufriedenheit mit nur drei Stufen genauso auswirkt. Die Abdeckung unter MAR liegt auf GSS praktisch bei null (Simulator 0,10–0,13): Bei gleichem Bias ist die Streuung auf der kurzen Skala kleiner, die Intervalle sind enger.

### MCAR (H2) und MNAR (H3) auf GSS

| Verfahren | MCAR Bias θ₁ | MCAR Abdeckung θ₁ | MCAR rel. Effizienz | MNAR Bias θ₁ ohne / mit Raking | MNAR Abdeckung θ₃ |
|---|---|---|---|---|---|
| CC | 0,004 (0,001) | 0,956 (0,006) | 1,000 | 0,475 / 0,429 | 0,103 |
| Hot-Deck | 0,004 (0,001) | 0,940 (0,008) | 1,024 | 0,475 / 0,429 | 0,097 |
| MICE ohne CRM | 0,004 (0,001) | 0,953 (0,007) | 0,998 | 0,473 / 0,426 | 0,105 |
| MICE mit CRM | 0,121 (0,001) | 0,011 (0,003) | 5,318 | 0,557 / 0,513 | 0,137 |

Unter MCAR sind CC, Hot-Deck und MICE ohne CRM praktisch unverzerrt (standardisierter Bias 0,17 < 0,4) und halten die Abdeckung; MICE mit CRM nicht. Der kleine Restbias von +0,004 ist ein **Befund, den nur echte Daten zeigen:** 7,9 % der echten Befragten geben auf den vier Zusatzfragen (`happy`, `finrela`, `finalter`, `class`) zufällig denselben Wert und werden von der Straightliner-Regel der Qualitätsstufe (≥ 4 Items, alle gleich) fälschlich aussortiert. Sie sind im Mittel weniger zufrieden (1,95 statt 2,02). Im Simulator kommt das nicht vor, weil dort nur echte Straightliner gleiche Werte über fünf Items haben. Für die Plattform heißt das: Die Regel braucht genug Items mit langen Skalen, sonst verzerrt sie selbst. Unter MNAR erreicht keine der 24 Bedingungen die nominale Abdeckung (höchste 0,19, θ₃); MICE mit CRM erhöht den Bias wie im Simulator.

### Geheimhaltung (H5, H6)

Offenlegungsrate ohne Gate (MCSE in Prozentpunkten) und mit Gate:

| Modus | Methode | Simulator ohne Gate | GSS ohne Gate | mit Gate k = 3 / 5 / 10 (beide Quellen) |
|---|---|---|---|---|
| M1 | CC | 4,23 % (0,04) | 5,10 % (0,05) | 0 / 0 / 0 |
| M1 | MICE ohne CRM | 3,81 % (0,04) | 4,55 % (0,05) | 0 / 0 / 0 |
| M2 | CC | 8,46 % (0,07) | 9,03 % (0,08) | 0 / 0 / 0 |
| M2 | MICE mit CRM | 7,69 % (0,07) | 8,20 % (0,07) | 0 / 0 / 0 |

Anteil unterdrückter besetzter Zellen je k auf GSS (Simulator in Klammern):

| Modus | Methode | Teilnehmende | k = 3 | k = 5 | k = 10 | Population in unterdr. θ₃-Zellen (k = 10) | RMSE θ₃ veröff. Zellen |
|---|---|---|---|---|---|---|---|
| M1 | CC | 1 043 | 71,4 % (72,2) | 75,2 % (76,8) | 84,3 % (82,6) | 6,1 % (0,0) | 0,139 |
| M1 | MICE ohne CRM | 1 099 | 70,6 % (71,8) | 74,5 % (76,4) | 83,6 % (82,2) | 5,2 % (0,0) | 0,140 |
| M2 | CC | 628 | 76,0 % (75,7) | 80,7 % (80,3) | 89,7 % (87,4) | 13,7 % (8,2) | 0,230 |
| M2 | MICE mit CRM | 662 | 75,2 % (75,2) | 80,2 % (79,9) | 89,2 % (86,6) | 12,9 % (5,4) | 0,232 |

MCSE der Anteile ≤ 0,19 Prozentpunkte. Auch auf echten Daten leitet der Angreifer mit Gate in keiner der 2 400 Analysen eine Antwort ab. Ohne Gate ist die Offenlegung etwas höher als im Simulator: Mit nur drei Antwortstufen sind homogene Zellen häufiger. Der Preis des Gates ist bei k = 10 höher, weil echte Merkmale ungleicher verteilt sind als die des Simulators: Einige Segmente Region × Abschluss sind klein (Nordosten × Junior College: 1,0 % der Grundgesamtheit, rund 10 Teilnehmende), sodass bei k = 10 schon in M1 Segmente mit 5–6 % der Grundgesamtheit wegfallen (Simulator: keine).

### Was der Vergleich zeigt

1. Die Kernaussagen – Gate schützt ausnahmslos, Raking ist der wirksamste Baustein, CRM-gestützte Imputation auf einwilligenden Fällen verschlechtert die Schätzung – sind **robust gegenüber dem Datenmodell**.
2. Echte Daten machen zwei Kosten sichtbarer: kleine Segmente (Informationsverlust bei k = 10) und Fehlklassifikationen der Qualitätsregeln.
3. Was der Vergleich nicht prüft: Der Ausfallprozess (Teilnahme, Einwilligung) ist in beiden Quellen simuliert. Wie stark Einwilligung in der Praxis mit Zufriedenheit zusammenhängt, bleibt eine Annahme.

## Annahmen und Grenzen des Laufs

- **M1:** Region, Tarif, Altersgruppe und Vertragslaufzeit-Klasse gelten als im Fragebogen erhoben (Selbstauskunft, fehlerfrei). Sie stehen daher allen Teilnehmenden zur Verfügung; CRM-Merkmale im engeren Sinn sind exaktes Alter, Laufzeit in Monaten und Verbrauch.
- **Angreifer:** kennt die Analysepopulation mit ihren Quasi-Identifikatoren; eine Offenlegung zählt nur, wenn die abgeleitete Bewertung der wahren entspricht. Veröffentlicht werden zwei Mittelwerttabellen je Bedingung (θ₃ und die vierdimensionale Kreuztabelle).
- Die Ergebnisse hängen vom Strukturmodell des Simulators ab, insbesondere von der Stärke der Einwilligungsselektion (`LINKAGE_CONSENT_SATISFACTION_EFFECT` = 0,4) und von `mnar_strength` = 0,8 (§9). Der Lauf auf echten Daten ersetzt das Modell der Antworten, nicht das des Ausfalls; beide Parameter gelten dort unverändert.
- **GSS:** Grundgesamtheit sind die 60 852 Befragten 1972–2024 mit vollständigen Angaben, ungewichtet. Die Zielgröße hat drei Stufen; vier Regionen statt neun, weil Release 3a die neun Divisions nur bis 2022 enthält (Begründung in [DATENQUELLE.md](DATENQUELLE.md)).

## Literatur

- Collins, L. M., Schafer, J. L. & Kam, C.-M. (2001): A comparison of inclusive and restrictive strategies in modern missing data procedures. *Psychological Methods*, 6(4), 330–351.
- Morris, T. P., White, I. R. & Crowther, M. J. (2019): Using simulation studies to evaluate statistical methods. *Statistics in Medicine*, 38(11), 2074–2102.
