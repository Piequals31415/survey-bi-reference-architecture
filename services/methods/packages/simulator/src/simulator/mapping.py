"""Map tenant source tables onto the canonical data model via YAML configuration.

A mapping file looks like::

    tenant: online_shop
    tables:
      customers:                 # canonical table
        source: zone_a/kunden    # <zone>/<table> of the source export
        columns:
          customer_id: kd_nr     # short form: rename only
          segment:
            from: kundengruppe
            map: {1: new, 2: regular, 3: premium}
          duration_seconds:
            from: dauer_ms
            factor: 0.001
            dtype: int

Column options, applied in this order: ``from`` (source column), ``map``
(recode values, keys compared as strings; unmapped non-missing values raise),
``reverse: [min, max]``
(``min + max - x``), ``factor`` (multiply), ``datetime_format`` (parse strings),
``dtype`` (str, int, float, bool, datetime). Instead of ``from`` a column may
set ``value`` (constant). Only listed columns are kept.
"""

from __future__ import annotations

from collections.abc import Mapping as MappingABC
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd
import yaml

from simulator.canonical import CANONICAL_TABLES

_BOOL_STRINGS = {"true": True, "false": False, "1": True, "0": False}

COLUMN_OPTIONS = {"from", "value", "map", "reverse", "factor", "datetime_format", "dtype"}


@dataclass(frozen=True)
class Mapping:
    """Parsed mapping configuration of one tenant."""

    tenant: str
    tables: dict[str, dict[str, Any]]

    def __post_init__(self) -> None:
        unknown = set(self.tables) - set(CANONICAL_TABLES)
        if unknown:
            raise ValueError(f"unknown canonical tables: {sorted(unknown)}")
        for table, spec in self.tables.items():
            if "source" not in spec or "columns" not in spec:
                raise ValueError(f"table {table!r} needs 'source' and 'columns'")
            missing = set(CANONICAL_TABLES[table]) - set(spec["columns"])
            if missing:
                raise ValueError(f"table {table!r} misses canonical columns {sorted(missing)}")
            for column, col_spec in spec["columns"].items():
                if isinstance(col_spec, str):
                    continue
                bad = set(col_spec) - COLUMN_OPTIONS
                if bad:
                    raise ValueError(f"{table}.{column}: unknown options {sorted(bad)}")
                if ("from" in col_spec) == ("value" in col_spec):
                    raise ValueError(f"{table}.{column}: set exactly one of 'from' or 'value'")

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Mapping:
        return cls(tenant=data["tenant"], tables=data["tables"])


def load_mapping(path: str | Path) -> Mapping:
    with Path(path).open(encoding="utf-8") as fh:
        return Mapping.from_dict(yaml.safe_load(fh))


def _cast(series: pd.Series, dtype: str) -> pd.Series:
    if dtype == "int":
        return pd.to_numeric(series).round().astype("Int64")
    if dtype == "float":
        return pd.to_numeric(series).astype(float)
    if dtype == "bool":
        if pd.api.types.is_bool_dtype(series):
            return series.astype(bool)
        values = series.map(lambda x: _BOOL_STRINGS.get(str(x).strip().lower()))
        if values.isna().any():
            raise ValueError(
                f"cannot interpret values as bool: {sorted(set(series[values.isna()].astype(str)))}"
            )
        return values.astype(bool)
    if dtype == "str":
        return series.astype("string")
    if dtype == "datetime":
        return pd.to_datetime(series)
    raise ValueError(f"unknown dtype {dtype!r}")


def _map_column(frame: pd.DataFrame, name: str, spec: str | dict[str, Any]) -> pd.Series:
    if isinstance(spec, str):
        spec = {"from": spec}
    if "value" in spec:
        series = pd.Series([spec["value"]] * len(frame), index=frame.index)
    else:
        series = frame[spec["from"]]
    if "map" in spec:
        codes = {str(k): v for k, v in spec["map"].items()}
        mapped = series.map(lambda x: codes.get(str(x)) if pd.notna(x) else None)
        unmapped = series.notna() & mapped.isna()
        if unmapped.any():
            values = sorted(series[unmapped].astype(str).unique())
            raise ValueError(f"{name}: unmapped source values {values}")
        series = mapped
    if "reverse" in spec:
        lo, hi = spec["reverse"]
        series = lo + hi - pd.to_numeric(series)
    if "factor" in spec:
        series = pd.to_numeric(series) * spec["factor"]
    if "datetime_format" in spec:
        series = pd.to_datetime(series, format=spec["datetime_format"])
    return _cast(series, spec["dtype"]) if "dtype" in spec else series


def apply_mapping(
    mapping: Mapping, source: str | Path | MappingABC[str, pd.DataFrame]
) -> dict[str, pd.DataFrame]:
    """Return the canonical tables.

    `source` is either an export directory (``<dir>/<zone>/<table>.csv``) or a
    dict keyed by ``"<zone>/<table>"``. Required canonical columns are cast to
    their canonical type.
    """
    result: dict[str, pd.DataFrame] = {}
    for table, spec in mapping.tables.items():
        if isinstance(source, MappingABC):
            frame = source[spec["source"]]
        else:
            frame = pd.read_csv(Path(source) / f"{spec['source']}.csv", dtype=str)
        out = {}
        for column, col_spec in spec["columns"].items():
            series = _map_column(frame, column, col_spec)
            canonical_type = CANONICAL_TABLES[table].get(column)
            explicit = isinstance(col_spec, dict) and "dtype" in col_spec
            if canonical_type and not explicit:
                series = _cast(series, canonical_type)
            out[column] = series.reset_index(drop=True)
        result[table] = pd.DataFrame(out)
    return result
