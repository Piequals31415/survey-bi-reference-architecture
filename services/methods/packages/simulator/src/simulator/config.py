"""Simulation configuration, loaded from YAML."""

from __future__ import annotations

from dataclasses import asdict, dataclass, fields
from enum import StrEnum
from pathlib import Path
from typing import Any

import yaml


class TenantModel(StrEnum):
    """Structural model (and source schema) of a synthetic tenant."""

    STADTWERK = "stadtwerk"
    ONLINE_SHOP = "online_shop"


class MissingMechanism(StrEnum):
    MCAR = "MCAR"
    MAR = "MAR"
    MNAR = "MNAR"


@dataclass(frozen=True)
class SimulationConfig:
    """Parameters of one synthetic tenant.

    Shares are fractions in [0, 1]. `response_rate` refers to invited customers.
    `mnar_strength` is the log-odds effect of one standard deviation of latent
    satisfaction on participation and is only used under MNAR.
    """

    tenant: str = "stadtwerke_musterstadt"
    model: TenantModel = TenantModel.STADTWERK
    seed: int = 42
    n_customers: int = 10_000
    invitation_share: float = 0.5
    response_rate: float = 0.25
    missing_mechanism: MissingMechanism = MissingMechanism.MAR
    mnar_strength: float = 0.8
    item_nonresponse_rate: float = 0.05
    speeder_share: float = 0.05
    straightliner_share: float = 0.03
    linkage_consent_share: float = 0.6
    reference_date: str = "2026-10-01"

    def __post_init__(self) -> None:
        object.__setattr__(self, "model", TenantModel(self.model))
        object.__setattr__(self, "missing_mechanism", MissingMechanism(self.missing_mechanism))
        if self.n_customers < 1:
            raise ValueError("n_customers must be positive")
        for name in (
            "invitation_share",
            "response_rate",
            "item_nonresponse_rate",
            "speeder_share",
            "straightliner_share",
            "linkage_consent_share",
        ):
            value = getattr(self, name)
            if not 0.0 <= value <= 1.0:
                raise ValueError(f"{name} must be within [0, 1], got {value}")
        if self.speeder_share + self.straightliner_share > 1.0:
            raise ValueError("speeder_share + straightliner_share must not exceed 1")

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> SimulationConfig:
        known = {f.name for f in fields(cls)}
        unknown = set(data) - known
        if unknown:
            raise ValueError(f"unknown configuration keys: {sorted(unknown)}")
        return cls(**data)

    @classmethod
    def from_yaml(cls, path: str | Path) -> SimulationConfig:
        with Path(path).open(encoding="utf-8") as fh:
            return cls.from_dict(yaml.safe_load(fh) or {})

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["model"] = str(self.model)
        data["missing_mechanism"] = str(self.missing_mechanism)
        return data
