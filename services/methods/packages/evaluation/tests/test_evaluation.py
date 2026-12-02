import json
from pathlib import Path

import evaluation
import jsonschema
import methods_core
import numpy as np
import pandas as pd
import pytest
from evaluation.design import FixedParameters, RunSettings
from evaluation.metrics import performance, relative_efficiency
from evaluation.prepare import prepare, pseudonym, simulate_replication
from evaluation.report import WEB_EXPORT, write_report
from evaluation.runner import _part_path, run_block

SCHEMA = Path(__file__).parents[5] / "contracts" / "demo-data" / "demo-data.schema.json"
SMALL = RunSettings(reps=2, m=2, n_iter=2, fixed=FixedParameters(n_customers=2_000))


def test_evaluation_uses_shared_methods_core():
    assert methods_core.__version__ == evaluation.METHODS_CORE_VERSION


def test_performance_matches_hand_calculation():
    est = np.array([1.0, 3.0, np.nan])
    res = performance(est, [2.0, 2.0, 2.0], [0.5, 2.5, 0], [1.5, 3.5, 0])
    assert res["n_rep"] == 2
    assert res["bias"] == 0
    assert res["rmse"] == 1
    assert res["coverage"] == 0
    assert res["mcse_bias"] == pytest.approx(np.sqrt(2) / np.sqrt(2))


def test_relative_efficiency_of_identical_errors_is_one():
    err = np.array([0.1, -0.2, 0.3, 0.05])
    ratio, mcse = relative_efficiency(err, err)
    assert ratio == pytest.approx(1)
    assert mcse == pytest.approx(0)
    assert relative_efficiency(2 * err, err)[0] == pytest.approx(2)


def test_preparation_uses_pseudonyms_and_consent():
    data = prepare(simulate_replication("MAR", 0, SMALL.fixed))
    for frame in (data.m1, data.m2):
        assert "customer_id" not in frame.columns
        assert frame["pseudonym"].str.fullmatch(r"[0-9a-f]{64}").all()
        assert not (frame.is_speeder | frame.is_straightliner).any()
    assert data.m2.linkage_consent.all()
    assert {"age", "tenure_months"} <= set(data.m2.columns)
    assert "tenure_months" not in data.m1.columns  # CRM attributes only in M2
    assert len(data.truth.theta3) == 20
    assert pseudonym(pd.Series(["K1"])).iloc[0] != pseudonym(pd.Series(["K2"])).iloc[0]


@pytest.fixture(scope="module")
def results(tmp_path_factory):
    out = tmp_path_factory.mktemp("results")
    raw = {b: run_block(b, out / b, SMALL, workers=2, log=lambda _: None) for b in BLOCKS}
    checks = write_report(out)
    return out, raw, checks


BLOCKS = ("block-a", "block-b")


def test_run_writes_outputs(results):
    out, raw, checks = results
    for block in BLOCKS:
        for name in ("raw.parquet", "metrics.csv", "meta.json"):
            assert (out / block / name).exists()
        assert not (out / block / "parts").exists()
        meta = json.loads((out / block / "meta.json").read_text())
        assert meta["seeds"] == {"base": 20260, "first": 20260, "last": 20261}
        assert "methods-core" in meta["packages"] and "commit" in meta["git"]
    assert (out / "block-a" / "figures" / "nested_loop.png").exists()
    assert (out / "block-b" / "figures" / "suppression_vs_disclosure.png").exists()
    # 3 mechanisms x 2 reps x 4 methods x 2 weightings x (2 + 20 cells)
    assert len(raw["block-a"]) == 3 * 2 * 8 * 22
    assert len(raw["block-b"]) == 2 * 12
    assert set(checks) == {f"H{i}" for i in range(1, 7)}


def test_same_seed_gives_identical_results(results, tmp_path):
    _, raw, _ = results
    again = run_block("block-b", tmp_path / "b", SMALL, workers=1, log=lambda _: None)
    pd.testing.assert_frame_equal(again, raw["block-b"])


def test_resume_skips_finished_units(tmp_path):
    out = tmp_path / "block-b"
    parts = out / "parts"
    parts.mkdir(parents=True)
    marker = pd.DataFrame({"rep": [0], "marker": ["kept"]})
    marker.to_parquet(_part_path(parts, "MAR", 0), index=False)
    raw = run_block("block-b", out, SMALL, workers=1, log=lambda _: None)
    assert (raw["marker"] == "kept").sum() == 1
    assert (raw["rep"] == 1).sum() == 12


def test_gate_prevents_disclosure_for_k_at_least_5(results):
    _, raw, _ = results
    b = raw["block-b"]
    assert (b[b.k >= 5].disclosed_with_gate == 0).all()


def test_web_export_follows_contract(results):
    out, _, _ = results
    export = json.loads((out / WEB_EXPORT).read_text())
    schema = json.loads(SCHEMA.read_text())
    sub = {"$defs": schema["$defs"], "$ref": "#/$defs/evaluation"}
    jsonschema.validate(export, sub)
    assert len(export["blockA"]) == 24 * 3
    assert len(export["blockB"]) == 12
    assert [h["id"] for h in export["hypotheses"]] == [f"H{i}" for i in range(1, 7)]
