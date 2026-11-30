"""Command line entry point: ``simulate <config.yaml> --out <dir>``."""

from __future__ import annotations

import argparse

from simulator.config import SimulationConfig
from simulator.generate import simulate


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Generate a synthetic tenant.")
    parser.add_argument("config", help="path to the YAML configuration")
    parser.add_argument("--out", required=True, help="output directory")
    parser.add_argument("--seed", type=int, help="override the seed from the configuration")
    args = parser.parse_args(argv)

    cfg = SimulationConfig.from_yaml(args.config)
    if args.seed is not None:
        cfg = SimulationConfig.from_dict({**cfg.to_dict(), "seed": args.seed})
    tenant = simulate(cfg)
    root = tenant.write(args.out)
    truth = tenant.ground_truth["satisfaction"]
    n_resp = int(truth["responded"].sum())
    n_inv = int(truth["invited"].sum())
    print(f"{cfg.tenant}: {n_inv} invitations, {n_resp} responses -> {root}")


if __name__ == "__main__":
    main()
