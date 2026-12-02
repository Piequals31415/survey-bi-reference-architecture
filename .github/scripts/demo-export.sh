#!/usr/bin/env bash
# Runs the demo export (#18) if the `demo-export` command exists; otherwise the web build
# falls back to the example data package in contracts/demo-data/example.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
out="$root/apps/web/public/data"

if ! grep -rqsE '^\s*demo-export\s*=' "$root"/services/methods/packages/*/pyproject.toml; then
  echo "demo-export not available yet – using example data."
  exit 0
fi

(cd "$root/services/methods" && uv run demo-export --out "$out")
if [[ -f "$out/demo-data.json" && -n "${GITHUB_ENV:-}" ]]; then
  echo "DEMO_DATA_PATH=$out/demo-data.json" >> "$GITHUB_ENV"
fi
