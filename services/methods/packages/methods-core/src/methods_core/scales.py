"""Stage 6d: scores and scale reliability."""

from __future__ import annotations

import numpy as np
import pandas as pd


def _weighted_share(mask: np.ndarray, weights: np.ndarray) -> float:
    return float(np.sum(weights * mask) / np.sum(weights))


def nps(scores: pd.Series | np.ndarray, weights: pd.Series | np.ndarray | None = None) -> float:
    """Net Promoter Score in [-100, 100]: share of 9–10 minus share of 0–6."""
    s = np.asarray(scores, dtype=float)
    w = np.ones_like(s) if weights is None else np.asarray(weights, dtype=float)
    keep = ~np.isnan(s)
    s, w = s[keep], w[keep]
    return 100 * (_weighted_share(s >= 9, w) - _weighted_share(s <= 6, w))


def csat(
    scores: pd.Series | np.ndarray,
    weights: pd.Series | np.ndarray | None = None,
    top: int = 4,
) -> float:
    """Customer satisfaction score in percent: share of ratings >= `top`."""
    s = np.asarray(scores, dtype=float)
    w = np.ones_like(s) if weights is None else np.asarray(weights, dtype=float)
    keep = ~np.isnan(s)
    return 100 * _weighted_share(s[keep] >= top, w[keep])


def cronbach_alpha(items: pd.DataFrame) -> float:
    """Cronbach's alpha on complete rows (listwise deletion)."""
    x = items.astype(float).dropna().to_numpy()
    k = x.shape[1]
    if k < 2:
        raise ValueError("at least two items are required")
    item_var = x.var(axis=0, ddof=1).sum()
    total_var = x.sum(axis=1).var(ddof=1)
    return float(k / (k - 1) * (1 - item_var / total_var))
