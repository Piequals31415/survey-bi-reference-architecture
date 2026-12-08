#!/usr/bin/env bash
# Exports the executed notebook as static HTML for the web app (served via GitHub Pages).
# nbconvert is added for this call only; pyproject.toml and uv.lock stay untouched.
set -euo pipefail
cd "$(dirname "$0")/.."

name=warum-naiver-join-scheitert
out=apps/web/public/notebooks

uv run --locked --project services/methods --with nbconvert \
  jupyter nbconvert --to html --output-dir "$out" "notebooks/$name.ipynb"

# Repository-relative links would 404 on Pages; require.js is loaded from a CDN but unused.
sed -i \
  -e 's#href="\.\./docs/#href="https://github.com/Piequals31415/survey-bi-reference-architecture/blob/main/docs/#g' \
  -e 's#<script src="https://cdnjs[^"]*/require\.min\.js"></script>##' \
  "$out/$name.html"
