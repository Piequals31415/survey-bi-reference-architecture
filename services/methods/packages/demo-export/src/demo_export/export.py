"""Assemble, check and write the demo data package."""

from __future__ import annotations

import json
import os
from datetime import UTC, datetime
from pathlib import Path

import simulator

from demo_export.checks import check_release, check_size, validate_schema
from demo_export.pipeline import Settings, build_tenant
from demo_export.tenants import PROFILES

SCHEMA_VERSION = "1.2.0"
FILE_NAME = "demo-data.json"


def repo_root() -> Path:
    """Repository root: the first parent that contains contracts/demo-data."""
    for base in (Path(__file__).resolve(), Path.cwd().resolve()):
        for parent in (base, *base.parents):
            if (parent / "contracts" / "demo-data").is_dir():
                return parent
    raise FileNotFoundError("repository root with contracts/demo-data not found")


def simulator_configs() -> Path:
    # packages/simulator/src/simulator/__init__.py -> packages/simulator/configs
    return Path(simulator.__file__).resolve().parents[2] / "configs"


def load_evaluation(path: Path | None, root: Path) -> tuple[dict, str]:
    """Evaluation block from the experiment (#16) if present, else the illustrative example."""
    if path is not None and path.is_file():
        data = json.loads(path.read_text(encoding="utf-8"))
        return data.get("evaluation", data), "pipeline"
    example = root / "contracts" / "demo-data" / "example" / FILE_NAME
    return json.loads(example.read_text(encoding="utf-8"))["evaluation"], "example"


def load_real_evaluation(path: Path | None) -> dict | None:
    """Evaluation on the real GSS population (#64), if it was run."""
    if path is None or not path.is_file():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    return data.get("evaluation", data)


def build_package(
    settings: Settings,
    tenants: list[str] | None = None,
    evaluation: Path | None = None,
    root: Path | None = None,
    evaluation_real: Path | None = None,
) -> tuple[dict, set[str]]:
    root = root or repo_root()
    config_dir = simulator_configs()
    entries, forbidden = [], set()
    for tenant_id in tenants or list(PROFILES):
        entry, ids = build_tenant(PROFILES[tenant_id], config_dir, settings)
        entries.append(entry)
        forbidden |= ids
    eval_block, eval_source = load_evaluation(evaluation, root)
    real = load_real_evaluation(evaluation_real)
    package = {
        "meta": {
            "schemaVersion": SCHEMA_VERSION,
            "generatedAt": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "source": "pipeline",
            "generator": "services/methods/packages/demo-export (methods-core)",
            "evaluationSource": eval_source,
        },
        "tenants": entries,
        "evaluation": eval_block,
    }
    if real is not None:
        # Real data first: it is the default view of the web frontend.
        package["evaluations"] = [real, eval_block]
    return package, forbidden


def export(
    out_dir: Path,
    settings: Settings | None = None,
    tenants: list[str] | None = None,
    evaluation: Path | None = None,
    evaluation_real: Path | None = None,
) -> Path:
    """Build the package, check it (schema, R1) and write it. Nothing is written on failure."""
    root = repo_root()
    if evaluation is None:
        evaluation = root / "results" / "web" / "evaluation.json"
    if evaluation_real is None:
        evaluation_real = root / "results" / "gss" / "web" / "evaluation.json"
    package, forbidden = build_package(
        settings or Settings(), tenants, evaluation, root, evaluation_real
    )
    schema_path = root / "contracts" / "demo-data" / "demo-data.schema.json"
    validate_schema(package, schema_path)
    check_release(package, forbidden)
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / FILE_NAME
    tmp = target.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(
            {"$schema": os.path.relpath(schema_path, out_dir.resolve()), **package},
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    try:
        check_size(tmp)
    except Exception:
        tmp.unlink()
        raise
    tmp.replace(target)
    return target
