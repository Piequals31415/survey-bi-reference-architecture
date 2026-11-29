"""Integration test: every condition of block A runs with methods-core alone.

The data come from the simulator. Linkage is simulated by joining on customer_id; the
evaluation package will later do the same via pseudonyms.
"""

import time

import numpy as np
import pandas as pd
import pytest
from methods_core import complete_case, flag_quality, hot_deck, mean, mice, pool_rubin, rake
from simulator import SimulationConfig, simulate

ITEMS = [f"item_{i}" for i in range(1, 6)]
ANSWERS = ["satisfaction_overall", "nps", *ITEMS]
CRM = ["region", "tariff", "age", "tenure_months"]
AGE_BINS = [0, 35, 50, 65, 200]


def prepare(mechanism: str, seed: int = 11, n: int = 4000):
    tenant = simulate(SimulationConfig(n_customers=n, missing_mechanism=mechanism, seed=seed))
    customers = tenant.zone_a["customers"].assign(
        age_group=lambda d: pd.cut(d.age, AGE_BINS).astype(str)
    )
    b = tenant.zone_b
    df = (
        b["responses"]
        .merge(b["invitations"][["invitation_id", "customer_id"]], on="invitation_id")
        .merge(b["consents"], on="response_id")
        .merge(customers, on="customer_id")
    )
    df[ANSWERS] = df[ANSWERS].astype(float)
    df = flag_quality(df, ITEMS)
    df = df[~df.is_speeder & ~df.is_straightliner]
    margins = {
        col: customers[col].value_counts().to_dict() for col in ["region", "tariff", "age_group"]
    }
    truth = tenant.ground_truth["satisfaction"]["true_satisfaction_overall"].mean()
    return df, margins, truth


def estimate(df, margins, method, weighted, rng):
    target = "satisfaction_overall"
    if method == "mice_crm":
        df = df[df.linkage_consent]
    if method == "cc":
        datasets = [complete_case(df, [target])]
    elif method == "hot_deck":
        datasets = hot_deck(df, ANSWERS, [], rng).datasets
    else:
        predictors = ["duration_seconds"] + (CRM if method == "mice_crm" else [])
        datasets = mice(df, ANSWERS, predictors, rng, m=5, n_iter=5).datasets
    estimates = []
    for d in datasets:
        w = rake(d, margins) if weighted else None
        estimates.append(mean(d[target], w))
    return estimates[0] if len(estimates) == 1 else pool_rubin(estimates)


@pytest.mark.parametrize("mechanism", ["MCAR", "MAR", "MNAR"])
@pytest.mark.parametrize("method", ["cc", "hot_deck", "mice", "mice_crm"])
@pytest.mark.parametrize("weighted", [False, True])
def test_block_a_condition_runs(mechanism, method, weighted):
    df, margins, truth = prepare(mechanism)
    est = estimate(df, margins, method, weighted, np.random.default_rng(1))
    assert 1 <= est.estimate <= 5
    assert est.se > 0
    # MNAR bias is expected (hypothesis H3); the bound only catches gross errors.
    assert abs(est.estimate - truth) < (1.0 if mechanism == "MNAR" else 0.3)


def test_mcar_complete_case_covers_truth():
    df, margins, truth = prepare("MCAR")
    assert estimate(df, margins, "cc", False, None).covers(truth)


def test_mar_weighting_reduces_bias():
    df, margins, truth = prepare("MAR", n=10_000)
    rng = np.random.default_rng(2)
    plain = estimate(df, margins, "cc", False, rng)
    raked = estimate(df, margins, "cc", True, rng)
    assert abs(raked.estimate - truth) < abs(plain.estimate - truth)


def test_mice_runtime_full_size():
    """Basis for the pilot run (EVALUATIONSDESIGN.md §6): one MICE run, m = 20."""
    df, _, _ = prepare("MAR", n=10_000)
    start = time.perf_counter()
    mice(df, ANSWERS, ["duration_seconds", *CRM], np.random.default_rng(0), m=20)
    elapsed = time.perf_counter() - start
    print(f"\nMICE m=20, n={len(df)}: {elapsed:.2f} s")
    assert elapsed < 30
