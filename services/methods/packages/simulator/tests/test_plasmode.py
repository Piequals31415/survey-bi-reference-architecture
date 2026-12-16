import numpy as np
import pandas as pd
import pytest
from simulator import PlasmodePopulation, SimulationConfig, simulate_survey


def population(n: int = 8_000, seed: int = 3) -> PlasmodePopulation:
    rng = np.random.default_rng(seed)
    x = rng.normal(size=n)
    target = np.clip(np.rint(2 + 0.8 * x + rng.normal(0, 0.5, n)), 1, 3).astype(int)
    answers = pd.DataFrame(
        {
            "target": target,
            "a": rng.integers(1, 4, n),
            "b": rng.integers(1, 6, n),
            "c": rng.integers(1, 4, n),
            "d": rng.integers(1, 5, n),
        }
    )
    customers = pd.DataFrame({"customer_id": [f"P{i}" for i in range(n)], "x": x})
    return PlasmodePopulation(
        customers=customers,
        answers=answers,
        target="target",
        scales={"target": (1, 3), "a": (1, 3), "b": (1, 5), "c": (1, 3), "d": (1, 4)},
        items=("a", "b", "c", "d"),
        mar_part=x,
        item_covariate=x,
    )


def cfg(**overrides) -> SimulationConfig:
    return SimulationConfig.from_dict({"invitation_share": 0.5, "seed": 5, **overrides})


def test_truth_is_the_real_answer_of_everybody():
    pop = population()
    tenant = simulate_survey(pop, cfg())
    gt = tenant.ground_truth["satisfaction"]
    assert len(gt) == len(pop.customers)
    assert (gt["true_satisfaction_overall"] == pop.answers["target"]).all()
    assert tenant.zone_a["customers"].equals(pop.customers)


def test_regular_respondents_answer_with_their_real_values():
    pop = population()
    tenant = simulate_survey(pop, cfg(item_nonresponse_rate=0.0))
    b = tenant.zone_b
    resp = b["responses"].merge(b["invitations"], on="invitation_id")
    gt = tenant.ground_truth["satisfaction"].set_index("customer_id")
    regular = gt.loc[resp["customer_id"], "respondent_type"].to_numpy() == "regular"
    real = pop.answers.set_index(pop.customers["customer_id"]).loc[resp["customer_id"]]
    assert (resp.loc[regular, "target"].to_numpy() == real.loc[regular, "target"]).all()


def test_mechanisms_shift_participation():
    pop = population()
    means = {}
    for mech in ("MCAR", "MAR", "MNAR"):
        t = simulate_survey(pop, cfg(missing_mechanism=mech))
        gt = t.ground_truth["satisfaction"]
        means[mech] = gt.loc[gt.responded, "true_satisfaction_overall"].mean()
        assert gt.responded.sum() / gt.invited.sum() == pytest.approx(0.25, abs=0.02)
    truth = pop.answers["target"].mean()
    assert abs(means["MCAR"] - truth) < 0.05
    assert means["MAR"] > truth + 0.1  # x drives both participation and the answer
    assert means["MNAR"] > means["MAR"]


def test_same_seed_same_survey():
    pop = population()
    a, b = simulate_survey(pop, cfg()), simulate_survey(pop, cfg())
    pd.testing.assert_frame_equal(a.zone_b["responses"], b.zone_b["responses"])
    c = simulate_survey(pop, cfg(seed=6))
    assert not a.zone_b["responses"].equals(c.zone_b["responses"])


def test_incomplete_population_is_rejected():
    pop = population(200)
    answers = pop.answers.astype(float)
    answers.iloc[0, 1] = np.nan
    with pytest.raises(ValueError):
        PlasmodePopulation(
            pop.customers, answers, "target", pop.scales, pop.items, pop.mar_part, pop.mar_part
        )
