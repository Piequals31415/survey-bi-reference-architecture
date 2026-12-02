"""One replication of block A (estimation) and block B (disclosure control)."""

from __future__ import annotations

import math

import numpy as np
import pandas as pd
from methods_core import (
    Estimate,
    apply_gate,
    complete_case,
    disclose,
    hot_deck,
    mean,
    mice,
    pool_rubin,
    proportion,
    rake,
    tabulate,
)

from evaluation.design import (
    ANSWERS,
    BLOCK_B_MECHANISM,
    BLOCK_B_METHODS,
    CRM_PREDICTORS,
    DOMAIN,
    K_VALUES,
    MECHANISMS,
    METHODS,
    MODES,
    PUBLISHED_TABLES,
    QUASI_IDENTIFIERS,
    TARGET,
    TOP2_THRESHOLD,
    WEIGHTING,
    RunSettings,
)
from evaluation.prepare import (
    SELF_REPORTED,
    Prepared,
    cell_key,
    method_rng,
    prepare,
    simulate_replication,
)

M1_PREDICTORS = ("duration_seconds", *SELF_REPORTED)
M2_PREDICTORS = (*M1_PREDICTORS, *CRM_PREDICTORS)


def impute(
    data: Prepared, method: str, rng: np.random.Generator, settings: RunSettings
) -> list[pd.DataFrame]:
    """Completed datasets of a method: one for CC and hot-deck, m for MICE."""
    if method == "cc":
        return [complete_case(data.m1, [TARGET])]
    if method == "hot_deck":
        return hot_deck(data.m1, list(ANSWERS), list(DOMAIN), rng).datasets
    if method == "mice":
        frame, predictors = data.m1, M1_PREDICTORS
    elif method == "mice_crm":
        frame, predictors = data.m2, M2_PREDICTORS
    else:
        raise ValueError(f"unknown method '{method}'")
    result = mice(frame, list(ANSWERS), list(predictors), rng, m=settings.m, n_iter=settings.n_iter)
    return result.datasets


def _pool(estimates: list[Estimate], n: int) -> Estimate:
    if len(estimates) == 1:
        return estimates[0]
    return pool_rubin(estimates, dof_complete=n - 1)


def _row(estimand: str, cell: str, est: Estimate, truth: float, n: int) -> dict:
    low, high = est.ci if math.isfinite(est.se) else (math.nan, math.nan)
    return {
        "estimand": estimand,
        "cell": cell,
        "estimate": est.estimate,
        "se": est.se,
        "ci_low": low,
        "ci_high": high,
        "truth": truth,
        "n": n,
    }


def estimate_all(datasets: list[pd.DataFrame], weights: pd.Series | None, data: Prepared):
    """θ1, θ2 and θ3 (pooled with Rubin's rules over the datasets)."""
    n = len(datasets[0])
    t1, t2 = [], []
    cells: dict[str, list[Estimate]] = {}
    cell_n: dict[str, int] = {}
    for d in datasets:
        y = d[TARGET]
        t1.append(mean(y, weights))
        t2.append(proportion(y >= TOP2_THRESHOLD, weights))
        keys = cell_key(d)
        for key, idx in d.groupby(keys, sort=True).indices.items():
            cell_n[key] = len(idx)
            if len(idx) >= 2:
                w = None if weights is None else weights.iloc[idx]
                cells.setdefault(key, []).append(mean(y.iloc[idx], w))
    rows = [
        _row("theta1", "", _pool(t1, n), data.truth.theta1, n),
        _row("theta2", "", _pool(t2, n), data.truth.theta2, n),
    ]
    for key, truth in data.truth.theta3.items():
        ests = cells.get(key, [])
        if len(ests) == len(datasets):
            rows.append(_row("theta3", key, _pool(ests, cell_n[key]), truth, cell_n[key]))
        else:  # fewer than two cases in the cell: no estimate
            rows.append(_row("theta3", key, Estimate(math.nan, math.nan, math.nan), truth, 0))
    return rows


