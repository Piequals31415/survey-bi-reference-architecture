#!/usr/bin/env sh
# Checks the zone privilege matrix against the running postgres container.
# Usage: infra/postgres/test-privileges.sh   (after `docker compose up -d`)
set -eu

cd "$(dirname "$0")/../.."

docker compose exec -T postgres sh -c \
  'psql --no-psqlrc --quiet -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f -' \
  < infra/postgres/tests/privileges.sql
