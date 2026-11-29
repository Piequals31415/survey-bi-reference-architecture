"""Stage 2: response quality flags (speeders, straightliners)."""

from __future__ import annotations

from collections.abc import Sequence

import pandas as pd


def flag_quality(
    responses: pd.DataFrame,
    item_cols: Sequence[str],
    duration_col: str = "duration_seconds",
    speeder_ratio: float = 0.3,
    min_items: int = 4,
) -> pd.DataFrame:
    """Return a copy of `responses` with boolean columns `is_speeder` and `is_straightliner`.

    A speeder needed less than `speeder_ratio` times the median duration. A straightliner
    answered at least `min_items` of `item_cols` and gave the same value to all of them.
    Rows are flagged, never dropped; excluding them is the caller's decision.
    """
    out = responses.copy()
    duration = out[duration_col].astype(float)
    out["is_speeder"] = duration < speeder_ratio * duration.median()

    items = out[list(item_cols)].astype(float)
    answered = items.notna().sum(axis=1)
    out["is_straightliner"] = (answered >= min_items) & (items.nunique(axis=1) == 1)
    return out
