import math

import numpy as np
import pandas as pd
import pytest
from methods_core import (
    Estimate,
    RakingError,
    complete_case,
    cronbach_alpha,
    csat,
    domain_means,
    flag_quality,
    hot_deck,
    little_mcar_test,
    mean,
    mice,
    missing_patterns,
    missing_summary,
    nps,
    pool_rubin,
    rake,
)


@pytest.fixture
def survey():
    rng = np.random.default_rng(1)
    n = 400
    group = rng.choice(["a", "b"], n)
    x = rng.normal(size=n) + (group == "b")
    y = np.clip(np.rint(3 + x + rng.normal(0, 0.5, n)), 1, 5)
    z = np.clip(np.rint(3 + 0.8 * x + rng.normal(0, 0.7, n)), 1, 5)
    df = pd.DataFrame({"response_id": [f"R{i}" for i in range(n)], "group": group, "y": y, "z": z})
    df.loc[rng.random(n) < 0.2, "y"] = np.nan
    df.loc[rng.random(n) < 0.1, "z"] = np.nan
    return df


# quality ------------------------------------------------------------------
def test_flag_quality():
    df = pd.DataFrame(
        {
            "duration_seconds": [300, 320, 50, 310, 290],
            "i1": [1, 2, 3, 4, 4],
            "i2": [2, 2, 1, 4, 4],
            "i3": [3, 2, 5, 4, None],
            "i4": [4, 2, 2, 4, 4],
        }
    )
    out = flag_quality(df, ["i1", "i2", "i3", "i4"])
    assert out["is_speeder"].tolist() == [False, False, True, False, False]
    assert out["is_straightliner"].tolist() == [False, True, False, True, False]
    assert len(out) == len(df)


# missing ------------------------------------------------------------------
def test_missing_summary_and_patterns(survey):
    summary = missing_summary(survey[["y", "z"]])
    assert summary.loc["y", "n_missing"] == survey["y"].isna().sum()
    patterns = missing_patterns(survey[["y", "z"]])
    assert patterns["n"].sum() == len(survey)


def test_little_mcar_test_detects_mar():
    rng = np.random.default_rng(3)
    data = rng.multivariate_normal([0, 0, 0], [[1, 0.6, 0.4], [0.6, 1, 0.5], [0.4, 0.5, 1]], 800)
    mcar = data.copy()
    mcar[rng.random(800) < 0.3, 1] = np.nan
    mar = data.copy()
    mar[data[:, 0] > 0.3, 1] = np.nan
    assert little_mcar_test(pd.DataFrame(mcar)).p_value > 0.01
    result = little_mcar_test(pd.DataFrame(mar))
    assert result.p_value < 1e-6
    assert result.dof == 2


# imputation ---------------------------------------------------------------
@pytest.mark.parametrize("func", ["complete_case", "hot_deck", "mice"])
def test_rejects_non_participants(survey, func):
    bad = survey.copy()
    bad.loc[0, "response_id"] = None
    rng = np.random.default_rng(0)
    with pytest.raises(ValueError, match="participants"):
        if func == "complete_case":
            complete_case(bad, ["y"])
        elif func == "hot_deck":
            hot_deck(bad, ["y"], ["group"], rng)
        else:
            mice(bad, ["y", "z"], rng=rng, m=2)


def test_complete_case(survey):
    assert complete_case(survey, ["y", "z"]).notna().all().all()


def test_hot_deck_uses_donors_from_class(survey):
    res = hot_deck(survey, ["y", "z"], ["group"], np.random.default_rng(5))
    out = res.datasets[0]
    assert out[["y", "z"]].notna().all().all()
    assert res.flags["y"].equals(survey["y"].isna())
    observed = set(survey["y"].dropna())
    assert set(out["y"]) <= observed


def test_mice_properties_and_reproducibility(survey):
    a = mice(survey, ["y", "z"], ["group"], np.random.default_rng(9), m=3, n_iter=5)
    b = mice(survey, ["y", "z"], ["group"], np.random.default_rng(9), m=3, n_iter=5)
    assert len(a.datasets) == 3
    for da, db in zip(a.datasets, b.datasets, strict=True):
        pd.testing.assert_frame_equal(da, db)
        assert da[["y", "z"]].notna().all().all()
        assert set(da["y"]) <= set(survey["y"].dropna())
        observed = survey["y"].notna()
        assert (da.loc[observed, "y"] == survey.loc[observed, "y"]).all()
    assert not a.datasets[0]["y"].equals(a.datasets[1]["y"])
    assert a.flags["z"].equals(survey["z"].isna())


def test_mice_requires_complete_predictors(survey):
    with pytest.raises(ValueError, match="complete"):
        mice(survey, ["y"], ["z"], np.random.default_rng(0), m=2)


# weighting ----------------------------------------------------------------
def test_rake_reaches_margins(survey):
    df = survey.assign(sex=np.where(np.arange(len(survey)) % 3 == 0, "f", "m"))
    margins = {"group": {"a": 300, "b": 700}, "sex": {"f": 0.5, "m": 0.5}}
    w = rake(df, margins)
    assert w.sum() == pytest.approx(len(df))
    share_b = w[df["group"] == "b"].sum() / w.sum()
    share_f = w[df["sex"] == "f"].sum() / w.sum()
    assert share_b == pytest.approx(0.7, abs=1e-5)
    assert share_f == pytest.approx(0.5, abs=1e-5)


def test_rake_rejects_empty_category(survey):
    with pytest.raises(RakingError):
        rake(survey, {"group": {"a": 1, "b": 1, "c": 1}})


# estimation ---------------------------------------------------------------
def test_mean_unweighted_matches_textbook():
    y = np.array([1.0, 2, 3, 4, 5])
    e = mean(y)
    assert e.estimate == 3
    assert e.se == pytest.approx(np.std(y, ddof=1) / math.sqrt(5))
    assert mean(y, np.full(5, 2.0)).estimate == e.estimate


def test_mean_weighted():
    assert mean([1.0, 3.0], [3.0, 1.0]).estimate == pytest.approx(1.5)


def test_domain_means(survey):
    out = domain_means(survey, "y", ["group"])
    assert list(out["group"]) == ["a", "b"]
    assert out.loc[0, "estimate"] == pytest.approx(survey.loc[survey.group == "a", "y"].mean())


def test_pool_rubin_known_values():
    pooled = pool_rubin([Estimate(1, 1, 100), Estimate(2, 1, 100), Estimate(3, 1, 100)])
    assert pooled.estimate == 2
    assert pooled.variance == pytest.approx(1 + 4 / 3)
    assert pooled.dof == pytest.approx(2 / (4 / 7) ** 2)
    small = pool_rubin([Estimate(1, 1, 10), Estimate(2, 1, 10)], dof_complete=10)
    assert small.dof < 10


# scales -------------------------------------------------------------------
def test_nps_and_csat():
    assert nps([10, 9, 8, 7, 0]) == pytest.approx(20)
    assert nps([10, 10, 0, None]) == pytest.approx(100 / 3)
    assert csat([5, 4, 3, 1]) == 50


def test_cronbach_alpha_matches_covariance_formula(survey):
    items = survey[["y", "z"]].dropna().assign(w=lambda d: d.y + d.z)
    cov = items.cov().to_numpy()
    k = 3
    cbar = (cov.sum() - np.trace(cov)) / (k * (k - 1))
    vbar = np.trace(cov) / k
    expected = k * cbar / (vbar + (k - 1) * cbar)
    assert cronbach_alpha(items) == pytest.approx(expected)
