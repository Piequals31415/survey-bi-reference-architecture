"""Privacy gate (stage 7) and the simulated linkage attack."""

import numpy as np
import pandas as pd
import pytest
from methods_core import (
    DisclosureError,
    apply_gate,
    check_output,
    disclose,
    disclosure_rate,
    mice,
    tabulate,
)
from simulator import SimulationConfig, simulate

QI = ["region", "tariff", "age_group", "tenure_group"]
VALUE = "satisfaction_overall"


def toy():
    """Two regions; cell (a, y) has a single participant, cell (b, y) is homogeneous."""
    rows = [("a", "x", v) for v in [1, 2, 3, 4, 5, 3, 2]]
    rows += [("a", "y", 5)]
    rows += [("a", "z", v) for v in [2, 3, 4, 4, 1, 2]]
    rows += [("b", "x", v) for v in [1, 3, 5, 2, 4, 3]]
    rows += [("b", "y", 4)] * 6
    rows += [("b", "z", v) for v in [5, 4, 3, 2, 1]]
    df = pd.DataFrame(rows, columns=["region", "tariff", VALUE])
    df.index = [f"p{i}" for i in range(len(df))]
    return df


def published_cells(result):
    return result.table[~result.table.suppressed]


def assert_safe(working, result, k):
    shown = result.table.index[~result.table.suppressed]
    assert (working.loc[shown, "n"].between(1, k - 1)).sum() == 0
    if "min" in working:
        occupied = working.loc[shown].query("n > 0")
        assert (occupied["min"] < occupied["max"]).all()


def test_tabulate_full_grid_and_stats():
    t = tabulate(toy(), ["region", "tariff"], VALUE)
    assert len(t) == 6
    assert t.loc[("a", "y"), "n"] == 1
    assert t.loc[("b", "y"), "min"] == t.loc[("b", "y"), "max"] == 4
    assert t.loc[("a", "x"), "mean"] == pytest.approx(20 / 7)


def test_gate_min_n_homogeneity_and_log():
    working = tabulate(toy(), ["region", "tariff"], VALUE)
    result = apply_gate(working, k=5)
    assert_safe(working, result, 5)
    log = result.log.set_index(["region", "tariff"]).rule
    assert log[("a", "y")] == "min_n"
    assert log[("b", "y")] == "homogeneity"
    assert set(result.table.columns) == {"n", "mean", "suppressed"}
    assert result.table.loc[result.table.suppressed, ["n", "mean"]].isna().all().all()


def test_secondary_suppression_leaves_no_single_hidden_cell():
    working = tabulate(toy(), ["region", "tariff"], VALUE)
    hidden = apply_gate(working, k=5).table.suppressed.unstack()
    occupied = working.n.unstack() > 0
    for axis in (0, 1):
        counts = (hidden & occupied).sum(axis=axis)
        assert not (counts == 1).any()


def test_difference_attack_fails_only_with_secondary_suppression():
    df = toy()
    total = tabulate(df, ["region"], VALUE)
    detail = tabulate(df, ["region", "tariff"], VALUE)
    k = 2  # (a, y) has one person; the region total is publishable
    margin = apply_gate(total, k).table
    without = apply_gate(detail, k, secondary=False).table
    with_sec = apply_gate(detail, k).table
    assert margin.suppressed.sum() == 0
    assert not disclose([without], df, VALUE).index.isin(["p7"]).any()  # cell itself hidden
    leaked = disclose([margin, without], df, VALUE)
    assert leaked["p7"] == 5  # region total minus published cells
    assert "p7" not in disclose([margin, with_sec], df, VALUE).index


def test_attack_single_and_homogeneous_cell_without_gate():
    df = toy()
    detail = tabulate(df, ["region", "tariff"], VALUE)[["n", "mean"]]
    found = disclose([detail], df, VALUE)
    assert found["p7"] == 5  # single cell
    freq = tabulate(df, ["region", "tariff", VALUE])
    found = disclose([freq], df, VALUE)
    homogeneous = df.index[(df.region == "b") & (df.tariff == "y")]
    assert (found[homogeneous] == 4).all()


