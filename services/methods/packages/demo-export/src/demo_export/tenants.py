"""Tenant profiles: display labels, dimensions and field classification per tenant.

The pipeline itself only works on the canonical data model. A profile adds what the
platform configuration would hold: which customer attributes form the shared dimensions,
how quasi-identifiers are generalised and how source fields leave zone A.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

ITEM_COLS = ("item_1", "item_2", "item_3", "item_4", "item_5")
ANSWER_COLS = ("satisfaction_overall", "nps", *ITEM_COLS)


@dataclass(frozen=True)
class Dimension:
    """A shared dimension of zone A and B, derived from one canonical customer column."""

    key: str
    label: str
    values: tuple[str, ...]
    column: str
    derive: Callable[[pd.DataFrame], pd.Series]


def _relabel(column: str, labels: dict[str, str]) -> Callable[[pd.DataFrame], pd.Series]:
    def derive(customers: pd.DataFrame) -> pd.Series:
        out = customers[column].astype(str).map(labels)
        if out.isna().any():
            raise ValueError(f"'{column}' has values without a label")
        return out

    return derive


def _bins(
    column: str, edges: list[float], labels: list[str]
) -> Callable[[pd.DataFrame], pd.Series]:
    def derive(customers: pd.DataFrame) -> pd.Series:
        values = customers[column].astype(float)
        out = pd.cut(values, edges, right=False, labels=labels).astype(str)
        if values.isna().any() or (out == "nan").any():
            raise ValueError(f"'{column}' has values outside the classes")
        return out

    return derive


@dataclass(frozen=True)
class FieldRule:
    role: str  # identifier | quasi | attribute
    personal: bool
    treatment: str  # hashed | dropped | generalized | exported
    predictor: bool = False  # CRM attribute usable as imputation predictor in M2


@dataclass(frozen=True)
class TenantProfile:
    id: str
    name: str
    industry: str
    description: str
    survey_title: str
    source_name: str
    source_system: str
    rows: Dimension
    cols: Dimension
    detail: Dimension
    fields: dict[str, FieldRule]
    item_labels: dict[str, str]
    consent_texts: list[dict[str, str]] = field(default_factory=list)

    @property
    def dimensions(self) -> tuple[Dimension, Dimension, Dimension]:
        return self.rows, self.cols, self.detail

    @property
    def predictors(self) -> list[str]:
        return [name for name, rule in self.fields.items() if rule.predictor]


_CONSENT_TEXTS = [
    {"version": "v2.1", "purpose": "Teilnahme an der Befragung", "validFrom": "2026-01-15"},
    {
        "version": "v1.4",
        "purpose": "Verknüpfung mit Kundendaten (pseudonymisiert)",
        "validFrom": "2026-03-01",
    },
]

_LIKERT_LABELS = {
    "item_1": "Preis-Leistung",
    "item_2": "Erreichbarkeit Service",
    "item_3": "Verständlichkeit Information",
    "item_4": "Digitale Angebote",
    "item_5": "Vertrauen",
}

STADTWERK = TenantProfile(
    id="stadtwerke_musterstadt",
    name="Stadtwerke Musterstadt",
    industry="Energieversorgung",
    description=(
        "Kommunaler Energieversorger mit rund 10 000 Haushaltskund:innen. Befragung zur "
        "Kundenzufriedenheit; Daten aus dem Simulator (Missing-Mechanismus MAR)."
    ),
    survey_title="Kundenzufriedenheit 2026",
    source_name="CRM Kundenstamm",
    source_system="CRM",
    rows=Dimension(
        "region",
        "Region",
        ("Altstadt", "Nordviertel", "Südstadt", "Westend", "Gewerbepark"),
        "region",
        _relabel(
            "region",
            {
                "Altstadt": "Altstadt",
                "Nordviertel": "Nordviertel",
                "Suedstadt": "Südstadt",
                "Westend": "Westend",
                "Gewerbepark": "Gewerbepark",
            },
        ),
    ),
    cols=Dimension(
        "tariff",
        "Tarif",
        ("Grundversorgung", "Fix12", "Fix24", "Öko"),
        "segment",
        _relabel(
            "segment",
            {
                "Grundversorgung": "Grundversorgung",
                "Fix12": "Fix12",
                "Fix24": "Fix24",
                "Oeko": "Öko",
            },
        ),
    ),
    detail=Dimension(
        "age_group",
        "Altersgruppe",
        ("18–34", "35–49", "50–64", "65+"),
        "age",
        _bins("age", [0, 35, 50, 65, np.inf], ["18–34", "35–49", "50–64", "65+"]),
    ),
    fields={
        "customer_id": FieldRule("identifier", True, "hashed"),
        "region": FieldRule("quasi", True, "exported"),
        "segment": FieldRule("quasi", True, "exported"),
        "age": FieldRule("quasi", True, "generalized", predictor=True),
        "household_size": FieldRule("attribute", False, "exported", predictor=True),
        "tenure_months": FieldRule("attribute", False, "exported", predictor=True),
        "consumption_kwh": FieldRule("attribute", False, "exported", predictor=True),
        "revenue_eur": FieldRule("attribute", False, "dropped"),
        "churned": FieldRule("attribute", False, "exported", predictor=True),
    },
    item_labels={
        "satisfaction_overall": "Gesamtzufriedenheit",
        "nps": "Weiterempfehlung (NPS)",
        **_LIKERT_LABELS,
    },
    consent_texts=_CONSENT_TEXTS,
)

ONLINE_SHOP = TenantProfile(
    id="online_shop",
    name="Online-Shop GmbH",
    industry="Onlinehandel",
    description=(
        "Onlinehändler in Deutschland, Österreich und der Schweiz mit rund 12 000 Kund:innen. "
        "Nachkauf-Befragung zur Lieferzufriedenheit; Daten aus dem Simulator (MNAR)."
    ),
    survey_title="Nachkauf-Befragung 2026",
    source_name="Kundenstamm Shopsystem",
    source_system="E-Commerce",
    rows=Dimension(
        "segment",
        "Kundengruppe",
        ("Neukunde", "Stammkunde", "Premium"),
        "segment",
        _relabel("segment", {"new": "Neukunde", "regular": "Stammkunde", "premium": "Premium"}),
    ),
    cols=Dimension(
        "country",
        "Land",
        ("Deutschland", "Österreich", "Schweiz"),
        "country",
        _relabel("country", {"DE": "Deutschland", "AT": "Österreich", "CH": "Schweiz"}),
    ),
    detail=Dimension(
        "order_frequency",
        "Bestellhäufigkeit",
        ("1–2", "3–5", "6–10", "11+"),
        "orders_12m",
        _bins("orders_12m", [0, 3, 6, 11, np.inf], ["1–2", "3–5", "6–10", "11+"]),
    ),
    fields={
        "customer_id": FieldRule("identifier", True, "hashed"),
        "segment": FieldRule("quasi", True, "exported"),
        "region": FieldRule("quasi", True, "dropped"),
        "country": FieldRule("quasi", True, "exported"),
        "orders_12m": FieldRule("quasi", True, "generalized", predictor=True),
        "basket_value_eur": FieldRule("attribute", False, "exported", predictor=True),
        "return_rate": FieldRule("attribute", False, "exported", predictor=True),
        "churned": FieldRule("attribute", False, "exported", predictor=True),
    },
    item_labels={
        "satisfaction_overall": "Lieferzufriedenheit",
        "nps": "Weiterempfehlung (NPS)",
        **_LIKERT_LABELS,
    },
    consent_texts=_CONSENT_TEXTS,
)

PROFILES = {p.id: p for p in (STADTWERK, ONLINE_SHOP)}
