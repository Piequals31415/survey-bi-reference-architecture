"""Stage 6c: weighting by raking to known margins (Deville & Särndal 1992)."""

from __future__ import annotations

from collections.abc import Mapping

import numpy as np
import pandas as pd


class RakingError(ValueError):
    """Raking cannot reach the margins (empty category or no convergence)."""


def rake(
    df: pd.DataFrame,
    margins: Mapping[str, Mapping[object, float]],
    base_weights: pd.Series | None = None,
    max_iter: int = 50,
    tol: float = 1e-6,
) -> pd.Series:
    """Iterative proportional fitting of weights to population margins.

    `margins` maps a column to population counts or shares per category; each margin is
    normalised to shares. Returned weights have mean 1 (they sum to the number of rows).
    """
    n = len(df)
    w = np.ones(n) if base_weights is None else base_weights.to_numpy(float).copy()
    prepared = []
    for col, target in margins.items():
        cats = list(target)
        shares = np.array([target[c] for c in cats], dtype=float)
        shares = shares / shares.sum()
        codes = pd.Categorical(df[col], categories=cats).codes
        if (codes < 0).any():
            raise RakingError(f"'{col}' has values without a margin")
        present = np.bincount(codes, minlength=len(cats)) > 0
        if (~present & (shares > 0)).any():
            empty = [c for c, p, s in zip(cats, present, shares, strict=True) if not p and s > 0]
            raise RakingError(f"no cases for margin categories of '{col}': {empty}")
        prepared.append((codes, shares))

    for _ in range(max_iter):
        max_dev = 0.0
        for codes, shares in prepared:
            totals = np.bincount(codes, weights=w, minlength=len(shares))
            current = totals / totals.sum()
            max_dev = max(max_dev, float(np.max(np.abs(current - shares))))
            factor = np.divide(shares, current, out=np.zeros_like(shares), where=current > 0)
            w = w * factor[codes]
        if max_dev < tol:
            return pd.Series(w * n / w.sum(), index=df.index, name="weight")
    raise RakingError(f"raking did not converge within {max_iter} iterations")
