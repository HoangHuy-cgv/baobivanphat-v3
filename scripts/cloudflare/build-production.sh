#!/usr/bin/env bash
set -euo pipefail

# TEMPORARY PROBE — verifies the Workers Builds failure path end to end.
# Removed by the revert PR that follows. It runs before any install, D1 work,
# or deploy, so a failing probe leaves production untouched.
echo "probe: intentional build failure to verify the Cloudflare failure path" >&2
echo "error: INTENTIONAL_BUILD_FAILURE_PROBE" >&2
exit 1

if command -v corepack >/dev/null 2>&1; then
  corepack enable
  corepack prepare pnpm@12.16.1 --activate
else
  npm install -g pnpm@12.16.1
fi

pnpm install --frozen-lockfile
node scripts/cloudflare/d1-bookmark.mjs
node scripts/d1-migrate-production.mjs
pnpm exec cf build
