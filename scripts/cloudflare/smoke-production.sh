#!/usr/bin/env bash
set -euo pipefail

for attempt in 1 2 3 4 5; do
  ui=$(curl -sS -o /dev/null -w "%{http_code}" https://app.vanphat.io.vn/sign-in || echo 000)
  api=$(curl -sS -o /dev/null -w "%{http_code}" https://app.vanphat.io.vn/api/access/me || echo 000)
  echo "attempt=$attempt ui=$ui api=$api"
  if [ "$ui" = "200" ] && [ "$api" = "401" ]; then
    exit 0
  fi
  sleep 3
done

echo "production smoke check failed (expected ui=200 api=401)" >&2
exit 1
