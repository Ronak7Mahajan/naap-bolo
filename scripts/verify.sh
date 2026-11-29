#!/usr/bin/env sh
# Verifies the submission rule: a clean copy starts with `docker compose up` and serves the real app on :3000.
# Usage: sh scripts/verify.sh [git-url]   (no arg = copy the current working tree)
set -eu
SRC_DIR=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
cleanup() { (cd "$TMP/repo" 2>/dev/null && docker compose down -v >/dev/null 2>&1) || true; rm -rf "$TMP"; }
trap cleanup EXIT

command -v docker >/dev/null 2>&1 || { echo "NOT VERIFIED: docker is not installed"; exit 2; }

if [ "${1:-}" ]; then
  git clone --depth 1 "$1" "$TMP/repo"
else
  mkdir -p "$TMP/repo"
  (cd "$SRC_DIR" && git ls-files -z | xargs -0 -I{} sh -c 'mkdir -p "$1/$(dirname "{}")" && cp "{}" "$1/{}"' _ "$TMP/repo")
fi
cd "$TMP/repo"
[ ! -f .env ] || { echo "FAIL: .env must not be in the repo"; exit 1; }

docker compose up -d --build

echo "Waiting for health..."
i=0
until [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q naap-bolo)")" = "healthy" ]; do
  i=$((i + 1)); [ $i -le 30 ] || { echo "FAIL: container not healthy"; docker compose logs; exit 1; }
  sleep 2
done

BODY=$(curl -fsS http://localhost:3000/)
echo "$BODY" | grep -q "Naap Bolo" || { echo "FAIL: body lacks 'Naap Bolo'"; exit 1; }
if echo "$BODY" | grep -q "Welcome to nginx"; then echo "FAIL: default nginx page"; exit 1; fi
APP=$(curl -fsS http://localhost:3000/app/)
echo "$APP" | grep -q "js/app.js" || { echo "FAIL: /app/ does not serve the app"; exit 1; }
curl -fsS -o /dev/null http://localhost:3000/app/js/app.js || { echo "FAIL: app.js not served"; exit 1; }
curl -fsS -o /dev/null http://localhost:3000/app/fonts/mukta-400.woff2 || { echo "FAIL: fonts not served"; exit 1; }
echo "PASS: http://localhost:3000 serves the Naap Bolo site and /app/ serves the app"
