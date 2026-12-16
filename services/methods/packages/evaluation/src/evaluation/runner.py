"""Parallel, resumable execution of a block with run metadata."""

from __future__ import annotations

import json
import multiprocessing
import os
import platform
import shutil
import subprocess
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import UTC, datetime
from importlib.metadata import version
from pathlib import Path

import pandas as pd

from evaluation.design import BASE_SEED, RunSettings
from evaluation.replication import run_task, tasks

PACKAGES = ("evaluation", "methods-core", "simulator", "numpy", "pandas", "scipy", "pyarrow")


def _part_path(parts: Path, mechanism: str, rep: int) -> Path:
    return parts / f"{mechanism}_r{rep:04d}.parquet"


def _work(block: str, mechanism: str, rep: int, settings: RunSettings, parts: str) -> float:
    start = time.perf_counter()
    frame = run_task(block, mechanism, rep, settings)
    target = _part_path(Path(parts), mechanism, rep)
    tmp = target.with_suffix(".tmp")
    frame.to_parquet(tmp, index=False)
    tmp.replace(target)  # atomic: an interrupted unit leaves no half-written part
    return time.perf_counter() - start


def source_info(settings: RunSettings) -> dict:
    """Data source of the run; for the GSS release, checksum and content hash of the data."""
    info = {"name": settings.source, "label": settings.spec.label}
    if settings.source == "gss":
        from evaluation import gss

        population, digest = gss.load_population()
        info |= {
            "release": gss.RELEASE,
            "url": gss.URL,
            "zip_sha256": gss.ZIP_SHA256,
            "population": len(population.customers),
            "population_sha256": digest,
        }
    return info


def git_commit() -> dict:
    def git(*args: str) -> str:
        return subprocess.run(
            ["git", *args], capture_output=True, text=True, check=False
        ).stdout.strip()

    return {"commit": git("rev-parse", "HEAD"), "dirty": bool(git("status", "--porcelain"))}


def run_block(
    block: str,
    out: Path,
    settings: RunSettings,
    workers: int,
    log: Callable[[str], None] = print,
) -> pd.DataFrame:
    """Run (or resume) a block; returns the raw results and writes raw.parquet + meta.json."""
    out.mkdir(parents=True, exist_ok=True)
    parts = out / "parts"
    parts.mkdir(exist_ok=True)
    stamp = parts / "settings.json"
    if stamp.exists() and json.loads(stamp.read_text()) != settings.to_dict():
        raise SystemExit(f"{parts} belongs to a run with other settings; remove it first")
    stamp.write_text(json.dumps(settings.to_dict(), indent=2))

    source = source_info(settings)  # fails early if the GSS data are missing
    units = tasks(block, settings.reps)
    todo = [u for u in units if not _part_path(parts, u[1], u[2]).exists()]
    log(f"{block}: {len(units)} units, {len(units) - len(todo)} done, {len(todo)} to run")
    started = datetime.now(UTC)
    t0 = time.perf_counter()
    durations: list[float] = []
    if todo:
        with ProcessPoolExecutor(
            max_workers=workers, mp_context=multiprocessing.get_context("spawn")
        ) as pool:
            futures = [pool.submit(_work, *u, settings, str(parts)) for u in todo]
            for i, fut in enumerate(as_completed(futures), 1):
                durations.append(fut.result())
                if i % max(1, len(todo) // 20) == 0 or i == len(todo):
                    elapsed = time.perf_counter() - t0
                    eta = elapsed / i * (len(todo) - i)
                    log(f"{block}: {i}/{len(todo)} ({elapsed:.0f} s, remaining ~{eta:.0f} s)")
    wall = time.perf_counter() - t0

    raw = pd.concat(
        [pd.read_parquet(_part_path(parts, m, r)) for _, m, r in units], ignore_index=True
    )
    raw.to_parquet(out / "raw.parquet", index=False)
    meta = {
        "block": block,
        "source": source,
        "settings": settings.to_dict(),
        "seeds": {"base": BASE_SEED, "first": BASE_SEED, "last": BASE_SEED + settings.reps - 1},
        "units": len(units),
        "units_run_now": len(todo),
        "workers": workers,
        "started": started.isoformat(timespec="seconds"),
        "wall_seconds": round(wall, 1),
        "unit_seconds_mean": round(sum(durations) / len(durations), 3) if durations else None,
        "cpu": {"count": os.cpu_count(), "machine": platform.machine()},
        "python": platform.python_version(),
        "packages": {p: version(p) for p in PACKAGES},
        "git": git_commit(),
    }
    (out / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    shutil.rmtree(parts)
    return raw
