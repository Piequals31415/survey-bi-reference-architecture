"""Performance measures with Monte Carlo standard errors (Morris, White & Crowther 2019)."""

from __future__ import annotations

import numpy as np
import pandas as pd

A_KEYS = ["mechanism", "method", "weighting", "estimand", "cell"]
B_KEYS = ["mode", "method", "k"]


def performance(estimate, truth, ci_low, ci_high) -> dict:
    """Bias, empirical SE, RMSE and coverage of one condition, each with MCSE.

    Replications without an estimate (NaN) are left out; `n_rep` counts the rest.
    """
    est = np.asarray(estimate, float)
    keep = ~np.isnan(est)
    est = est[keep]
    err = est - np.asarray(truth, float)[keep]
    low, high = np.asarray(ci_low, float)[keep], np.asarray(ci_high, float)[keep]
    r = len(est)
    if r < 2:
        return {"n_rep": r}
    bias = float(err.mean())
    emp_se = float(est.std(ddof=1))
    sq = err**2
    mse = float(sq.mean())
    rmse = float(np.sqrt(mse))
    mcse_mse = float(np.sqrt(((sq - mse) ** 2).sum() / (r * (r - 1))))
    truth_kept = np.asarray(truth, float)[keep]
    cover = (low <= truth_kept) & (truth_kept <= high)
    coverage = float(cover.mean())
    return {
        "n_rep": r,
        "bias": bias,
        "mcse_bias": emp_se / np.sqrt(r),
        "emp_se": emp_se,
        "mcse_emp_se": emp_se / np.sqrt(2 * (r - 1)),
        "rmse": rmse,
        "mcse_rmse": mcse_mse / (2 * rmse) if rmse > 0 else 0.0,
        "coverage": coverage,
        "mcse_coverage": float(np.sqrt(coverage * (1 - coverage) / r)),
    }


def relative_efficiency(err: np.ndarray, err_ref: np.ndarray) -> tuple[float, float]:
    """RMSE(method) / RMSE(reference) with a paired jackknife MCSE over replications."""
    keep = ~(np.isnan(err) | np.isnan(err_ref))
    a, b = err[keep] ** 2, err_ref[keep] ** 2
    r = len(a)
    if r < 2 or b.sum() == 0:
        return np.nan, np.nan
    ratio = float(np.sqrt(a.mean() / b.mean()))
    with np.errstate(divide="ignore", invalid="ignore"):
        loo = np.sqrt((a.sum() - a) / (b.sum() - b))
    mcse = float(np.sqrt((r - 1) / r * ((loo - loo.mean()) ** 2).sum()))
    return ratio, mcse


def block_a_metrics(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per condition, estimand and (for θ3) cell."""
    raw = raw.sort_values(["rep"])
    rows = []
    for key, g in raw.groupby(A_KEYS, sort=False):
        rows.append(
            dict(zip(A_KEYS, key, strict=True))
            | performance(g["estimate"], g["truth"], g["ci_low"], g["ci_high"])
        )
    out = pd.DataFrame(rows)

    # Relative efficiency against CC without weighting (same mechanism, estimand, cell).
    on = ["mechanism", "estimand", "cell", "rep"]
    err = raw.assign(err=raw["estimate"] - raw["truth"])
    ref = err[(err.method == "cc") & ~err.weighting][[*on, "err"]].rename(
        columns={"err": "err_ref"}
    )
    paired = err.merge(ref, on=on, how="left")
    eff = {
        key: relative_efficiency(g["err"].to_numpy(), g["err_ref"].to_numpy())
        for key, g in paired.groupby(A_KEYS, sort=False)
    }
    keys = list(out[A_KEYS].itertuples(index=False, name=None))
    out["rel_efficiency"] = [eff[k][0] for k in keys]
    out["mcse_rel_efficiency"] = [eff[k][1] for k in keys]
    return out


def summarise_theta3(metrics: pd.DataFrame) -> pd.DataFrame:
    """θ3 over its 20 cells: mean absolute bias, RMSE over cells, mean coverage.

    MCSEs are the root mean square of the cell MCSEs (a conservative approximation).
    """
    cells = metrics[metrics.estimand == "theta3"]
    rows = []
    for key, g in cells.groupby(["mechanism", "method", "weighting"], sort=False):
        rows.append(
            dict(zip(["mechanism", "method", "weighting"], key, strict=True))
            | {
                "estimand": "theta3",
                "cell": "",
                "n_rep": int(g["n_rep"].min()),
                "bias": float(g["bias"].abs().mean()),
                "mcse_bias": float(np.sqrt((g["mcse_bias"] ** 2).mean())),
                "emp_se": float(g["emp_se"].mean()),
                "mcse_emp_se": float(np.sqrt((g["mcse_emp_se"] ** 2).mean())),
                "rmse": float(np.sqrt((g["rmse"] ** 2).mean())),
                "mcse_rmse": float(np.sqrt((g["mcse_rmse"] ** 2).mean())),
                "coverage": float(g["coverage"].mean()),
                "mcse_coverage": float(np.sqrt((g["mcse_coverage"] ** 2).mean())),
                "rel_efficiency": float(g["rel_efficiency"].mean()),
                "mcse_rel_efficiency": float(np.sqrt((g["mcse_rel_efficiency"] ** 2).mean())),
            }
        )
    return pd.DataFrame(rows)


def block_b_metrics(raw: pd.DataFrame) -> pd.DataFrame:
    """Means over replications with MCSE (SD / √R) per mode, method and k."""
    raw = raw.assign(
        suppressed_share=raw.suppressed_cells / raw.cells,
        disclosure_with_gate=raw.disclosed_with_gate / raw.participants,
        disclosure_without_gate=raw.disclosed_without_gate / raw.participants,
    )
    measures = [
        "suppressed_share",
        "theta3_rmse",
        "population_share_suppressed",
        "disclosure_with_gate",
        "disclosure_without_gate",
        "participants",
    ]
    rows = []
    for key, g in raw.groupby(B_KEYS, sort=False):
        row = dict(zip(B_KEYS, key, strict=True)) | {"n_rep": len(g)}
        for col in measures:
            values = g[col].astype(float).dropna()
            row[col] = float(values.mean())
            row[f"mcse_{col}"] = float(values.std(ddof=1) / np.sqrt(len(values)))
        row["max_disclosure_with_gate"] = float(g["disclosure_with_gate"].max())
        rows.append(row)
    return pd.DataFrame(rows)
