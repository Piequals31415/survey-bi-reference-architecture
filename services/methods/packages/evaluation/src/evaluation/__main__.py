"""CLI: uv run evaluate {pilot,block-a,block-b,report} --reps R --workers N --out results/."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from evaluation.design import PILOT_REPS, REPS, RunSettings
from evaluation.replication import tasks
from evaluation.report import write_report
from evaluation.runner import run_block


def _pilot(args) -> None:
    out = args.out / "pilot"
    estimate = {}
    for block in ("block-a", "block-b"):
        settings = RunSettings(reps=args.reps or PILOT_REPS, m=args.m)
        run_block(block, out / block, settings, args.workers)
        meta = json.loads((out / block / "meta.json").read_text())
        unit = meta["unit_seconds_mean"]
        full_units = len(tasks(block, REPS[block]))
        estimate[block] = {
            "unit_seconds_mean": unit,
            "full_units": full_units,
            "full_hours_one_core": round(unit * full_units / 3600, 2),
            f"full_hours_{args.workers}_workers": round(unit * full_units / 3600 / args.workers, 2),
        }
    write_report(out)
    (out / "runtime.json").write_text(json.dumps(estimate, indent=2) + "\n")
    print(json.dumps(estimate, indent=2))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="evaluate", description=__doc__)
    parser.add_argument("command", choices=["pilot", "block-a", "block-b", "report"])
    parser.add_argument("--reps", type=int, default=None, help="replications R")
    parser.add_argument("--workers", type=int, default=os.cpu_count() or 1)
    parser.add_argument("--m", type=int, default=20, help="imputations for MICE")
    parser.add_argument("--out", type=Path, default=Path("results"))
    args = parser.parse_args(argv)

    if args.command == "pilot":
        _pilot(args)
    elif args.command == "report":
        print(json.dumps(write_report(args.out), indent=2, ensure_ascii=False))
    else:
        settings = RunSettings(reps=args.reps or REPS[args.command], m=args.m)
        run_block(args.command, args.out / args.command, settings, args.workers)
        write_report(args.out)


if __name__ == "__main__":
    main()
