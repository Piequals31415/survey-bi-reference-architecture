"""Command line entry point: ``demo-export --out <dir>``."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from demo_export.checks import ExportError
from demo_export.export import export
from demo_export.pipeline import KS, MODES, Settings
from demo_export.tenants import PROFILES


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Export the static demo data package.")
    parser.add_argument("--out", required=True, type=Path, help="output directory")
    parser.add_argument(
        "--evaluation", type=Path, help="evaluation results (default: results/web/evaluation.json)"
    )
    parser.add_argument(
        "--evaluation-real",
        type=Path,
        help="evaluation on real data (default: results/gss/web/evaluation.json)",
    )
    parser.add_argument(
        "--tenant", action="append", choices=sorted(PROFILES), help="only this tenant"
    )
    parser.add_argument("--m", type=int, default=20, help="number of imputations")
    args = parser.parse_args(argv)
    try:
        path = export(
            args.out,
            Settings(m=args.m, ks=KS, modes=MODES),
            args.tenant,
            args.evaluation,
            args.evaluation_real,
        )
    except ExportError as exc:
        print(f"demo-export aborted: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
    print(f"demo data package written to {path} ({path.stat().st_size // 1024} KiB)")


if __name__ == "__main__":
    main()
