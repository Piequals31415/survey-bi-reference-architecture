"""Structural model of the synthetic tenant "Online-Shop GmbH".

The shop deliberately exports a source schema that differs from the canonical
model (German column names, numeric and text codes, a reversed Likert scale,
milliseconds, German date format). `configs/mappings/online_shop.yaml` maps it
onto the canonical model without code changes.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from simulator.config import SimulationConfig
from simulator.generate import (
    LIKERT_ITEMS,
    SimulatedTenant,
    _expit,
    _survey,
    _zscore,
)

SEGMENTS = {
    1: ("new", 0.30, -0.20),
    2: ("regular", 0.55, 0.05),
    3: ("premium", 0.15, 0.35),
}
"""Source code `kundengruppe` -> (canonical segment, population share, effect)."""

COUNTRIES = {
    "DE": (0.70, 0.00),
    "AT": (0.18, 0.10),
    "CH": (0.12, -0.15),
}
"""Country -> (population share, effect on latent satisfaction)."""

DELIVERY_RATING_CODES = {
    1: "sehr_unzufrieden",
    2: "unzufrieden",
    3: "neutral",
    4: "zufrieden",
    5: "sehr_zufrieden",
}
"""Canonical rating (5 = best) -> source text code of `liefer_zufriedenheit`."""

DATETIME_FORMAT = "%d.%m.%Y %H:%M:%S"


def _customers(cfg: SimulationConfig, rng: np.random.Generator) -> pd.DataFrame:
    """Customer master data, canonical names (renamed to the source schema later)."""
    n = cfg.n_customers
    codes = list(SEGMENTS)
    segment_code = rng.choice(codes, size=n, p=[v[1] for v in SEGMENTS.values()])
    country = rng.choice(list(COUNTRIES), size=n, p=[v[0] for v in COUNTRIES.values()])
    postal_digit = rng.integers(1, 10, n)
    order_rate = np.array([1.5, 4.0, 9.0])[segment_code - 1]
    orders = rng.poisson(order_rate * rng.gamma(2.0, 0.5, n)) + 1
    basket = rng.lognormal(np.log(np.array([45.0, 60.0, 95.0])[segment_code - 1]), 0.45)
    return_rate = rng.beta(1.5, 8.0, n)
    return pd.DataFrame(
        {
            "customer_id": [f"OS-{i:06d}" for i in range(1, n + 1)],
            "segment_code": segment_code,
            "country": country,
            "region": [f"{c}-{d}" for c, d in zip(country, postal_digit, strict=True)],
            "orders_12m": orders,
            "basket_value_eur": basket.round(2),
            "return_rate": return_rate.round(3),
        }
    )


def simulate_online_shop(cfg: SimulationConfig) -> SimulatedTenant:
    rng = np.random.default_rng(cfg.seed)
    c = _customers(cfg, rng)
    n = len(c)

    orders_z = _zscore(np.log(c["orders_12m"].to_numpy(float)))
    basket_z = _zscore(np.log(c["basket_value_eur"].to_numpy(float)))
    returns_z = _zscore(c["return_rate"].to_numpy(float))
    segment_eff = c["segment_code"].map({k: v[2] for k, v in SEGMENTS.items()}).to_numpy()
    country_eff = c["country"].map({k: v[1] for k, v in COUNTRIES.items()}).to_numpy()

    # Latent satisfaction, standardised to mean 0 and variance 1.
    eta = _zscore(
        segment_eff
        + country_eff
        + 0.25 * orders_z
        + 0.05 * basket_z
        - 0.30 * returns_z
        + rng.normal(0, 0.8, n)
    )

    # Churn (no order expected in the next twelve months).
    is_new = (c["segment_code"] == 1).to_numpy()
    churned = rng.random(n) < _expit(-1.5 - 0.9 * eta + 0.4 * is_new)

    mar_part = 0.5 * orders_z + 0.3 * basket_z + 0.3 * (c["segment_code"] == 3).to_numpy()
    survey = _survey(
        cfg,
        rng,
        c["customer_id"].to_numpy(),
        eta,
        mar_part,
        item_covariate=returns_z,
        nps_mean=7.0,
    )

    customers = pd.DataFrame(
        {
            "kd_nr": c["customer_id"],
            "kundengruppe": c["segment_code"],
            "land": c["country"],
            "plz_region": c["region"],
            "bestellungen_12m": c["orders_12m"],
            "warenkorb_avg": c["basket_value_eur"],
            "retourenquote": c["return_rate"],
            "abgewandert": np.where(churned, "J", "N"),
        }
    )
    zone_b = _to_source_schema(survey.zone_b)
    return SimulatedTenant(
        config=cfg,
        zone_a={"kunden": customers},
        zone_b=zone_b,
        ground_truth={"satisfaction": survey.ground_truth},
    )


def _format_datetime(series: pd.Series) -> pd.Series:
    return pd.to_datetime(series).dt.strftime(DATETIME_FORMAT)


def _to_source_schema(zone_b: dict[str, pd.DataFrame]) -> dict[str, pd.DataFrame]:
    inv, resp, cons = zone_b["invitations"], zone_b["responses"], zone_b["consents"]
    invitations = pd.DataFrame(
        {
            "einladung_nr": inv["invitation_id"],
            "kd_nr": inv["customer_id"],
            "versand_am": _format_datetime(inv["invited_at"]),
        }
    )
    answers = pd.DataFrame(
        {
            "antwort_nr": resp["response_id"],
            "einladung_nr": resp["invitation_id"],
            "abgeschickt_am": _format_datetime(resp["submitted_at"]),
            "dauer_ms": resp["duration_seconds"] * 1000,
            "liefer_zufriedenheit": resp["satisfaction_overall"].map(
                lambda v: DELIVERY_RATING_CODES[int(v)] if pd.notna(v) else pd.NA
            ),
            "empfehlung_0_10": resp["nps"],
        }
    )
    # Likert items are coded reversed in the source system: 1 = fully agree.
    for i, item in enumerate(LIKERT_ITEMS, start=1):
        answers[f"aussage_{i}"] = 6 - resp[item]
    consents = pd.DataFrame(
        {
            "antwort_nr": cons["response_id"],
            "teilnahme_ok": np.where(cons["survey_consent"], "J", "N"),
            "verknuepfung_ok": np.where(cons["linkage_consent"], "J", "N"),
        }
    )
    return {"einladungen": invitations, "antworten": answers, "einwilligungen": consents}
