#!/usr/bin/env bash
set -euo pipefail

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