def block_a(mechanism: str, rep: int, settings: RunSettings) -> pd.DataFrame:
    """All 4 × 2 conditions of block A on the dataset of (mechanism, rep)."""
    data = prepare(simulate_replication(mechanism, rep, settings.fixed))
    rows = []
    for method in METHODS:
        datasets = impute(data, method, method_rng(rep, mechanism, method), settings)
        for weighted in WEIGHTING:
            # Raking variables are complete and equal in all imputations: rake once.
            weights = rake(datasets[0], data.margins) if weighted else None
            for row in estimate_all(datasets, weights, data):
                rows.append(
                    {"mechanism": mechanism, "rep": rep, "method": method, "weighting": weighted}
                    | row
                )
    return pd.DataFrame(rows)


def _person_values(data: Prepared, mode: str, method: str, rng, settings) -> pd.DataFrame:
    """Analysis set with one value per person (mean over imputations) and the QIs."""
    if method == "cc":
        frame = data.m1 if mode == "M1" else data.m2
        out = complete_case(frame, [TARGET]).copy()
        return out.set_index("pseudonym")[[*QUASI_IDENTIFIERS, TARGET]]
    datasets = impute(data, method, rng, settings)
    out = datasets[0].copy()
    out[TARGET] = np.mean([d[TARGET].to_numpy(float) for d in datasets], axis=0)
    return out.set_index("pseudonym")[[*QUASI_IDENTIFIERS, TARGET]]


def _disclosed(published, people: pd.DataFrame, truth: pd.Series) -> int:
    found = disclose(published, people, TARGET)
    if found.empty:
        return 0
    return int((found.astype(float) == truth.loc[found.index].to_numpy()).sum())


def block_b(rep: int, settings: RunSettings) -> pd.DataFrame:
    """All 2 × 3 × 2 conditions of block B on the MAR dataset of replication `rep`."""
    mechanism = BLOCK_B_MECHANISM
    data = prepare(simulate_replication(mechanism, rep, settings.fixed))
    population = data.truth.domain_size.sum()
    rows = []
    for mode in MODES:
        for method in BLOCK_B_METHODS[mode]:
            rng = method_rng(rep, mechanism, f"{mode}-{method}", block="B")
            people = _person_values(data, mode, method, rng, settings)
            truth = data.truth_by_pseudonym.loc[people.index]
            working = [tabulate(people, list(by), TARGET) for by in PUBLISHED_TABLES]
            open_tables = [w[["n", "mean"]] for w in working]
            disclosed_open = _disclosed(open_tables, people, truth)
            for k in K_VALUES:
                gated = [apply_gate(w, k).table for w in working]
                occupied = sum(int((w["n"] > 0).sum()) for w in working)
                suppressed = sum(
                    int((g["suppressed"] & (w["n"] > 0)).sum())
                    for g, w in zip(gated, working, strict=True)
                )
                theta3 = gated[0]
                keys = [f"{r}|{t}" for r, t in theta3.index]
                published = pd.Series(theta3["mean"].to_numpy(), index=keys)
                hidden = pd.Series(theta3["suppressed"].to_numpy(), index=keys)
                err = (published - data.truth.theta3.reindex(keys)).dropna()
                size = data.truth.domain_size.reindex(keys).fillna(0)
                rows.append(
                    {
                        "rep": rep,
                        "mode": mode,
                        "method": method,
                        "k": k,
                        "participants": len(people),
                        "cells": occupied,
                        "suppressed_cells": suppressed,
                        "theta3_rmse": float(np.sqrt((err**2).mean())) if len(err) else np.nan,
                        "theta3_cells_published": len(err),
                        "population_share_suppressed": float(size[hidden].sum() / population),
                        "disclosed_with_gate": _disclosed(gated, people, truth),
                        "disclosed_without_gate": disclosed_open,
                    }
                )
    return pd.DataFrame(rows)


def tasks(block: str, reps: int) -> list[tuple[str, str, int]]:
    """Work units (block, mechanism, rep)."""
    if block == "block-a":
        return [(block, mech, r) for mech in MECHANISMS for r in range(reps)]
    return [(block, BLOCK_B_MECHANISM, r) for r in range(reps)]


def run_task(block: str, mechanism: str, rep: int, settings: RunSettings) -> pd.DataFrame:
    if block == "block-a":
        return block_a(mechanism, rep, settings)
    return block_b(rep, settings)
