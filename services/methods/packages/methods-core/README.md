# methods-core

Statistische Methodik der Plattform (Stufen 2, 6a–6d und 7, [ARCHITEKTUR.md](../../../../docs/ARCHITEKTUR.md) §7). Dieselbe Bibliothek nutzen der Methoden-Service und das Simulationsexperiment (`evaluation`): Evaluierter Code ist ausgelieferter Code.

Alle Funktionen sind rein: Sie arbeiten auf `pandas.DataFrame`, haben kein I/O und keinen Datenbankzugriff. Zufall entsteht nur über einen übergebenen `numpy.random.Generator`, gleicher Seed ergibt identische Ergebnisse.

## Module

| Modul | Stufe | Funktionen | Verfahren |
|---|---|---|---|
| `quality` | 2 | `flag_quality` | Speeder: Bearbeitungszeit < 0,3 × Median. Straightliner: ≥ 4 beantwortete Items mit identischem Wert. Fälle werden markiert, nicht gelöscht. |
| `missing` | 6a | `missing_summary`, `missing_patterns`, `little_mcar_test` | Ausfallquoten, Ausfallmuster, χ²-Test nach Little (1988) mit EM-Schätzung von Mittelwert und Kovarianz |
| `imputation` | 6b | `complete_case`, `hot_deck`, `mice` | Zufälliges Hot-Deck in Imputationsklassen (Rückfall auf Gesamtpool); MICE mit Predictive Mean Matching (Typ-1-Matching, 5 Spender, Bayes'sche Ziehung der Koeffizienten; Standard m = 20, 10 Iterationen; van Buuren 2018) |
| `weighting` | 6c | `rake` | Raking (iteratives proportionales Anpassen) an Randverteilungen (Deville & Särndal 1992); Gewichte mit Mittelwert 1 |
| `estimation` | 6d | `mean`, `proportion`, `domain_means`, `pool_rubin` | Ratio-Schätzer mit Varianz per Taylor-Linearisierung, t-Konfidenzintervall; Rubins Regeln (Rubin 1987) mit Freiheitsgraden nach Barnard & Rubin (1999) |
| `scales` | 6d | `nps`, `csat`, `cronbach_alpha` | NPS (Anteil 9–10 minus Anteil 0–6), CSAT (Anteil ≥ 4), Cronbachs α |
| `privacy` | 7 | `tabulate`, `apply_gate`, `check_output` | Privacy Gate: Generalisierung, Mindestfallzahl, Homogenitätsregel, Sekundärunterdrückung (Hundepool et al. 2012); Ablehnung personenbezogener Spalten (R1) |
| `attack` | Evaluation | `disclose`, `disclosure_rate` | Simulierter Verknüpfungsangriff aus Zone D ([EVALUATIONSDESIGN.md](../../../../docs/EVALUATIONSDESIGN.md) §5) |

## Trennungsregel (R3)

Imputiert wird **nur für Teilnehmende**. Jede Imputationsfunktion verlangt eine vollständig befüllte Spalte `response_id` und wirft sonst `ValueError`. CRM-Merkmale dürfen als Prädiktoren dienen (`predictor_cols`), aber nie Zielvariablen sein.

Den Verknüpfungsmodus kennt `methods-core` nicht: Ob CRM-Merkmale als Prädiktoren erlaubt sind (M2) oder nicht (M1), entscheidet der Aufrufer über die Konfiguration.

## Privacy Gate (Stufe 7)

Das Gate ist der einzige Ausgang aus Zone C (P3). Es läuft nach Imputation und Gewichtung (P4).

1. `tabulate(data, by, value=None)` baut die Arbeitstabelle über das volle Kreuzprodukt der beobachteten Kategorien (leere Zellen mit n = 0): `n`, bei Mittelwerttabellen zusätzlich `sum`, `mean`, `min`, `max`.
2. `apply_gate(table, k, sensitive=None, generalize=None, secondary=True)` prüft in dieser Reihenfolge:
   - **Generalisierung** (optional): `generalize={"age_group": {"(0, 35]": "bis 50", "(35, 50]": "bis 50"}}` fasst Kategorien zusammen, bevor geprüft wird.
   - **Mindestfallzahl:** Zellen mit 0 < n < k werden unterdrückt. Leere Zellen bleiben sichtbar.
   - **Homogenität:** Mittelwerttabellen unterdrücken Zellen mit min = max. Häufigkeitstabellen mit `sensitive`-Dimension (z. B. Gesamtbewertung) unterdrücken alle Zellen einer Gruppe, in der nur eine Antwortkategorie besetzt ist.
   - **Sekundärunterdrückung:** Das Gate nimmt an, dass alle Zeilen- und Randsummen bekannt sind. Solange eine Linie entlang einer Dimension genau eine unterdrückte besetzte Zelle enthält, wird dort zusätzlich die Zelle mit der kleinsten Fallzahl unterdrückt. Ist keine andere Zelle besetzt, gleicht die Randsumme der Zelle und wird vom Gate der Randtabelle mit gleichem k ebenso unterdrückt – alle Tabellen einer Veröffentlichung laufen daher mit demselben k durch das Gate.
3. Ergebnis ist ein `GateResult`: `table` enthält nur `n`, `mean` und `suppressed` (unterdrückte Werte sind NaN); `sum`, `min` und `max` verlassen das Gate nie. `log` enthält je Zelle und Regel (`min_n`, `homogeneity`, `secondary`, `generalization`) eine Zeile für Audit und Lineage.

`check_output(df)` wirft `DisclosureError` bei Spalten, die wie Kennungen (`*_id`, `id`, `email`, `name`, …) oder Freitext (Name mit `text`/`comment`, Werte mit ≥ 5 Wörtern oder ≥ 40 Zeichen im Mittel) aussehen. `apply_gate` prüft seine eigene Ausgabe damit.

## Angreifermodell

Der Angreifer sitzt in Zone D, kennt die Quasi-Identifikatoren aller Kund:innen aus Zone A und weiß, wer teilgenommen hat. Er kennt damit die Personenmenge jeder veröffentlichten Zelle und macht aus jeder Zelle eine Gleichung (Summe = Mittelwert · n bzw. Anzahl je Antwortkategorie). Eine Antwort gilt als offengelegt, wenn sie zwingend folgt:

- **linear:** Die Antwort ist eine Linearkombination veröffentlichter Summen (Rangtest auf der Inzidenzmatrix). Das umfasst Einzelzellen und jede Differenzbildung zwischen Tabellen;
- **Skalenrand:** Eine Zelle oder die Differenz zweier geschachtelter Zellen hat die Summe n · 1 bzw. n · 5;
- **homogene Zelle:** Ein Häufigkeitsvektor oder die Differenz zweier geschachtelter hat nur eine besetzte Kategorie.

`disclosure_rate` ist der Anteil der Teilnehmenden mit offengelegter Antwort. Auf Simulatordaten (4 000 Kund:innen, MAR, 500 Teilnehmende nach MICE; Tabellen nach Region, Region × Tarif, Region × Tarif × Altersgruppe und zusätzlich × Laufzeitklasse) liegt sie ohne Gate bei 11,6 %, mit Gate bei 0 für k = 5 (188 von 345 Zellen unterdrückt) und k = 10 (220 von 345). Nicht abgedeckt sind Angriffe über Ungleichungen (ganzzahlige Lösungen innerhalb der Skala) jenseits der genannten Randfälle.

## Beispiel

```python
import numpy as np
from methods_core import mice, pool_rubin, mean, rake

answers = ["satisfaction_overall", "nps", "item_1", "item_2", "item_3", "item_4", "item_5"]
result = mice(
    linked,
    answers,
    ["duration_seconds", "region", "tariff", "age"],
    rng=np.random.default_rng(20261),
    m=20,
)
pooled = pool_rubin([mean(d["satisfaction_overall"], rake(d, margins)) for d in result.datasets])
pooled.estimate, pooled.ci

from methods_core import apply_gate, tabulate

gated = apply_gate(tabulate(result.datasets[0], ["region", "tariff"], "satisfaction_overall"), k=5)
gated.table  # für Zone D
gated.log    # Audit: Zelle, Regel, Fallzahl
```

## Laufzeit

Ein MICE-Lauf (m = 20, 10 Iterationen, 7 Zielvariablen, 5 Prädiktoren) auf rund 1 050 Teilnehmenden dauert etwa **1,2 s** auf einem Kern (`tests/test_block_a.py::test_mice_runtime_full_size`). Die Annahme von 2 s je Lauf im [Evaluationsdesign](../../../../docs/EVALUATIONSDESIGN.md) §6 ist damit eingehalten.

## Tests

- `tests/test_unit.py`: Korrektheit gegen bekannte Werte, Reproduzierbarkeit, Eigenschaften der Imputation, Trennungsregel
- `tests/test_block_a.py`: Alle 24 Bedingungen von Block A laufen auf Simulatordaten; Plausibilität gegenüber der Ground Truth
- `tests/test_privacy.py`: Gate-Regeln, Differenzangriff mit und ohne Sekundärunterdrückung, `check_output`, Offenlegungsrate auf Simulatordaten mit und ohne Gate

## Literatur

- Barnard, J. & Rubin, D. B. (1999): Small-sample degrees of freedom with multiple imputation. *Biometrika*, 86(4), 948–955.
- Deville, J.-C. & Särndal, C.-E. (1992): Calibration estimators in survey sampling. *JASA*, 87(418), 376–382.
- Hundepool, A. et al. (2012): *Statistical Disclosure Control*. Chichester: Wiley.
- Little, R. J. A. (1988): A test of missing completely at random for multivariate data with missing values. *JASA*, 83(404), 1198–1202.
- Rubin, D. B. (1987): *Multiple Imputation for Nonresponse in Surveys*. New York: Wiley.
- Sweeney, L. (2002): k-anonymity: A model for protecting privacy. *International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems*, 10(5), 557–570.
- van Buuren, S. (2018): *Flexible Imputation of Missing Data*. 2. Aufl., Boca Raton: CRC Press.
