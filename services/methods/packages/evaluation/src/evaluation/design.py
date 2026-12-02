"""Fixed parameters and factors of the experiment (EVALUATIONSDESIGN.md §2, §4, §6)."""

from __future__ import annotations

from dataclasses import asdict, dataclass

BASE_SEED = 20260
"""Replication r uses the seed BASE_SEED + r."""

MECHANISMS = ("MCAR", "MAR", "MNAR")
METHODS = ("cc", "hot_deck", "mice", "mice_crm")
METHOD_LABELS = {
    "cc": "CC",
    "hot_deck": "Hot-Deck",
    "mice": "MICE ohne CRM",
    "mice_crm": "MICE mit CRM",
}
WEIGHTING = (False, True)
ESTIMANDS = ("theta1", "theta2", "theta3")
ESTIMAND_LABELS = {"theta1": "θ1", "theta2": "θ2", "theta3": "θ3"}

MODES = ("M1", "M2")
K_VALUES = (3, 5, 10)
BLOCK_B_METHODS = {"M1": ("cc", "mice"), "M2": ("cc", "mice_crm")}
BLOCK_B_MECHANISM = "MAR"

REPS = {"block-a": 1000, "block-b": 200}
PILOT_REPS = 20

TARGET = "satisfaction_overall"
TOP2_THRESHOLD = 4
ITEMS = tuple(f"item_{i}" for i in range(1, 6))
ANSWERS = (TARGET, "nps", *ITEMS)
DOMAIN = ("region", "tariff")
QUASI_IDENTIFIERS = ("region", "tariff", "age_group", "tenure_group")
RAKING_MARGINS = ("region", "tariff", "age_group")
AGE_BINS = (0, 35, 50, 65, 200)
TENURE_BINS = (-1, 24, 120, 1000)
CRM_PREDICTORS = ("age", "tenure_months", "consumption_kwh")
PUBLISHED_TABLES = (DOMAIN, QUASI_IDENTIFIERS)


@dataclass(frozen=True)
class FixedParameters:
    """Simulator parameters that are equal in all conditions (§2)."""

    n_customers: int = 10_000
    invitation_share: float = 0.5
    response_rate: float = 0.25
    item_nonresponse_rate: float = 0.05
    speeder_share: float = 0.05
    straightliner_share: float = 0.03
    linkage_consent_share: float = 0.6
    mnar_strength: float = 0.8

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class RunSettings:
    """Settings of one run of a block; recorded in meta.json."""

    reps: int
    m: int = 20
    n_iter: int = 10
    fixed: FixedParameters = FixedParameters()

    def to_dict(self) -> dict:
        return {
            "reps": self.reps,
            "m": self.m,
            "n_iter": self.n_iter,
            "fixed": self.fixed.to_dict(),
        }
