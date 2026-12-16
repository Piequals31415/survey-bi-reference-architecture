"""Parameters, factors and data sources of the experiment (EVALUATIONSDESIGN.md §2, §4, §6)."""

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
class Source:
    """Data source of the experiment and the roles of its variables.

    `domain` defines θ3 and the hot-deck classes, `quasi_identifiers` the published cross
    table and the attacker's knowledge, `self_reported` the attributes asked in the
    questionnaire (available in M1), `crm_predictors` the exact attributes from zone A that
    require linkage (M2).
    """

    name: str
    tenant: str
    label: str
    target: str
    scale: tuple[int, int]
    top_threshold: int
    top_label: str
    items: tuple[str, ...]
    answers: tuple[str, ...]
    domain: tuple[str, str]
    quasi_identifiers: tuple[str, ...]
    raking_margins: tuple[str, ...]
    self_reported: tuple[str, ...]
    crm_predictors: tuple[str, ...]

    @property
    def published_tables(self) -> tuple[tuple[str, ...], ...]:
        return (self.domain, self.quasi_identifiers)


SIMULATOR = Source(
    name="simulator",
    tenant="stadtwerke_musterstadt",
    label="Simulator (Stadtwerke Musterstadt)",
    target=TARGET,
    scale=(1, 5),
    top_threshold=TOP2_THRESHOLD,
    top_label="Top-2-Box",
    items=ITEMS,
    answers=ANSWERS,
    domain=DOMAIN,
    quasi_identifiers=QUASI_IDENTIFIERS,
    raking_margins=RAKING_MARGINS,
    self_reported=("region", "tariff", "age_group", "tenure_group"),
    crm_predictors=CRM_PREDICTORS,
)

GSS_ITEMS = ("happy", "finrela", "finalter", "social_class")
GSS = Source(
    name="gss",
    tenant="gss_1972_2024",
    label="General Social Survey 1972–2024 (echte Daten)",
    target="satfin",
    scale=(1, 3),
    top_threshold=3,
    top_label="Top-Box",
    items=GSS_ITEMS,
    answers=("satfin", *GSS_ITEMS),
    domain=("region", "degree"),
    quasi_identifiers=("region", "degree", "age_group", "income_group"),
    raking_margins=("region", "degree", "age_group", "sex"),
    self_reported=("region", "degree", "age_group", "income_group", "sex"),
    crm_predictors=("age", "educ", "log_income"),
)

SOURCES = {s.name: s for s in (SIMULATOR, GSS)}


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
class PlasmodeParameters:
    """Survey parameters on a real population (§2.2).

    `invited` replaces the invitation share: with about 5 000 invitations and a response rate
    of 0.25 the sample has the size of the simulator's (≈ 1 250 participants), so both sources
    differ in their data, not in the sample size.
    """

    invited: int = 5_000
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
    fixed: FixedParameters | PlasmodeParameters = FixedParameters()
    source: str = "simulator"

    def __post_init__(self) -> None:
        if self.source not in SOURCES:
            raise ValueError(f"unknown source '{self.source}'")
        expected = PlasmodeParameters if self.source == "gss" else FixedParameters
        if not isinstance(self.fixed, expected):
            raise ValueError(f"source '{self.source}' needs {expected.__name__}")

    @property
    def spec(self) -> Source:
        return SOURCES[self.source]

    @classmethod
    def for_source(cls, source: str, reps: int, m: int = 20) -> RunSettings:
        fixed = PlasmodeParameters() if source == "gss" else FixedParameters()
        return cls(reps=reps, m=m, fixed=fixed, source=source)

    def to_dict(self) -> dict:
        return {
            "source": self.source,
            "reps": self.reps,
            "m": self.m,
            "n_iter": self.n_iter,
            "fixed": self.fixed.to_dict(),
        }
