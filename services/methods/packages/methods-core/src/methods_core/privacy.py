"""Stage 7: statistical disclosure control, the only exit from zone C (P3).

The gate works on a working table built by `tabulate`. It applies, in order, optional
generalisation, the minimum cell size (min-n = k), the homogeneity rule and secondary
suppression (Hundepool et al. 2012). Only `n`, `mean` and `suppressed` leave the gate.
"""

from __future__ import annotations

import itertools
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

import numpy as np
import pandas as pd

MIN_N = "min_n"
HOMOGENEITY = "homogeneity"
SECONDARY = "secondary"
GENERALIZATION = "generalization"

_ID_NAMES = {"id", "email", "e_mail", "name", "first_name", "last_name", "phone", "address"}
_TEXT_HINTS = ("text", "comment", "freitext", "remark")


class DisclosureError(ValueError):
    """An output would contain person-related data (R1)."""


@dataclass(frozen=True)
class GateResult:
    """Checked table for zone D and the audit log (one row per cell and rule)."""

    table: pd.DataFrame
    log: pd.DataFrame


def tabulate(data: pd.DataFrame, by: Sequence[str], value: str | None = None) -> pd.DataFrame:
    """Working table over the full cross product of observed categories.

    Columns: `n`, and with `value` also `sum`, `mean`, `min`, `max` (rows with a missing
    value are not counted). Empty cells are kept with n = 0.
    """
    by = list(by)
    rows = data if value is None else data[data[value].notna()]
    grouped = rows.groupby(by, observed=True)
    table = grouped.size().to_frame("n")
    if value is not None:
        table = table.join(grouped[value].agg(["sum", "min", "max"]).astype(float))
    table.index = pd.MultiIndex.from_frame(table.index.to_frame(index=False))
    full = pd.MultiIndex.from_product([sorted(data[c].dropna().unique()) for c in by], names=by)
    table = table.reindex(full)
    table["n"] = table["n"].fillna(0).astype(int)
    if value is not None:
        table["sum"] = table["sum"].fillna(0.0)
        table["mean"] = table["sum"] / table["n"].replace(0, np.nan)
    return table


def apply_gate(
    table: pd.DataFrame,
    k: int,
    sensitive: str | None = None,
    generalize: Mapping[str, Mapping[object, object]] | None = None,
    secondary: bool = True,
) -> GateResult:
    """Check a working table from `tabulate` and return what may leave zone C.

    Mean tables (with `min`/`max`) suppress cells with 0 < n < k and homogeneous cells
    (min = max). Frequency tables suppress 0 < n < k; with `sensitive` naming a dimension,
    every group of the other dimensions with only one occupied category is suppressed.
    `generalize` maps labels of a dimension to coarser groups before checking. Secondary
    suppression assumes every line total is known and leaves no line with exactly one
    suppressed occupied cell.
    """
    if k < 1:
        raise ValueError("k must be at least 1")
    if not isinstance(table.index, pd.MultiIndex):
        table = table.set_index(pd.MultiIndex.from_arrays([table.index], names=[table.index.name]))
    dims = list(table.index.names)
    is_mean = {"sum", "min", "max"} <= set(table.columns)
    if sensitive is not None and sensitive not in dims:
        raise ValueError(f"sensitive dimension '{sensitive}' is not in the table")

    log: list[dict] = []
    if generalize:
        table = _generalize(table, generalize, is_mean, log)

    n = table["n"].to_numpy()
    rules: dict[int, str] = {}
    for i in np.flatnonzero((n > 0) & (n < k)):
        rules[i] = MIN_N
    if is_mean:
        homogeneous = (n > 0) & (table["min"].to_numpy() == table["max"].to_numpy())
        for i in np.flatnonzero(homogeneous):
            rules.setdefault(i, HOMOGENEITY)
    elif sensitive is not None:
        for positions in _lines(table.index, sensitive):
            if (n[positions] > 0).sum() == 1:
                for i in positions:
                    rules.setdefault(i, HOMOGENEITY)

    if secondary:
        _secondary(table.index, n, rules)

    suppressed = np.zeros(len(table), dtype=bool)
    suppressed[list(rules)] = True
    for i, rule in sorted(rules.items()):
        log.append({**dict(zip(dims, table.index[i], strict=True)), "rule": rule, "n": int(n[i])})

    out = table[["n", "mean"] if is_mean else ["n"]].astype(float).copy()
    out.loc[suppressed, :] = np.nan
    out["suppressed"] = suppressed
    check_output(out.reset_index())
    log_df = pd.DataFrame(log, columns=[*dims, "rule", "n"])
    return GateResult(out, log_df)


def check_output(df: pd.DataFrame) -> None:
    """Reject identifiers and free text in an output for zone D (R1).

    Raises `DisclosureError` for columns named like identifiers (`*_id`, `id`, `email`,
    `name`, …), columns named like free text, and string columns whose values average at
    least 40 characters or contain five or more words.
    """
    problems = []
    for col in df.columns:
        name = str(col).lower()
        if name in _ID_NAMES or name.endswith("_id"):
            problems.append(f"'{col}' looks like an identifier")
        elif any(hint in name for hint in _TEXT_HINTS):
            problems.append(f"'{col}' looks like free text")
        elif df[col].dtype == object or pd.api.types.is_string_dtype(df[col]):
            values = df[col].dropna().astype(str)
            if len(values) and (
                values.str.len().mean() >= 40 or (values.str.split().str.len() >= 5).any()
            ):
                problems.append(f"'{col}' contains free text")
    if problems:
        raise DisclosureError("; ".join(problems))


def _generalize(table, generalize, is_mean, log):
    dims = list(table.index.names)
    frame = table.reset_index()
    for dim, mapping in generalize.items():
        if dim not in dims:
            raise ValueError(f"cannot generalise unknown dimension '{dim}'")
        for label, group in mapping.items():
            if label != group:
                log.append(
                    {
                        **{d: None for d in dims},
                        dim: label,
                        "rule": GENERALIZATION,
                        "n": int(frame.loc[frame[dim] == label, "n"].sum()),
                    }
                )
        frame[dim] = frame[dim].map(lambda v, m=mapping: m.get(v, v))
    agg = {"n": "sum"}
    if is_mean:
        agg |= {"sum": "sum", "min": "min", "max": "max"}
    out = frame.groupby(dims, sort=True)[list(agg)].agg(agg)
    if is_mean:
        out["mean"] = out["sum"] / out["n"].replace(0, np.nan)
    return out


def _lines(index: pd.MultiIndex, dim: str) -> list[np.ndarray]:
    """Positions of the cells of each line along `dim` (other dimensions fixed)."""
    others = [d for d in index.names if d != dim]
    if not others:
        return [np.arange(len(index))]
    keys = pd.MultiIndex.from_arrays([index.get_level_values(d) for d in others])
    codes, _ = pd.factorize(keys)
    return [np.flatnonzero(codes == c) for c in range(codes.max() + 1)]


def _secondary(index: pd.MultiIndex, n: np.ndarray, rules: dict[int, str]) -> None:
    lines = list(itertools.chain.from_iterable(_lines(index, d) for d in index.names))
    changed = True
    while changed:
        changed = False
        for positions in lines:
            hidden = [i for i in positions if i in rules and n[i] > 0]
            if len(hidden) != 1:
                continue
            candidates = [i for i in positions if i not in rules and n[i] > 0]
            if candidates:
                rules[min(candidates, key=lambda i: (n[i], i))] = SECONDARY
                changed = True
