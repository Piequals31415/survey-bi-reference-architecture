"""GSS source: preparation, plasmode replications and a small run on a fake population.

The real cumulative file is not downloaded in tests; a synthetic frame with the GSS codes
stands in for it.
"""

import json
from pathlib import Path

import jsonschema
import numpy as np
import pandas as pd
import pytest
from evaluation import gss
from evaluation.__main__ import results_dir
from evaluation.design import GSS, PlasmodeParameters, RunSettings
from evaluation.prepare import prepare, pseudonym
from evaluation.replication import load
from evaluation.report import WEB_EXPORT, write_report
from evaluation.runner import run_block

SCHEMA = Path(__file__).parents[5] / "contracts" / "demo-data" / "demo-data.schema.json"
SMALL = RunSettings(reps=2, m=2, n_iter=2, fixed=PlasmodeParameters(invited=2_500), source="gss")


def fake_raw(n: int = 6_000, seed: int = 1) -> pd.DataFrame:
    """Frame with the variables and numeric codes of the cumulative file."""
    rng = np.random.default_rng(seed)
    income = rng.lognormal(10, 0.7, n)
    satfin = np.clip(np.rint(2 - 0.8 * (np.log(income) - 10) + rng.normal(0, 0.7, n)), 1, 3)
    raw = pd.DataFrame(
        {
            "year": rng.choice([1972, 1990, 2024], n),
            "id": np.arange(1, n + 1),
            "region": rng.integers(1, 5, n),
            "sex": rng.integers(1, 3, n).astype(float),
            "age": rng.integers(18, 90, n).astype(float),
            "degree": rng.integers(0, 5, n).astype(float),
            "educ": rng.integers(6, 21, n).astype(float),
            "realinc": income,
            "satfin": satfin,
            "happy": rng.integers(1, 4, n).astype(float),
            "finrela": rng.integers(1, 6, n).astype(float),
            "finalter": rng.integers(1, 4, n).astype(float),
            "class": rng.integers(1, 6, n).astype(float),  # 5 = "no class"
        }
    )
    raw.loc[:99, "satfin"] = np.nan
    raw.loc[100:149, "realinc"] = np.nan
    return raw


@pytest.fixture(scope="module")
def population_dir(tmp_path_factory):
    directory = tmp_path_factory.mktemp("gss")
    pop, _ = gss.build_population(fake_raw())
    pop.to_parquet(directory / gss.POPULATION, index=False)
    return directory


@pytest.fixture
def gss_data(population_dir, monkeypatch):
    monkeypatch.setenv("GSS_DATA_DIR", str(population_dir))
    return population_dir


def test_population_filters_and_recodes():
    raw = fake_raw()
    pop, meta = gss.build_population(raw)
    steps = [s["n"] for s in meta["filters"]]
    assert steps[0] == len(raw) and steps[-1] == len(pop)
    assert steps == sorted(steps, reverse=True)
    assert not pop.isna().any().any()
    # "no class" (5) and missing satfin/realinc are excluded.
    assert len(pop) == len(raw.iloc[150:][raw["class"].iloc[150:] != 5])
    # satfin is reversed: 1 "pretty well satisfied" becomes 3.
    kept = raw.iloc[150:][raw["class"].iloc[150:] != 5]
    original = kept.set_index("id")["satfin"]
    ids = pop["customer_id"].str.split("-").str[1].astype(int)
    assert (pop["satfin"].to_numpy() == 4 - original.loc[ids].to_numpy()).all()
    assert set(pop.region) == set(gss.REGIONS.values())
    thirds = pop.groupby("income_group").size()
    assert thirds.between(len(pop) / 3 - 2, len(pop) / 3 + 2).all()
    assert pop["customer_id"].is_unique
    assert gss.digest(pop) == gss.digest(pop.copy())


def test_missing_data_gives_a_clear_hint(tmp_path, monkeypatch):
    monkeypatch.setenv("GSS_DATA_DIR", str(tmp_path))
    with pytest.raises(SystemExit, match="gss-data"):
        gss.load_population()


def test_plasmode_keeps_real_answers_as_truth(gss_data):
    data = load("MAR", 0, SMALL)
    population, _ = gss.load_population()
    assert data.truth.theta1 == pytest.approx(population.answers["satfin"].mean())
    assert data.truth.theta2 == pytest.approx((population.answers["satfin"] == 3).mean())
    assert len(data.truth.theta3) == 20  # 4 regions x 5 degrees
    f = data.funnel
    assert f["population"] == len(population.customers)
    assert f["population"] > f["invited"] > f["responded"] > f["analysed"] > f["linked"]
    assert f["responded"] / f["invited"] == pytest.approx(0.25, abs=0.03)
    # Answers of analysed participants are the real ones (speeders are excluded).
    real = population.answers.set_index(pseudonym(population.customers["customer_id"]))
    observed = data.m1.set_index("pseudonym")["satfin"].dropna()
    assert (observed == real.loc[observed.index, "satfin"]).mean() > 0.95
    # CRM attributes only after linkage (M2).
    assert "log_income" in data.m2.columns and "log_income" not in data.m1.columns


def test_plasmode_is_reproducible(gss_data):
    a, b = load("MNAR", 1, SMALL), load("MNAR", 1, SMALL)
    pd.testing.assert_frame_equal(a.m1, b.m1)
    assert a.funnel == b.funnel
    assert not load("MNAR", 0, SMALL).m1.equals(a.m1)


def test_prepare_uses_gss_roles(gss_data):
    from evaluation.prepare import plasmode_replication

    tenant = plasmode_replication("MCAR", 0, SMALL.fixed)
    prepared = prepare(tenant, GSS)
    assert set(GSS.self_reported) <= set(prepared.m1.columns)


def test_settings_must_match_source():
    with pytest.raises(ValueError):
        RunSettings(reps=1, source="gss")
    assert RunSettings.for_source("gss", 3).to_dict()["source"] == "gss"


def test_results_of_gss_go_to_own_directory():
    assert results_dir(Path("results"), "simulator") == Path("results")
    assert results_dir(Path("results"), "gss") == Path("results/gss")


def test_gss_run_and_export(gss_data, tmp_path):
    out = tmp_path / "gss"
    for block in ("block-a", "block-b"):
        run_block(block, out / block, SMALL, workers=1, log=lambda _: None)
        meta = json.loads((out / block / "meta.json").read_text())
        assert meta["source"]["name"] == "gss"
        assert meta["source"]["population_sha256"]
    checks = write_report(out)
    assert set(checks) == {f"H{i}" for i in range(1, 7)}
    export = json.loads((out / WEB_EXPORT).read_text())
    schema = json.loads(SCHEMA.read_text())
    jsonschema.validate(export, {"$defs": schema["$defs"], "$ref": "#/$defs/evaluation"})
    assert export["tenant"] == GSS.tenant
    assert export["dataSource"]["kind"] == "real"
    assert export["dataSource"]["target"]["variable"] == "satfin"
    assert len(export["walkthrough"]) == 2
    step = export["walkthrough"][0]
    assert step["seed"] == 20260 and len(step["estimates"]) == 8
