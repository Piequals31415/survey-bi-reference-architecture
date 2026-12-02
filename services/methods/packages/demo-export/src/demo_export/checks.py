"""Checks before the package leaves the export: JSON schema and rule R1 for zone D."""

from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path

import pandas as pd
from jsonschema import Draft202012Validator
from methods_core import DisclosureError, check_output

MAX_BYTES = 5 * 1024 * 1024


class ExportError(RuntimeError):
    """The package must not be published."""


def validate_schema(package: dict, schema_path: Path) -> None:
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)
    errors = sorted(validator.iter_errors(package), key=lambda e: list(e.absolute_path))
    if errors:
        lines = [f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}" for e in errors]
        raise ExportError("schema validation failed:\n" + "\n".join(lines[:20]))


def _strings(value: object) -> Iterable[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for k, v in value.items():
            yield str(k)
            yield from _strings(v)
    elif isinstance(value, list):
        for v in value:
            yield from _strings(v)


def check_release(package: dict, forbidden: Iterable[str] = ()) -> None:
    """Rule R1 for zone D of every run; raises `ExportError` on any violation.

    - published cells have n ≥ k, suppressed cells carry no values,
    - every KPI rests on at least k cases,
    - no column looks like an identifier or free text (`methods_core.check_output`),
    - no identifier of the source data (customer number, response id, pseudonym) appears.
    """
    forbidden = set(forbidden)
    problems: list[str] = []
    for tenant in package["tenants"]:
        for run in tenant["runs"]:
            k = run["config"]["k"]
            where = run["id"]
            zone_d = run["zoneD"]
            for table in ("cells", "detail"):
                cells = zone_d[table]
                for c in cells:
                    if c.get("suppressed"):
                        if any(c.get(f) is not None for f in ("n", "mean", "ciLow", "ciHigh")):
                            problems.append(f"{where}/{table}: suppressed cell carries values")
                    elif c.get("n") is None or c["n"] < k:
                        problems.append(
                            f"{where}/{table}: published cell with n = {c.get('n')} < {k}"
                        )
                if cells:
                    try:
                        check_output(pd.DataFrame(cells))
                    except DisclosureError as exc:
                        problems.append(f"{where}/{table}: {exc}")
            for kpi in zone_d["kpis"]:
                if kpi["n"] < k:
                    problems.append(f"{where}/kpis: {kpi['id']} rests on n = {kpi['n']} < {k}")
            for cell in run["gate"]["after"]:
                if cell["status"] == "published" and (cell["n"] or 0) < run["gate"]["k"]:
                    problems.append(f"{where}/gate: published example cell below k")
            leaked = forbidden.intersection(_strings(zone_d))
            if leaked:
                problems.append(f"{where}: zone D contains {len(leaked)} identifier(s)")
    if problems:
        raise ExportError("R1 check failed:\n" + "\n".join(problems[:20]))


def check_size(path: Path) -> None:
    size = path.stat().st_size
    if size >= MAX_BYTES:
        raise ExportError(f"package is {size} bytes, limit is {MAX_BYTES}")
