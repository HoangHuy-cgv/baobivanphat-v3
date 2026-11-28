#!/usr/bin/env bash
set -euo pipefail

if command -v corepack >/dev/null 2>&1; then
  corepack enable
  corepack prepare pnpm@12.16.1 --activate
else
  npm install -g pnpm@12.16.1
fi

pnpm install --frozen-lockfile
# Deploy gate: a push to main must never deploy a tree that fails the repo gate.
# Cloudflare Builds has no earlier check hook, so this is the last point before
# the D1 bookmark and the deploy. It is a production gate, not an agent re-run.
pnpm check
node scripts/cloudflare/d1-bookmark.mjs
node scripts/d1-migrate-production.mjs
pnpm exec cf build
