from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from simulator import MissingMechanism, SimulationConfig, simulate
from simulator.__main__ import main

CONFIG = Path(__file__).parents[1] / "configs" / "stadtwerke_musterstadt.yaml"


def small(**overrides) -> SimulationConfig:
    return SimulationConfig.from_dict({"n_customers": 20_000, **overrides})


def test_example_config_loads():
    cfg = SimulationConfig.from_yaml(CONFIG)
    assert cfg.tenant == "stadtwerke_musterstadt"
    assert cfg.missing_mechanism is MissingMechanism.MAR


def test_invalid_config_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig.from_dict({"response_rate": 1.5})
    with pytest.raises(ValueError):
        SimulationConfig.from_dict({"unknown": 1})
    with pytest.raises(ValueError):
        SimulationConfig.from_dict({"missing_mechanism": "XYZ"})


def test_same_seed_gives_identical_data():
    a, b = simulate(small(seed=7)), simulate(small(seed=7))
    for zone in ("zone_a", "zone_b", "ground_truth"):
        for name, frame in getattr(a, zone).items():
            pd.testing.assert_frame_equal(frame, getattr(b, zone)[name])


def test_different_seed_gives_different_data():
    a, b = simulate(small(seed=1)), simulate(small(seed=2))
    assert not a.ground_truth["satisfaction"].equals(b.ground_truth["satisfaction"])


def test_zones_are_separated():
    t = simulate(small())
    assert set(t.zone_a) == {"customers"}
    assert set(t.zone_b) == {"invitations", "responses", "consents"}
    # Survey answers never appear in Zone A, ground truth never in A or B.
    zone_a_cols = set(t.zone_a["customers"].columns)
    assert not zone_a_cols & {"satisfaction_overall", "nps", "true_satisfaction"}
    for frame in t.zone_b.values():
        assert "true_satisfaction" not in frame.columns
    # Answers carry no customer attributes; the customer number is only in invitations.
    assert "customer_id" not in t.zone_b["responses"].columns


@pytest.mark.parametrize("mechanism", list(MissingMechanism))
def test_response_rate_is_in_expected_range(mechanism):
    t = simulate(small(missing_mechanism=mechanism, response_rate=0.25))
    rate = len(t.zone_b["responses"]) / len(t.zone_b["invitations"])
    assert 0.23 < rate < 0.27
    assert len(t.zone_b["invitations"]) / 20_000 == pytest.approx(0.5, abs=0.02)


def test_item_nonresponse_rate_is_in_expected_range():
    t = simulate(small(item_nonresponse_rate=0.05))
    rate = t.zone_b["responses"]["satisfaction_overall"].isna().mean()
    assert 0.035 < rate < 0.065


def test_answers_are_on_valid_scales():
    r = simulate(small()).zone_b["responses"]
    assert r["satisfaction_overall"].dropna().between(1, 5).all()
    assert r["nps"].dropna().between(0, 10).all()
    assert r["item_1"].dropna().between(1, 5).all()


def test_answers_reflect_true_satisfaction():
    t = simulate(small())
    gt = t.ground_truth["satisfaction"]
    linked = (
        t.zone_b["responses"]
        .merge(t.zone_b["invitations"], on="invitation_id")
        .merge(gt, on="customer_id")
    )
    regular = linked[linked["respondent_type"] == "regular"].dropna(subset=["satisfaction_overall"])
    corr = np.corrcoef(regular["satisfaction_overall"].astype(float), regular["true_satisfaction"])
    assert corr[0, 1] > 0.6


def test_churn_is_higher_for_dissatisfied_customers():
    t = simulate(small())
    df = t.zone_a["customers"].merge(t.ground_truth["satisfaction"], on="customer_id")
    low = df["true_satisfaction"] < 0
    assert df.loc[low, "churned"].mean() > df.loc[~low, "churned"].mean()


def test_mnar_biases_respondent_satisfaction_upwards():
    def respondent_mean(mechanism):
        gt = simulate(small(missing_mechanism=mechanism)).ground_truth["satisfaction"]
        return gt.loc[gt["responded"], "true_satisfaction"].mean()

    assert abs(respondent_mean("MCAR")) < 0.05
    assert respondent_mean("MNAR") > 0.2


def test_speeders_and_straightliners():
    t = simulate(small(speeder_share=0.1, straightliner_share=0.1))
    gt = t.ground_truth["satisfaction"]
    types = gt.loc[gt["responded"], "respondent_type"].value_counts(normalize=True)
    assert types["speeder"] == pytest.approx(0.1, abs=0.02)
    assert types["straightliner"] == pytest.approx(0.1, abs=0.02)
    r = t.zone_b["responses"].merge(t.zone_b["invitations"], on="invitation_id")
    r = r.merge(gt, on="customer_id")
    speeders = r["respondent_type"] == "speeder"
    assert (
        r.loc[speeders, "duration_seconds"].median()
        < r.loc[~speeders, "duration_seconds"].median() / 3
    )
    items = r.loc[r["respondent_type"] == "straightliner", [f"item_{i}" for i in range(1, 6)]]
    assert (items.nunique(axis=1) <= 1).all()


def test_linkage_consent_share():
    consents = simulate(small(linkage_consent_share=0.6)).zone_b["consents"]
    assert consents["linkage_consent"].mean() == pytest.approx(0.6, abs=0.03)


def test_cli_writes_zones(tmp_path):
    main([str(CONFIG), "--out", str(tmp_path), "--seed", "3"])
    for path in (
        "zone_a/customers.csv",
        "zone_b/invitations.csv",
        "zone_b/responses.csv",
        "zone_b/consents.csv",
        "ground_truth/satisfaction.csv",
        "config.yaml",
    ):
        assert (tmp_path / path).is_file()
    assert SimulationConfig.from_yaml(tmp_path / "config.yaml").seed == 3


def test_regular_respondents_report_their_true_overall_rating():
    t = simulate(small(item_nonresponse_rate=0.0))
    r = t.zone_b["responses"].merge(t.zone_b["invitations"], on="invitation_id")
    r = r.merge(t.ground_truth["satisfaction"], on="customer_id")
    regular = r[r["respondent_type"] == "regular"]
    assert (regular["satisfaction_overall"] == regular["true_satisfaction_overall"]).all()
