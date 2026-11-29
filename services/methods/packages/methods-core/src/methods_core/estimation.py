"""Stage 6d: estimators with standard errors and pooling of multiple imputations."""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy import stats


@dataclass(frozen=True)
class Estimate:
    """Point estimate with standard error, degrees of freedom and confidence interval."""

    estimate: float
    se: float
    dof: float
    level: float = 0.95

    @property
    def variance(self) -> float:
        return self.se**2

    @property
    def ci(self) -> tuple[float, float]:
        q = (
            stats.t.ppf(0.5 + self.level / 2, self.dof)
            if math.isfinite(self.dof)
            else (stats.norm.ppf(0.5 + self.level / 2))
        )
        return self.estimate - q * self.se, self.estimate + q * self.se

    def covers(self, value: float) -> bool:
        low, high = self.ci
        return low <= value <= high


def mean(values: pd.Series | np.ndarray, weights: pd.Series | np.ndarray | None = None) -> Estimate:
    """(Weighted) mean as a ratio estimator; variance by Taylor linearisation.

    Missing values are dropped. Without weights this is the sample mean with s²/n.
    """
    y = np.asarray(values, dtype=float)
    w = np.ones_like(y) if weights is None else np.asarray(weights, dtype=float)
    keep = ~np.isnan(y)
    y, w = y[keep], w[keep]
    n = len(y)
    if n < 2:
        raise ValueError("at least two observations are required")
    est = float(np.sum(w * y) / np.sum(w))
    z = w * (y - est) / np.sum(w)
    var = n / (n - 1) * float(np.sum((z - z.mean()) ** 2))
    return Estimate(est, math.sqrt(var), dof=n - 1)


def proportion(
    indicator: pd.Series | np.ndarray, weights: pd.Series | np.ndarray | None = None
) -> Estimate:
    """(Weighted) share of True values, e.g. a top-2-box share."""
    return mean(np.asarray(indicator, dtype=float), weights)


def domain_means(
    df: pd.DataFrame,
    value: str,
    by: Sequence[str],
    weights: str | None = None,
) -> pd.DataFrame:
    """Mean of `value` per domain with n, standard error and confidence interval."""
    rows = []
    for key, group in df.groupby(list(by), observed=True, sort=True):
        key = key if isinstance(key, tuple) else (key,)
        y = group[value].astype(float)
        n = int(y.notna().sum())
        row = dict(zip(by, key, strict=True)) | {"n": n}
        if n >= 2:
            e = mean(y, group[weights] if weights else None)
            row |= {"estimate": e.estimate, "se": e.se, "ci_low": e.ci[0], "ci_high": e.ci[1]}
        else:
            row |= {"estimate": y.mean(), "se": np.nan, "ci_low": np.nan, "ci_high": np.nan}
        rows.append(row)
    return pd.DataFrame(rows)


def pool_rubin(estimates: Sequence[Estimate], dof_complete: float = math.inf) -> Estimate:
    """Combine estimates from m imputed datasets with Rubin's rules (Rubin 1987).

    Degrees of freedom follow Barnard & Rubin (1999) when `dof_complete` is finite.
    """
    m = len(estimates)
    if m < 2:
        raise ValueError("pooling needs at least two imputations")
    q = np.array([e.estimate for e in estimates])
    u = np.array([e.variance for e in estimates])
    qbar = float(q.mean())
    ubar = float(u.mean())
    b = float(q.var(ddof=1))
    total = ubar + (1 + 1 / m) * b
    if b == 0:
        return Estimate(qbar, math.sqrt(total), dof_complete)
    lam = (1 + 1 / m) * b / total
    dof_old = (m - 1) / lam**2
    if math.isfinite(dof_complete):
        dof_obs = (dof_complete + 1) / (dof_complete + 3) * dof_complete * (1 - lam)
        dof = 1 / (1 / dof_old + 1 / dof_obs)
    else:
        dof = dof_old
    return Estimate(qbar, math.sqrt(total), dof)
