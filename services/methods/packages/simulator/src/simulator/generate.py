"""Structural model of the synthetic tenant "Stadtwerke Musterstadt".

The survey part (invitation, participation, answers, paradata, consent) is shared
with the other tenant models, see `_survey`.

Customer attributes drive a latent satisfaction. Satisfaction drives survey
answers (with measurement error) and churn. Participation depends on customer
attributes (MAR) and optionally on satisfaction itself (MNAR).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
import yaml

from simulator.config import MissingMechanism, SimulationConfig, TenantModel

REGIONS = {
    "Altstadt": (0.25, 0.10),
    "Nordviertel": (0.25, 0.00),
    "Suedstadt": (0.20, -0.10),
    "Westend": (0.20, 0.15),
    "Gewerbepark": (0.10, -0.25),
}
"""Region -> (population share, effect on latent satisfaction)."""

TARIFFS = {
    "Grundversorgung": (0.35, -0.40, 0.42),
    "Fix12": (0.25, 0.00, 0.36),
    "Fix24": (0.20, 0.20, 0.34),
    "Oeko": (0.20, 0.30, 0.38),
}
"""Tariff -> (population share, effect on latent satisfaction, price in EUR/kWh)."""

BASE_FEE_EUR = 120.0
LIKERT_LOADINGS = (0.80, 0.70, 0.75, 0.60, 0.65)
LIKERT_ITEMS = tuple(f"item_{i}" for i in range(1, len(LIKERT_LOADINGS) + 1))
ANSWER_COLUMNS = ("satisfaction_overall", "nps", *LIKERT_ITEMS)
ORDINAL_CUTS = np.array([-1.5, -0.5, 0.5, 1.5])
LINKAGE_CONSENT_SATISFACTION_EFFECT = 0.4

RESPONDENT_TYPES = ("regular", "speeder", "straightliner")


@dataclass(frozen=True)
class SimulatedTenant:
    """Simulated data split by trust zone.

    `ground_truth` is only for evaluation and must never enter the platform.
    """

    config: SimulationConfig
    zone_a: dict[str, pd.DataFrame]
    zone_b: dict[str, pd.DataFrame]
    ground_truth: dict[str, pd.DataFrame]

    def write(self, out_dir: str | Path) -> Path:
        """Write one CSV per table to `<out_dir>/<zone>/<table>.csv`."""
        root = Path(out_dir)
        for zone, tables in (
            ("zone_a", self.zone_a),
            ("zone_b", self.zone_b),
            ("ground_truth", self.ground_truth),
        ):
            (root / zone).mkdir(parents=True, exist_ok=True)
            for name, frame in tables.items():
                frame.to_csv(root / zone / f"{name}.csv", index=False)
        with (root / "config.yaml").open("w", encoding="utf-8") as fh:
            yaml.safe_dump(self.config.to_dict(), fh, sort_keys=False, allow_unicode=True)
        return root


def _expit(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


def _zscore(x: np.ndarray) -> np.ndarray:
    sd = x.std()
    return (x - x.mean()) / sd if sd > 0 else x - x.mean()


def _calibrate_intercept(linear: np.ndarray, target: float) -> float:
    """Find the intercept so that mean(expit(intercept + linear)) equals `target`."""
    if target <= 0.0:
        return -np.inf
    if target >= 1.0:
        return np.inf
    lo, hi = -30.0, 30.0
    for _ in range(100):
        mid = (lo + hi) / 2
        if _expit(mid + linear).mean() < target:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _ordinal(latent: np.ndarray) -> np.ndarray:
    """Map a latent value to a 1-5 scale."""
    return np.searchsorted(ORDINAL_CUTS, latent) + 1


def _customers(cfg: SimulationConfig, rng: np.random.Generator) -> pd.DataFrame:
    n = cfg.n_customers
    region_names = list(REGIONS)
    tariff_names = list(TARIFFS)
    region = rng.choice(region_names, size=n, p=[v[0] for v in REGIONS.values()])
    tariff = rng.choice(tariff_names, size=n, p=[v[0] for v in TARIFFS.values()])
    age = np.clip(rng.normal(52, 16, n), 18, 95).round().astype(int)
    household_size = np.clip(rng.poisson(1.2, n) + 1, 1, 6)
    tenure_months = np.clip(rng.gamma(2.0, 40.0, n), 1, 480).round().astype(int)
    consumption = rng.lognormal(np.log(1000 + 800 * household_size), 0.3)
    price = np.array([TARIFFS[t][2] for t in tariff])
    revenue = BASE_FEE_EUR + consumption * price
    return pd.DataFrame(
        {
            "customer_id": [f"K{i:07d}" for i in range(1, n + 1)],
            "region": region,
            "tariff": tariff,
            "age": age,
            "household_size": household_size,
            "tenure_months": tenure_months,
            "consumption_kwh": consumption.round(0),
            "revenue_eur": revenue.round(2),
        }
    )


def simulate(cfg: SimulationConfig) -> SimulatedTenant:
    """Generate one tenant. The same configuration always yields identical data."""
    if cfg.model is TenantModel.ONLINE_SHOP:
        from simulator.online_shop import simulate_online_shop

        return simulate_online_shop(cfg)
    return _simulate_stadtwerk(cfg)


def _simulate_stadtwerk(cfg: SimulationConfig) -> SimulatedTenant:
    rng = np.random.default_rng(cfg.seed)
    customers = _customers(cfg, rng)
    n = len(customers)

    age_z = _zscore(customers["age"].to_numpy(float))
    tenure_z = _zscore(np.log(customers["tenure_months"].to_numpy(float)))
    consumption_z = _zscore(np.log(customers["consumption_kwh"].to_numpy(float)))
    region_eff = customers["region"].map({k: v[1] for k, v in REGIONS.items()}).to_numpy()
    tariff_eff = customers["tariff"].map({k: v[1] for k, v in TARIFFS.items()}).to_numpy()

    # Latent satisfaction, standardised to mean 0 and variance 1.
    eta = _zscore(
        tariff_eff
        + region_eff
        + 0.20 * tenure_z
        + 0.15 * age_z
        - 0.10 * consumption_z
        + rng.normal(0, 0.8, n)
    )

    # Churn depends on satisfaction and the default tariff.
    is_default_tariff = (customers["tariff"] == "Grundversorgung").to_numpy()
    churn_p = _expit(-2.0 - 0.9 * eta + 0.3 * is_default_tariff)
    customers["churned"] = rng.random(n) < churn_p

    mar_part = 0.5 * age_z + 0.3 * tenure_z + 0.3 * (customers["tariff"] == "Oeko").to_numpy()
    survey = _survey(
        cfg, rng, customers["customer_id"].to_numpy(), eta, mar_part, item_covariate=age_z
    )
    return SimulatedTenant(
        config=cfg,
        zone_a={"customers": customers},
        zone_b=survey.zone_b,
        ground_truth={"satisfaction": survey.ground_truth},
    )


@dataclass(frozen=True)
class SurveyResult:
    """Canonical survey tables plus the ground truth of all customers."""

    zone_b: dict[str, pd.DataFrame]
    ground_truth: pd.DataFrame


def _survey(
    cfg: SimulationConfig,
    rng: np.random.Generator,
    customer_ids: np.ndarray,
    eta: np.ndarray,
    mar_part: np.ndarray,
    item_covariate: np.ndarray,
    nps_mean: float = 6.5,
) -> SurveyResult:
    """Simulate the survey given latent satisfaction `eta` of every customer.

    `mar_part` drives participation under MAR/MNAR, `item_covariate` drives item
    nonresponse under MAR/MNAR. Tables use the canonical schema.
    """
    n = len(customer_ids)
    # Invitations: simple random sample of customers.
    invited = rng.random(n) < cfg.invitation_share

    # Participation propensity.
    if cfg.missing_mechanism is MissingMechanism.MCAR:
        linear = np.zeros(n)
    elif cfg.missing_mechanism is MissingMechanism.MAR:
        linear = mar_part
    else:
        linear = mar_part + cfg.mnar_strength * eta
    alpha = _calibrate_intercept(linear[invited], cfg.response_rate)
    propensity = np.where(invited, _expit(alpha + linear), 0.0)
    responded = rng.random(n) < propensity

    # Respondent types.
    resp_idx = np.flatnonzero(responded)
    m = len(resp_idx)
    regular_share = 1.0 - cfg.speeder_share - cfg.straightliner_share
    rtype = rng.choice(
        RESPONDENT_TYPES,
        size=m,
        p=[regular_share, cfg.speeder_share, cfg.straightliner_share],
    )
    eta_r = eta[resp_idx]

    # Would-be overall rating of every customer (the estimand of the evaluation).
    potential_overall = _ordinal(eta + rng.normal(0, 0.6, n))

    # Answers with measurement error.
    answers: dict[str, np.ndarray] = {
        "satisfaction_overall": potential_overall[resp_idx].copy(),
        "nps": np.clip(np.rint(nps_mean + 2.2 * (0.8 * eta_r + rng.normal(0, 0.6, m))), 0, 10),
    }
    for item, loading in zip(LIKERT_ITEMS, LIKERT_LOADINGS, strict=True):
        noise = rng.normal(0, np.sqrt(1 - loading**2), m)
        answers[item] = _ordinal(loading * eta_r + noise)

    speeder = rtype == "speeder"
    answers["satisfaction_overall"][speeder] = rng.integers(1, 6, speeder.sum())
    answers["nps"][speeder] = rng.integers(0, 11, speeder.sum())
    for item in LIKERT_ITEMS:
        answers[item][speeder] = rng.integers(1, 6, speeder.sum())
    straight = rtype == "straightliner"
    straight_value = rng.integers(1, 6, straight.sum())
    for item in LIKERT_ITEMS:
        answers[item][straight] = straight_value

    # Item nonresponse follows the configured mechanism.
    answer_frame = pd.DataFrame({k: v.astype(float) for k, v in answers.items()})
    if cfg.item_nonresponse_rate > 0:
        if cfg.missing_mechanism is MissingMechanism.MCAR:
            item_linear = np.zeros(m)
        elif cfg.missing_mechanism is MissingMechanism.MAR:
            item_linear = 0.4 * item_covariate[resp_idx]
        else:
            item_linear = 0.4 * item_covariate[resp_idx] - 0.5 * eta_r
        beta = _calibrate_intercept(item_linear, cfg.item_nonresponse_rate)
        p_missing = _expit(beta + item_linear)
        for col in ANSWER_COLUMNS:
            answer_frame.loc[rng.random(m) < p_missing, col] = np.nan
    answer_frame = answer_frame.astype("Int64")

    # Paradata.
    duration = np.where(
        speeder,
        rng.lognormal(np.log(60), 0.3, m),
        rng.lognormal(np.log(330), 0.35, m),
    )

    # Consent to linkage is slightly more likely among satisfied respondents.
    consent_linear = LINKAGE_CONSENT_SATISFACTION_EFFECT * eta_r
    gamma = _calibrate_intercept(consent_linear, cfg.linkage_consent_share)
    linkage_consent = rng.random(m) < _expit(gamma + consent_linear)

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
        {
            "response_id": response_ids,
            "survey_consent": True,
            "linkage_consent": linkage_consent,
        }
    )

    respondent_type = np.full(n, None, dtype=object)
    respondent_type[resp_idx] = rtype
    ground_truth = pd.DataFrame(
        {
            "customer_id": customer_ids,
            "true_satisfaction": eta.round(6),
            "true_satisfaction_overall": potential_overall,
            "invited": invited,
            "response_propensity": propensity.round(6),
            "responded": responded,
            "respondent_type": respondent_type,
        }
    )

    return SurveyResult(
        zone_b={"invitations": invitations, "responses": responses, "consents": consents},
        ground_truth=ground_truth,
    )