def test_frequency_table_homogeneity_rule():
    df = toy()
    working = tabulate(df, ["region", "tariff", VALUE])
    result = apply_gate(working, k=1, sensitive=VALUE)
    by_group = result.table.suppressed.groupby(level=["region", "tariff"]).all()
    assert by_group[("b", "y")]
    assert by_group[("a", "y")]
    assert disclosure_rate([result.table], df, VALUE) == 0


def test_generalization_reduces_suppression_and_is_logged():
    working = tabulate(toy(), ["region", "tariff"], VALUE)
    plain = apply_gate(working, k=5)
    coarse = apply_gate(working, k=5, generalize={"tariff": {"y": "x+y", "x": "x+y"}})
    assert coarse.table.suppressed.sum() < plain.table.suppressed.sum()
    assert (coarse.log.rule == "generalization").sum() == 2
    assert_safe(
        tabulate(toy().replace({"tariff": {"x": "x+y", "y": "x+y"}}), ["region", "tariff"], VALUE),
        coarse,
        5,
    )


def test_check_output_rejects_identifiers_and_free_text():
    check_output(apply_gate(tabulate(toy(), ["region"], VALUE), 5).table.reset_index())
    for bad in [
        pd.DataFrame({"customer_id": ["K1"]}),
        pd.DataFrame({"response_id": ["R1"]}),
        pd.DataFrame({"email": ["a@b.de"]}),
        pd.DataFrame({"comment_text": ["ok"]}),
        pd.DataFrame({"note": ["Der Service war leider sehr langsam heute"]}),
    ]:
        with pytest.raises(DisclosureError):
            check_output(bad)


def test_gate_rejects_bad_arguments():
    working = tabulate(toy(), ["region"], VALUE)
    with pytest.raises(ValueError):
        apply_gate(working, 0)
    with pytest.raises(ValueError):
        apply_gate(working, 5, sensitive="tariff")


# --- simulator data -----------------------------------------------------------------


@pytest.fixture(scope="module")
def linked():
    tenant = simulate(SimulationConfig(n_customers=4000, missing_mechanism="MAR", seed=7))
    customers = tenant.zone_a["customers"].assign(
        age_group=lambda d: pd.cut(d.age, [0, 35, 50, 65, 200]).astype(str),
        tenure_group=lambda d: pd.cut(d.tenure_months, [-1, 24, 120, 1000]).astype(str),
    )
    b = tenant.zone_b
    df = (
        b["responses"]
        .merge(b["invitations"][["invitation_id", "customer_id"]], on="invitation_id")
        .merge(customers, on="customer_id")
    )
    answers = ["satisfaction_overall", "nps", *[f"item_{i}" for i in range(1, 6)]]
    df[answers] = df[answers].astype(float)
    # Gate after imputation (P4): the attacker targets every participant.
    completed = mice(df, answers, ["duration_seconds"], np.random.default_rng(3), m=1, n_iter=5)
    out = completed.datasets[0].set_index("customer_id")
    out[VALUE] = out[VALUE].round().astype(int)
    return out


TABLES = [["region"], ["region", "tariff"], ["region", "tariff", "age_group"], QI]


def test_simulator_disclosure_rate_without_gate_is_positive(linked):
    published = [tabulate(linked, by, VALUE)[["n", "mean"]] for by in TABLES]
    published.append(tabulate(linked, ["region", "age_group", VALUE]))
    found = disclose(published, linked, VALUE)
    assert disclosure_rate(published, linked, VALUE) > 0
    assert (found == linked.loc[found.index, VALUE]).all()  # derivations are exact


@pytest.mark.parametrize("k", [5, 10])
def test_simulator_disclosure_rate_with_gate_is_zero(linked, k):
    published = []
    for by in TABLES:
        working = tabulate(linked, by, VALUE)
        result = apply_gate(working, k)
        assert_safe(working, result, k)
        published.append(result.table)
    published.append(
        apply_gate(tabulate(linked, ["region", "age_group", VALUE]), k, sensitive=VALUE).table
    )
    assert disclosure_rate(published, linked, VALUE) == 0
