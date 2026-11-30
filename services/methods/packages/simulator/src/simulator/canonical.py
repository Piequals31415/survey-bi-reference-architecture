"""Canonical data model shared by all tenants.

Every tenant's source tables are mapped onto these tables by a mapping
configuration (see `simulator.mapping`). Downstream processing only relies on
the canonical schema. Tables may carry further tenant-specific columns
(e.g. customer attributes); only the columns listed here are required.
"""

from __future__ import annotations

CANONICAL_TABLES: dict[str, dict[str, str]] = {
    "customers": {
        "customer_id": "str",
        "segment": "str",
        "region": "str",
        "churned": "bool",
    },
    "invitations": {
        "invitation_id": "str",
        "customer_id": "str",
        "invited_at": "datetime",
    },
    "responses": {
        "response_id": "str",
        "invitation_id": "str",
        "submitted_at": "datetime",
        "duration_seconds": "int",
        "satisfaction_overall": "int",
        "nps": "int",
        "item_1": "int",
        "item_2": "int",
        "item_3": "int",
        "item_4": "int",
        "item_5": "int",
    },
    "consents": {
        "response_id": "str",
        "survey_consent": "bool",
        "linkage_consent": "bool",
    },
}
"""Table -> required column -> type (str, int, float, bool, datetime)."""

CANONICAL_ZONES = {
    "customers": "zone_a",
    "invitations": "zone_b",
    "responses": "zone_b",
    "consents": "zone_b",
}
"""Trust zone of each canonical table."""

SCALES = {
    "satisfaction_overall": (1, 5),
    "nps": (0, 10),
    **{f"item_{i}": (1, 5) for i in range(1, 6)},
}
"""Valid range of the canonical answer columns (5 = best)."""
