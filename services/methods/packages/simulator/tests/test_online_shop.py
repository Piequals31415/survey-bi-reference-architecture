from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from simulator import (
    Mapping,
    SimulationConfig,
    TenantModel,
    apply_mapping,
    load_mapping,
    simulate,
)
from simulator.__main__ import main
from simulator.canonical import CANONICAL_TABLES, SCALES

CONFIGS = Path(__file__).parents[1] / "configs"
SHOP_CONFIG = CONFIGS / "online_shop.yaml"
SHOP_MAPPING = CONFIGS / "mappings" / "online_shop.yaml"
STADTWERK_CONFIG = CONFIGS / "stadtwerke_musterstadt.yaml"
STADTWERK_MAPPING = CONFIGS / "mappings" / "stadtwerke_musterstadt.yaml"


def shop(**overrides) -> SimulationConfig:
    return SimulationConfig.from_dict({"model": "online_shop", "n_customers": 20_000, **overrides})


def source_tables(tenant) -> dict[str, pd.DataFrame]:
    return {
        f"{zone}/{name}": frame
        for zone in ("zone_a", "zone_b")
        for name, frame in getattr(tenant, zone).items()
    }


def canonical(tenant, mapping_path=SHOP_MAPPING) -> dict[str, pd.DataFrame]:
    return apply_mapping(load_mapping(mapping_path), source_tables(tenant))


def test_example_config_loads():
    cfg = SimulationConfig.from_yaml(SHOP_CONFIG)
    assert cfg.tenant == "online_shop"
    assert cfg.model is TenantModel.ONLINE_SHOP
    assert SimulationConfig.from_yaml(STADTWERK_CONFIG).model is TenantModel.STADTWERK


def test_unknown_model_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig.from_dict({"model": "bakery"})


def test_same_seed_gives_identical_data():
    a, b = simulate(shop(seed=7)), simulate(shop(seed=7))
    for zone in ("zone_a", "zone_b", "ground_truth"):
        for name, frame in getattr(a, zone).items():
            pd.testing.assert_frame_equal(frame, getattr(b, zone)[name])


def test_different_seed_gives_different_data():
    a, b = simulate(shop(seed=1)), simulate(shop(seed=2))
    assert not a.ground_truth["satisfaction"].equals(b.ground_truth["satisfaction"])


def test_source_schema_differs_from_canonical_model():
    t = simulate(shop())
    assert set(t.zone_a) == {"kunden"}
    assert set(t.zone_b) == {"einladungen", "antworten", "einwilligungen"}
    for table, columns in (
        ("customers", t.zone_a["kunden"].columns),
        ("responses", t.zone_b["antworten"].columns),
    ):
        assert not set(CANONICAL_TABLES[table]) & set(columns)
    assert "kd_nr" not in t.zone_b["antworten"].columns
    assert "true_satisfaction" not in t.zone_a["kunden"].columns


@pytest.mark.parametrize(
    ("config", "mapping"),
    [(SHOP_CONFIG, SHOP_MAPPING), (STADTWERK_CONFIG, STADTWERK_MAPPING)],
)
def test_mapping_yields_valid_canonical_tables(config, mapping, tmp_path):
    cfg = SimulationConfig.from_dict(
        {**SimulationConfig.from_yaml(config).to_dict(), "n_customers": 3000}
    )
    simulate(cfg).write(tmp_path)
    tables = apply_mapping(load_mapping(mapping), tmp_path)
    assert set(tables) == set(CANONICAL_TABLES)
    for name, columns in CANONICAL_TABLES.items():
        assert set(columns) <= set(tables[name].columns)
    r = tables["responses"]
    for column, (lo, hi) in SCALES.items():
        assert r[column].dropna().between(lo, hi).all()
    assert pd.api.types.is_datetime64_any_dtype(r["submitted_at"])
    assert r["duration_seconds"].dropna().gt(0).all()
    assert tables["consents"]["survey_consent"].all()
    # Keys line up across tables.
    assert set(r["invitation_id"]) <= set(tables["invitations"]["invitation_id"])
    assert set(tables["invitations"]["customer_id"]) <= set(tables["customers"]["customer_id"])


def test_regular_respondents_report_their_true_rating_after_mapping():
    t = simulate(shop(item_nonresponse_rate=0.0))
    c = canonical(t)
    r = c["responses"].merge(c["invitations"], on="invitation_id")
    r = r.merge(t.ground_truth["satisfaction"], on="customer_id")
    regular = r[r["respondent_type"] == "regular"]
    assert (regular["satisfaction_overall"] == regular["true_satisfaction_overall"]).all()


def test_mapped_items_point_in_the_canonical_direction():
    t = simulate(shop())
    c = canonical(t)
    r = c["responses"].merge(c["invitations"], on="invitation_id")
    r = r.merge(t.ground_truth["satisfaction"], on="customer_id")
    regular = r[r["respondent_type"] == "regular"].dropna(subset=["item_1", "nps"])
    for column in ("item_1", "nps"):
        corr = np.corrcoef(regular[column].astype(float), regular["true_satisfaction"])[0, 1]
        assert corr > 0.4


def test_response_rate_and_segments():
    t = simulate(shop(response_rate=0.2, invitation_share=0.4))
    rate = len(t.zone_b["antworten"]) / len(t.zone_b["einladungen"])
    assert 0.18 < rate < 0.22
    shares = canonical(t)["customers"]["segment"].value_counts(normalize=True)
    assert shares["regular"] == pytest.approx(0.55, abs=0.02)


def test_churn_is_higher_for_dissatisfied_customers():
    t = simulate(shop())
    df = canonical(t)["customers"].merge(t.ground_truth["satisfaction"], on="customer_id")
    low = df["true_satisfaction"] < 0
    assert df.loc[low, "churned"].mean() > df.loc[~low, "churned"].mean()


def test_mnar_biases_respondent_satisfaction_upwards():
    def respondent_mean(mechanism):
        gt = simulate(shop(missing_mechanism=mechanism)).ground_truth["satisfaction"]
        return gt.loc[gt["responded"], "true_satisfaction"].mean()

    assert abs(respondent_mean("MCAR")) < 0.05
    assert respondent_mean("MNAR") > 0.2


def test_mapping_rejects_unmapped_codes_and_missing_columns():
    m = load_mapping(SHOP_MAPPING)
    t = simulate(shop(n_customers=500))
    tables = source_tables(t)
    tables["zone_a/kunden"] = tables["zone_a/kunden"].assign(kundengruppe=9)
    with pytest.raises(ValueError, match="unmapped"):
        apply_mapping(m, tables)
    incomplete = {
        "tenant": "x",
        "tables": {"consents": {"source": "zone_b/c", "columns": {"response_id": "a"}}},
    }
    with pytest.raises(ValueError, match="misses canonical columns"):
        Mapping.from_dict(incomplete)


def test_cli_writes_source_zones(tmp_path):
    main([str(SHOP_CONFIG), "--out", str(tmp_path), "--seed", "3"])
    for path in (
        "zone_a/kunden.csv",
        "zone_b/einladungen.csv",
        "zone_b/antworten.csv",
        "zone_b/einwilligungen.csv",
        "ground_truth/satisfaction.csv",
        "config.yaml",
    ):
        assert (tmp_path / path).is_file()
    cfg = SimulationConfig.from_yaml(tmp_path / "config.yaml")
    assert cfg.seed == 3
    assert cfg.model is TenantModel.ONLINE_SHOP
