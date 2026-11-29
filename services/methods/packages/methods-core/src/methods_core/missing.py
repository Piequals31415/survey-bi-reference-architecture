"""Stage 6a: missing-data diagnostics."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy import stats


def missing_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Number and share of missing values per column."""
    n_missing = df.isna().sum()
    return pd.DataFrame({"n_missing": n_missing, "share_missing": n_missing / len(df)})


def missing_patterns(df: pd.DataFrame) -> pd.DataFrame:
    """Frequency of each missingness pattern (True = missing), most frequent first."""
    pattern = df.isna()
    counts = pattern.value_counts().rename("n").reset_index()
    return counts.sort_values("n", ascending=False, ignore_index=True)


@dataclass(frozen=True)
class LittleTestResult:
    statistic: float
    dof: int
    p_value: float


def _em_normal(x: np.ndarray, max_iter: int = 200, tol: float = 1e-8):
    """ML estimates of mean and covariance of a multivariate normal with missing values."""
    n, p = x.shape
    obs = ~np.isnan(x)
    mu = np.nanmean(x, axis=0)
    sigma = np.diag(np.nanvar(x, axis=0))
    for _ in range(max_iter):
        sum_x = np.zeros(p)
        sum_xx = np.zeros((p, p))
        for i in range(n):
            o, m = obs[i], ~obs[i]
            xi = x[i].copy()
            ci = np.zeros((p, p))
            if m.any():
                s_oo_inv = np.linalg.pinv(sigma[np.ix_(o, o)])
                s_mo = sigma[np.ix_(m, o)]
                xi[m] = mu[m] + s_mo @ s_oo_inv @ (x[i, o] - mu[o])
                ci[np.ix_(m, m)] = sigma[np.ix_(m, m)] - s_mo @ s_oo_inv @ s_mo.T
            sum_x += xi
            sum_xx += np.outer(xi, xi) + ci
        new_mu = sum_x / n
        new_sigma = sum_xx / n - np.outer(new_mu, new_mu)
        converged = np.max(np.abs(new_mu - mu)) < tol and np.max(np.abs(new_sigma - sigma)) < tol
        mu, sigma = new_mu, new_sigma
        if converged:
            break
    return mu, sigma


def little_mcar_test(df: pd.DataFrame) -> LittleTestResult:
    """Little's (1988) chi-square test of the MCAR hypothesis for numeric columns.

    Rows without any observed value are ignored. A small p-value is evidence against MCAR;
    a large p-value does not prove MCAR.
    """
    x = df.astype(float).to_numpy()
    x = x[~np.isnan(x).all(axis=1)]
    p = x.shape[1]
    mu, sigma = _em_normal(x)

    obs = ~np.isnan(x)
    patterns, inverse = np.unique(obs, axis=0, return_inverse=True)
    statistic = 0.0
    dof = 0
    for k, pattern in enumerate(patterns):
        rows = x[inverse.ravel() == k][:, pattern]
        diff = rows.mean(axis=0) - mu[pattern]
        statistic += len(rows) * diff @ np.linalg.pinv(sigma[np.ix_(pattern, pattern)]) @ diff
        dof += int(pattern.sum())
    dof -= p
    p_value = float(stats.chi2.sf(statistic, dof)) if dof > 0 else float("nan")
    return LittleTestResult(float(statistic), dof, p_value)
