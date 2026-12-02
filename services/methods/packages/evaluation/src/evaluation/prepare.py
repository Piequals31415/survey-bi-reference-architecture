"""Data preparation as on the platform (stages 2, 4 and 5).

Pseudonyms are formed at the source with HMAC-SHA256 over the customer number; the key
belongs to the trustee (zone C). Clear customer numbers never reach the analysis data.

Assumption for mode M1 (issue #16): region, tariff, age group and tenure class are asked in
the questionnaire as self-report (error-free in the simulation). They are therefore known
for every participant without linkage and serve as hot-deck classes, raking variables and
dimensions of the published tables. Only exact age, tenure in months and consumption are
CRM attributes; they require mode M2 (linkage consent, join on the pseudonym).
"""

from __future__ import annotations

import hashlib
import hmac
from dataclasses import dataclass

import numpy as np
import pandas as pd
from methods_core import flag_quality
from simulator import SimulatedTenant, SimulationConfig, simulate

from evaluation.design import (
    AGE_BINS,
    ANSWERS,
    BASE_SEED,
    CRM_PREDICTORS,
    DOMAIN,
    ITEMS,
    RAKING_MARGINS,
    TARGET,
    TENURE_BINS,
    TOP2_THRESHOLD,
    FixedParameters,
)

TRUSTEE_KEY = b"evaluation-trustee-key"
"""Fixed key of the simulated trustee; real deployments keep it in a key store."""

SELF_REPORTED = ("region", "tariff", "age_group", "tenure_group")


def pseudonym(customer_ids: pd.Series, key: bytes = TRUSTEE_KEY) -> pd.Series:
    """HMAC-SHA256 pseudonyms, formed at the source with the trustee's key."""
    return customer_ids.map(
        lambda cid: hmac.new(key, str(cid).encode(), hashlib.sha256).hexdigest()
    ).rename("pseudonym")


def _groups(frame: pd.DataFrame) -> pd.DataFrame:
    return frame.assign(
        age_group=pd.cut(frame["age"], list(AGE_BINS)).astype(str),
        tenure_group=pd.cut(frame["tenure_months"], list(TENURE_BINS)).astype(str),
    )


@dataclass(frozen=True)
class Truth:
    """Population values of the estimands (from the ground truth, never on the platform)."""

    theta1: float
    theta2: float
    theta3: pd.Series  # indexed by "region|tariff"
    domain_size: pd.Series  # customers per domain cell, same index


@dataclass(frozen=True)
class Prepared:
    """Analysis data of one replication.

    `m1`: all participants after quality and consent filters with self-reported groups.
    `m2`: participants with linkage consent, joined to zone A on the pseudonym.
    `truth_by_pseudonym`: true overall rating, used only to score the attacker.
    """

    m1: pd.DataFrame
    m2: pd.DataFrame
    margins: dict[str, dict[str, int]]
    truth: Truth
    truth_by_pseudonym: pd.Series


def cell_key(frame: pd.DataFrame) -> pd.Series:
    return frame["region"].astype(str) + "|" + frame["tariff"].astype(str)


def simulate_replication(mechanism: str, rep: int, fixed: FixedParameters) -> SimulatedTenant:
    """One dataset per mechanism and replication (common random numbers)."""
    cfg = SimulationConfig(seed=BASE_SEED + rep, missing_mechanism=mechanism, **fixed.to_dict())
    return simulate(cfg)


def prepare(tenant: SimulatedTenant) -> Prepared:
    customers = _groups(tenant.zone_a["customers"])
    b = tenant.zone_b

    # Zone A export: pseudonym + minimal CRM attributes.
    zone_a = customers.assign(pseudonym=pseudonym(customers["customer_id"]))
    zone_a = zone_a[["pseudonym", *CRM_PREDICTORS]]

    # Zone B export: pseudonym of the invited customer + answers + consents. The
    # self-reported groups come from the questionnaire (see module docstring).
    invited = b["invitations"][["invitation_id", "customer_id"]].merge(
        customers[["customer_id", *SELF_REPORTED]], on="customer_id"
    )
    invited = invited.assign(pseudonym=pseudonym(invited["customer_id"])).drop(
        columns="customer_id"
    )
    responses = (
        b["responses"].merge(invited, on="invitation_id").merge(b["consents"], on="response_id")
    )
    responses[list(ANSWERS)] = responses[list(ANSWERS)].astype(float)

    # Stage 2: quality flags; speeders and straightliners are excluded.
    responses = flag_quality(responses, list(ITEMS))
    responses = responses[~responses.is_speeder & ~responses.is_straightliner]
    # Stage 4: consent gate.
    responses = responses[responses.survey_consent.astype(bool)]

    m1 = responses.drop(columns=["invitation_id", "submitted_at"]).reset_index(drop=True)
    # Stage 5 (M2): individual linkage only with linkage consent, on the pseudonym.
    m2 = m1[m1.linkage_consent.astype(bool)].merge(zone_a, on="pseudonym", how="inner")
    m2 = m2.reset_index(drop=True)

    margins = {c: customers[c].value_counts().to_dict() for c in RAKING_MARGINS}

    gt = tenant.ground_truth["satisfaction"].merge(
        customers[["customer_id", *DOMAIN]], on="customer_id"
    )
    rating = gt["true_satisfaction_overall"].astype(float)
    keys = cell_key(gt)
    truth = Truth(
        theta1=float(rating.mean()),
        theta2=float((rating >= TOP2_THRESHOLD).mean()),
        theta3=rating.groupby(keys).mean(),
        domain_size=keys.value_counts().sort_index(),
    )
    truth_by_pseudonym = pd.Series(
        rating.to_numpy(), index=pseudonym(gt["customer_id"]).to_numpy(), name=TARGET
    )
    return Prepared(m1, m2, margins, truth, truth_by_pseudonym)


def method_rng(rep: int, mechanism: str, method: str, block: str = "A") -> np.random.Generator:
    """Independent stream per replication, mechanism and method (order-independent)."""
    words = [BASE_SEED + rep, ord(block), *map(ord, mechanism), 0, *map(ord, method)]
    return np.random.default_rng(words)
