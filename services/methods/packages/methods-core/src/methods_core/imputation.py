"""Stage 6b: item imputation (complete case, hot-deck, MICE with predictive mean matching).

Separation rule (R3): imputation is only allowed for survey participants. Every function
requires a fully populated participant id column; rows of non-participants are rejected.
Company (CRM) attributes may be passed as predictors, never as targets.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
import pandas as pd

PARTICIPANT_ID = "response_id"


@dataclass(frozen=True)
class ImputationResult:
    """Completed datasets (one for single, m for multiple imputation) and imputation flags.

    `flags` has the target columns and is True exactly where a value was imputed.
    """

    datasets: list[pd.DataFrame]
    flags: pd.DataFrame


def _require_participants(df: pd.DataFrame, id_col: str) -> None:
    if id_col not in df.columns or df[id_col].isna().any():
        raise ValueError(
            f"imputation is only allowed for participants: every row needs a '{id_col}'"
        )


def complete_case(
    df: pd.DataFrame, cols: Sequence[str], id_col: str = PARTICIPANT_ID
) -> pd.DataFrame:
    """Rows without missing values in `cols`."""
    _require_participants(df, id_col)
    return df.dropna(subset=list(cols))


def hot_deck(
    df: pd.DataFrame,
    target_cols: Sequence[str],
    class_cols: Sequence[str],
    rng: np.random.Generator,
    id_col: str = PARTICIPANT_ID,
) -> ImputationResult:
    """Random hot-deck within imputation classes.

    Each missing value is replaced by the observed value of a random donor from the same
    class. If the class has no donor, the donor is drawn from all observed values.
    """
    _require_participants(df, id_col)
    targets = list(target_cols)
    out = df.copy()
    out[targets] = out[targets].astype(float)
    flags = out[targets].isna()
    if class_cols:
        groups = out.groupby(list(class_cols), dropna=False, sort=False).indices.values()
    else:
        groups = [np.arange(len(out))]
    for col in targets:
        values = out[col].to_numpy(copy=True)
        pool_all = values[~np.isnan(values)]
        for idx in groups:
            local = values[idx]
            missing = np.isnan(local)
            if not missing.any():
                continue
            pool = local[~missing]
            if len(pool) == 0:
                pool = pool_all
            if len(pool) == 0:
                raise ValueError(f"no observed values to impute '{col}'")
            local[missing] = rng.choice(pool, size=missing.sum())
            values[idx] = local
        out[col] = values
    return ImputationResult([out], flags)


def _design(frame: pd.DataFrame) -> np.ndarray:
    encoded = pd.get_dummies(frame, drop_first=True, dtype=float)
    return np.column_stack([np.ones(len(frame)), encoded.to_numpy(float)])


def _pmm_draw(
    x: np.ndarray,
    y: np.ndarray,
    observed: np.ndarray,
    n_donors: int,
    rng: np.random.Generator,
) -> np.ndarray:
    """One PMM step (Rubin 1987; van Buuren 2018, type-1 matching)."""
    x_obs, y_obs = x[observed], y[observed]
    beta_hat, *_ = np.linalg.lstsq(x_obs, y_obs, rcond=None)
    dof = max(len(y_obs) - x.shape[1], 1)
    resid = y_obs - x_obs @ beta_hat
    sigma2 = float(resid @ resid) / rng.chisquare(dof)
    xtx_inv = np.linalg.pinv(x_obs.T @ x_obs)
    beta_star = rng.multivariate_normal(beta_hat, sigma2 * xtx_inv, method="cholesky")

    pred_obs = x_obs @ beta_hat
    pred_mis = x[~observed] @ beta_star
    k = min(n_donors, len(y_obs))
    distance = np.abs(pred_mis[:, None] - pred_obs[None, :])
    nearest = np.argpartition(distance, k - 1, axis=1)[:, :k]
    chosen = nearest[np.arange(len(pred_mis)), rng.integers(0, k, len(pred_mis))]
    return y_obs[chosen]


def mice(
    df: pd.DataFrame,
    target_cols: Sequence[str],
    predictor_cols: Sequence[str] = (),
    rng: np.random.Generator | None = None,
    m: int = 20,
    n_iter: int = 10,
    n_donors: int = 5,
    id_col: str = PARTICIPANT_ID,
) -> ImputationResult:
    """Multiple imputation by chained equations with predictive mean matching.

    Every target is imputed from all other targets plus `predictor_cols` (categorical
    predictors are dummy-coded). Predictors outside the targets must be complete. Whether
    company attributes may be used (mode M2) is decided by the caller via `predictor_cols`.
    """
    _require_participants(df, id_col)
    if rng is None:
        raise ValueError("rng is required for reproducible imputation")
    targets = list(target_cols)
    predictors = [c for c in predictor_cols if c not in targets]
    if df[predictors].isna().any().any():
        raise ValueError("predictor columns outside the targets must be complete")

    y = df[targets].astype(float).to_numpy()
    observed = ~np.isnan(y)
    if (observed.sum(axis=0) < 2).any():
        raise ValueError("every target needs at least two observed values")
    fixed = _design(df[predictors]) if predictors else np.ones((len(df), 1))
    flags = pd.DataFrame(~observed, index=df.index, columns=targets)

    datasets = []
    for _ in range(m):
        current = y.copy()
        for j in range(len(targets)):
            miss = ~observed[:, j]
            current[miss, j] = rng.choice(y[observed[:, j], j], size=miss.sum())
        for _ in range(n_iter):
            for j in range(len(targets)):
                if observed[:, j].all():
                    continue
                others = np.delete(current, j, axis=1)
                x = np.column_stack([fixed, others])
                current[~observed[:, j], j] = _pmm_draw(
                    x, current[:, j], observed[:, j], n_donors, rng
                )
        completed = df.copy()
        completed[targets] = current
        datasets.append(completed)
    return ImputationResult(datasets, flags)
