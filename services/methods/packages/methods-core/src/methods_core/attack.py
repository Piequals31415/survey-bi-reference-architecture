"""Simulated linkage attack on published tables (EVALUATIONSDESIGN.md §5, block B).

The attacker sits in zone D. From zone A they know the quasi-identifiers of every customer
and they know who took part, so they know which participants fall into each published cell.
Each published cell becomes a linear equation over a set of persons: a sum (mean · n) or,
for frequency tables, a count per answer category. A person is disclosed if their answer
follows with certainty:

- **linear:** their answer is a linear combination of published sums. This covers a cell
  with a single person and every kind of differencing between tables (rank test on the
  incidence matrix, solved by least squares);
- **edge of the scale:** a published set, or the difference of two nested published sets,
  has a sum equal to n · min or n · max of the scale;
- **homogeneous cell:** a frequency vector, or the difference of two nested ones, has a
  single occupied category.
"""

from __future__ import annotations

from collections.abc import Sequence

import numpy as np
import pandas as pd


def disclose(
    published: Sequence[pd.DataFrame],
    participants: pd.DataFrame,
    value: str,
    scale: tuple[int, int] = (1, 5),
) -> pd.Series:
    """Answers the attacker can derive, as a Series indexed like `participants`.

    `participants` holds one row per participant (index: the attacker's person key) with
    the quasi-identifier columns used by the tables. Mean tables carry a `mean` column;
    frequency tables have `value` as an index level and an `n` column. Suppressed cells are
    NaN and give no equation.
    """
    lo, hi = scale
    categories = list(range(lo, hi + 1))
    equations = [
        eq for table in published for eq in _equations(table, participants, value, categories)
    ]
    found: dict[object, int] = {}
    if not equations:
        return pd.Series(found, dtype="Int64", name=value)

    # Linear disclosure: e_p lies in the row space of the incidence matrix.
    people = list(participants.index)
    position = {p: i for i, p in enumerate(people)}
    a = np.zeros((len(equations), len(people)))
    for row, (persons, _, _) in enumerate(equations):
        a[row, [position[p] for p in persons]] = 1.0
    b = np.array([total for _, total, _ in equations])
    _, sv, vt = np.linalg.svd(a, full_matrices=False)
    basis = vt[sv > sv[0] * 1e-10]
    determined = np.isclose((basis**2).sum(axis=0), 1.0, atol=1e-8)
    solution = np.linalg.lstsq(a, b, rcond=None)[0]
    for i in np.flatnonzero(determined):
        found[people[i]] = round(solution[i])

    # Edge of the scale and homogeneous cells, also for differences of nested sets.
    groups = list(equations)
    for small, s_total, s_counts in equations:
        for big, b_total, b_counts in equations:
            if small < big:
                counts = None
                if s_counts is not None and b_counts is not None:
                    counts = tuple(x - y for x, y in zip(b_counts, s_counts, strict=True))
                groups.append((big - small, b_total - s_total, counts))
    for persons, total, counts in groups:
        size = len(persons)
        derived = None
        if counts is not None and sum(c > 0 for c in counts) == 1:
            derived = categories[next(i for i, c in enumerate(counts) if c > 0)]
        elif np.isclose(total, lo * size):
            derived = lo
        elif np.isclose(total, hi * size):
            derived = hi
        if derived is not None:
            found.update(dict.fromkeys(persons, derived))
    return pd.Series(found, dtype="Int64", name=value).sort_index()


def disclosure_rate(
    published: Sequence[pd.DataFrame],
    participants: pd.DataFrame,
    value: str,
    scale: tuple[int, int] = (1, 5),
) -> float:
    """Share of participants whose answer the attacker can derive."""
    if len(participants) == 0:
        return 0.0
    return len(disclose(published, participants, value, scale)) / len(participants)


def _equations(table, participants, value, categories):
    dims = [d for d in table.index.names if d is not None]
    if "mean" in table.columns:
        members = _members(participants, dims)
        for key, row in table.iterrows():
            persons = members.get(key if isinstance(key, tuple) else (key,), frozenset())
            if persons and not np.isnan(row["mean"]):
                yield persons, row["mean"] * len(persons), None
        return
    if value not in dims:
        return  # counts of quasi-identifiers only: the attacker knows them already
    others = [d for d in dims if d != value]
    members = _members(participants, others) if others else None
    for key, cells in table["n"].groupby(level=others) if others else [((), table["n"])]:
        if cells.isna().any():
            continue
        by_cat = dict(zip(cells.index.get_level_values(value), cells, strict=True))
        counts = tuple(int(by_cat.get(c, 0)) for c in categories)
        if members is None:
            persons = frozenset(participants.index)
        else:
            persons = members.get(key if isinstance(key, tuple) else (key,), frozenset())
        if persons and sum(counts) == len(persons):
            total = float(sum(c * v for c, v in zip(counts, categories, strict=True)))
            yield persons, total, counts


def _members(participants, dims) -> dict[tuple, frozenset]:
    keys = pd.MultiIndex.from_frame(participants[dims])
    out: dict[tuple, set] = {}
    for key, person in zip(keys, participants.index, strict=True):
        out.setdefault(key, set()).add(person)
    return {key: frozenset(persons) for key, persons in out.items()}
