"""Plasmode simulation: a real dataset is the population, the survey process is simulated.

No real dataset contains the answers of people who did not take part. A plasmode design
therefore takes the respondents of a real survey as a *known population*: their real
answers are the ground truth. Invitation, participation (MCAR/MAR/MNAR), respondent types,
item nonresponse, paradata and linkage consent are drawn on top, with the same rules as the
synthetic tenants (`simulator.generate._survey`). Distributions and correlations stay real.

The output has the canonical structure of `SimulatedTenant`, so the evaluation prepares it
exactly like simulator data.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from simulator.config import MissingMechanism, SimulationConfig
from simulator.generate import (
    LINKAGE_CONSENT_SATISFACTION_EFFECT,
    RESPONDENT_TYPES,
    SimulatedTenant,
    _calibrate_intercept,
    _expit,
    _zscore,
)


@dataclass(frozen=True)
class PlasmodePopulation:
    """A real dataset prepared as population.

    `customers` holds the zone-A attributes (one row per person, column `customer_id`).
    `answers` holds the real questionnaire answers in the same row order; `target` is the
    answer whose population values are the estimands. All answers are complete.
    `scales` gives (min, max) per answer for the random answers of speeders.
    `mar_part` drives participation under MAR/MNAR, `item_covariate` item nonresponse.
    """

    customers: pd.DataFrame
    answers: pd.DataFrame
    target: str
    scales: dict[str, tuple[int, int]]
    items: tuple[str, ...]
    mar_part: np.ndarray
    item_covariate: np.ndarray

    def __post_init__(self) -> None:
        if len(self.customers) != len(self.answers):
            raise ValueError("customers and answers must have the same length")
        if self.answers.isna().any().any():
            raise ValueError("population answers must be complete")
        if self.target not in self.answers.columns:
            raise ValueError(f"target '{self.target}' is not an answer")


def simulate_survey(population: PlasmodePopulation, cfg: SimulationConfig) -> SimulatedTenant:
    """Draw one survey on a real population; the same configuration yields identical data.

    Used from `cfg`: seed, invitation_share, response_rate, missing_mechanism, mnar_strength,
    item_nonresponse_rate, speeder_share, straightliner_share, linkage_consent_share and
    reference_date. `n_customers` is ignored: the population size is fixed by the data.
    """
    rng = np.random.default_rng(cfg.seed)
    customers = population.customers.reset_index(drop=True)
    real = population.answers.reset_index(drop=True)
    n = len(customers)
    target = real[population.target].to_numpy(float)
    # "Latent satisfaction" for MNAR and consent: the standardised real answer itself.
    eta = _zscore(target)

    invited = rng.random(n) < cfg.invitation_share
    if cfg.missing_mechanism is MissingMechanism.MCAR:
        linear = np.zeros(n)
    elif cfg.missing_mechanism is MissingMechanism.MAR:
        linear = population.mar_part
    else:
        linear = population.mar_part + cfg.mnar_strength * eta
    alpha = _calibrate_intercept(linear[invited], cfg.response_rate)
    propensity = np.where(invited, _expit(alpha + linear), 0.0)
    responded = rng.random(n) < propensity

    resp_idx = np.flatnonzero(responded)
    m = len(resp_idx)
    regular_share = 1.0 - cfg.speeder_share - cfg.straightliner_share
    rtype = rng.choice(
        RESPONDENT_TYPES, size=m, p=[regular_share, cfg.speeder_share, cfg.straightliner_share]
    )
    eta_r = eta[resp_idx]

    # Real answers; speeders answer at random, straightliners give one value to all items.
    answer_frame = real.iloc[resp_idx].reset_index(drop=True).astype(float)
    speeder = rtype == "speeder"
    for col in answer_frame.columns:
        low, high = population.scales[col]
        answer_frame.loc[speeder, col] = rng.integers(low, high + 1, speeder.sum())
    straight = rtype == "straightliner"
    common = min(population.scales[c][1] for c in population.items)
    straight_value = rng.integers(1, common + 1, straight.sum())
    for item in population.items:
        answer_frame.loc[straight, item] = straight_value

    if cfg.item_nonresponse_rate > 0:
        covariate = population.item_covariate[resp_idx]
        if cfg.missing_mechanism is MissingMechanism.MCAR:
            item_linear = np.zeros(m)
        elif cfg.missing_mechanism is MissingMechanism.MAR:
            item_linear = 0.4 * covariate
        else:
            item_linear = 0.4 * covariate - 0.5 * eta_r
        beta = _calibrate_intercept(item_linear, cfg.item_nonresponse_rate)
        p_missing = _expit(beta + item_linear)
        for col in answer_frame.columns:
            answer_frame.loc[rng.random(m) < p_missing, col] = np.nan
    answer_frame = answer_frame.astype("Int64")

    duration = np.where(
        speeder, rng.lognormal(np.log(60), 0.3, m), rng.lognormal(np.log(330), 0.35, m)
    )
    consent_linear = LINKAGE_CONSENT_SATISFACTION_EFFECT * eta_r
    gamma = _calibrate_intercept(consent_linear, cfg.linkage_consent_share)
    linkage_consent = rng.random(m) < _expit(gamma + consent_linear)

    customer_ids = customers["customer_id"].to_numpy()
    reference = pd.Timestamp(cfg.reference_date)
    inv_idx = np.flatnonzero(invited)
    invitation_id = np.full(n, "", dtype=object)
    invitation_id[inv_idx] = [f"E{i:07d}" for i in range(1, len(inv_idx) + 1)]
    invitations = pd.DataFrame(
        {
            "invitation_id": invitation_id[inv_idx],
            "customer_id": customer_ids[inv_idx],
            "invited_at": reference,
        }
    )
    response_ids = [f"R{i:07d}" for i in range(1, m + 1)]
    submitted_at = reference + pd.to_timedelta(rng.integers(0, 21 * 24 * 3600, m), unit="s")
    responses = pd.concat(
        [
            pd.DataFrame(
                {
                    "response_id": response_ids,
                    "invitation_id": invitation_id[resp_idx],
                    "submitted_at": submitted_at,
                    "duration_seconds": duration.round().astype(int),
                }
            ),
            answer_frame,
        ],
        axis=1,
    )
    consents = pd.DataFrame(
        {"response_id": response_ids, "survey_consent": True, "linkage_consent": linkage_consent}
    )
    respondent_type = np.full(n, None, dtype=object)
    respondent_type[resp_idx] = rtype
    ground_truth = pd.DataFrame(
        {
            "customer_id": customer_ids,
            "true_satisfaction": eta.round(6),
            "true_satisfaction_overall": target.astype(int),
            "invited": invited,
            "response_propensity": propensity.round(6),
            "responded": responded,
            "respondent_type": respondent_type,
        }
    )
    return SimulatedTenant(
        config=cfg,
        zone_a={"customers": customers},
        zone_b={"invitations": invitations, "responses": responses, "consents": consents},
        ground_truth={"satisfaction": ground_truth},
    )
