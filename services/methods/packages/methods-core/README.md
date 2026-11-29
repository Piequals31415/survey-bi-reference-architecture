# methods-core

Statistische Methodik der Plattform (Stufen 2 und 6a–6d, [ARCHITEKTUR.md](../../../../docs/ARCHITEKTUR.md) §7). Dieselbe Bibliothek nutzen der Methoden-Service und das Simulationsexperiment (`evaluation`): Evaluierter Code ist ausgelieferter Code.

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

## Trennungsregel (R3)

Imputiert wird **nur für Teilnehmende**. Jede Imputationsfunktion verlangt eine vollständig befüllte Spalte `response_id` und wirft sonst `ValueError`. CRM-Merkmale dürfen als Prädiktoren dienen (`predictor_cols`), aber nie Zielvariablen sein.

Den Verknüpfungsmodus kennt `methods-core` nicht: Ob CRM-Merkmale als Prädiktoren erlaubt sind (M2) oder nicht (M1), entscheidet der Aufrufer über die Konfiguration.

## Beispiel

```python
import numpy as np
from methods_core import mice, pool_rubin, mean, rake

answers = ["satisfaction_overall", "nps", "item_1", "item_2", "item_3", "item_4", "item_5"]
result = mice(linked, answers, ["duration_seconds", "region", "tariff", "age"],
              rng=np.random.default_rng(20261), m=20)
pooled = pool_rubin([
    mean(d["satisfaction_overall"], rake(d, margins)) for d in result.datasets
])
pooled.estimate, pooled.ci
```

## Laufzeit

Ein MICE-Lauf (m = 20, 10 Iterationen, 7 Zielvariablen, 5 Prädiktoren) auf rund 1 050 Teilnehmenden dauert etwa **1,2 s** auf einem Kern (`tests/test_block_a.py::test_mice_runtime_full_size`). Die Annahme von 2 s je Lauf im [Evaluationsdesign](../../../../docs/EVALUATIONSDESIGN.md) §6 ist damit eingehalten.

## Tests

- `tests/test_unit.py`: Korrektheit gegen bekannte Werte, Reproduzierbarkeit, Eigenschaften der Imputation, Trennungsregel
- `tests/test_block_a.py`: Alle 24 Bedingungen von Block A laufen auf Simulatordaten; Plausibilität gegenüber der Ground Truth

## Literatur

- Barnard, J. & Rubin, D. B. (1999): Small-sample degrees of freedom with multiple imputation. *Biometrika*, 86(4), 948–955.
- Deville, J.-C. & Särndal, C.-E. (1992): Calibration estimators in survey sampling. *JASA*, 87(418), 376–382.
- Little, R. J. A. (1988): A test of missing completely at random for multivariate data with missing values. *JASA*, 83(404), 1198–1202.
- Rubin, D. B. (1987): *Multiple Imputation for Nonresponse in Surveys*. New York: Wiley.
- van Buuren, S. (2018): *Flexible Imputation of Missing Data*. 2. Aufl., Boca Raton: CRC Press.
