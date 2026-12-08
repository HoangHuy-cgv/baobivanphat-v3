# Wave 4 — Zero-vendor production error observability — proof summary (`measured` unless labeled)

Branch `wave/4-error-observability` onto `main` @ `3e4c3e2`
(hotfix #414 + Wave 3B #412 squash-merged; this branch adds no
business-rule change).

## What changed

- Server: `api/app.ts` `onError` now emits one structured JSON line per
  unhandled Worker/API exception (`console.error(JSON.stringify(...))`, so
  `wrangler tail` / Cloudflare Workers Logs captures every production failure
  deterministically). Shape: `level/source/timestamp/requestId/method/path/
status/name/code/message/stack`. `timestamp` defaults to `toISOString`,
  `requestId` prefers an incoming `x-request-id` (capped at 100 chars) and
  falls back to `crypto.randomUUID`. `path` uses Hono's query-stripped
  `req.path`, so query strings (phones, tokens) never reach the log.
- Client reporting: `POST /api/client-errors` (`src/modules/platform/service/
client-errors.ts`, mounted as a `public` platform route). Always answers
  `200 {"ok":true}` — malformed, empty, and wrong-shape bodies are silently
  accepted without a log line. The body is never buffered unbounded: a
  declared `Content-Length` over 8 KiB is rejected before reading, and the
  stream is cut via the repo's `readBoundedBytes` primitive (byte length, not
  string length), so a large payload cannot exhaust the Worker isolate. A
  valid report emits one sanitized server-side JSON log (`source: "client"`,
  `status: 500` so tail alerts fire) and rides the existing global mutate
  rate-limit bucket plus the same CSRF/CSP/security headers as every other
  route (no new error code, so the refusal glossary is untouched).
- Client UI: `ErrorBoundary` (outer, above `RouterProvider`) plus
  `RouteErrorElement`/`RouteErrorFallback` wired as the root route's
  `errorElement` and on every public route. A render crash now shows a
  Vietnamese fallback (`Đã xảy ra sự cố`, `Tải lại trang` button,
  `data-testid="error-fallback"`) instead of a blank page or the router's
  English dev overlay. The fallback posts one capped report
  (`reportClientError`: max 5 per page load, fail-silent, never throws,
  never `console.error`) and reloads on retry.
- Zero SaaS, zero new D1 tables, zero schema/migration changes. `money` and
  `sales` routes/services untouched.

## Why this shape

- React Router catches route render throws internally, so an outer-only
  boundary never fires (`measured`: first crash capture showed the router's
  `Unexpected Application Error!` overlay instead of our fallback). The
  `errorElement` placement is what makes the fallback real; the outer
  boundary stays as defense-in-depth for pre-router crashes.
- The endpoint returns `200` even when it drops a report: a `4xx` would make
  the reporter's own failure observable to the crashing page and risk a
  report loop, and anything `>= 500` would trip the Playwright
  `pageerror`/5xx auto-fail fixture.

## Redaction/safety guarantees (`measured` by unit tests + live log)

- `redactSecrets` masks `password/passwd/secret/*token/api-key/authorization/
cookie/set-cookie/session/phone/email` pairs (Bearer- and Basic-aware) plus
  bare `Bearer` tokens; `reportPathOf` keeps only the URL pathname.
- `truncateText` caps message 500 / stack 2000 / path 200 chars, and
  `resolveRequestId` caps an incoming `x-request-id` at 100 chars.
- The live valid report posted `password=hunter2`, `token=abc`,
  `/sales?phone=0901000001`; the captured log held `password=[redacted]`,
  `token=[redacted]`, `path: "/sales"` — no secret, no query string.
  Malformed/oversized posts emitted zero log lines.

## Tests added (all `measured` green)

- `src/modules/platform/model/error-log.test.ts` — log shape, code
  passthrough, secret redaction, truncation, client-report validation/caps.
- `src/modules/platform/service/client-errors.test.ts` — `200 {"ok":true}`
  for valid/malformed/empty/oversized/wrong-shape bodies, declared-length and
  streaming over-cap bodies rejected without buffering or logging, exactly one
  sanitized log for the valid case, route mounts with security headers.
- `src/modules/platform/views/ErrorBoundary.test.tsx` — Vietnamese fallback
  copy + testids, `reloadPage` calls the browser reload, `getDerivedStateFromError`,
  one-shot `componentDidCatch` hook, `RouteErrorFallback` markup +
  fail-silent report post, 404 route responses skipped without a report.
- `src/modules/platform/views/client-error.test.ts` — offline failure never
  throws, 5-per-load cap, empty message sends nothing.

## Static + unit gates (`measured`)

- `pnpm check` (full): green — format, comments, architecture, labels,
  refusals, features, binding types, typecheck, lint, knip, build, and the
  full unit suite (142 files / 1355 tests) all pass.
- `tsc`, `eslint`, `knip`, `check-architecture`, `check-comments`,
  `check-refusals`, `check-features`, `pnpm build`: clean.

## Runtime evidence (`measured`, isolated control-v3 server from this checkout)

- `control-v3 console /sign-in` → exit `0`, `pageErrors: []`
  (`console-home`/`console-signin` logs under
  `/home/huy/dev/artifacts/baobivanphat-v3/wave-4/`).
- `control-v3 network-log /sign-in` → exit `0`, `requests: []` (no failed or
  `>= 400` requests; the boundary and reporter are silent in normal flows).
- Live endpoint on dev server: valid → `200 {"ok":true}` + exactly one
  structured log (above); malformed + 9 KiB body → `200 {"ok":true}` + zero
  logs. Raw server log: `/home/huy/dev/artifacts/baobivanphat-v3/wave-4/
dev.log`; the structured line is also queryable via the dev server's local
  Explorer observability query API, and in production the same lines land in
  Cloudflare Workers Logs / `wrangler tail` (no D1 table involved).
- Before/after: before, a render crash left the router's English
  `Unexpected Application Error!` overlay; after, the same crash (temporary
  local-only `?wave4crash=1` throw, reverted — `git status` clean of it)
  renders the Vietnamese fallback with a working reload button.

## Artifacts (tracked, in this PR)

- `docs/proof/wave-4/SUMMARY.md` (this file)
- `docs/proof/wave-4/sign-in-snapshot-1920x1080-*.png` — normal flow,
  desktop, unchanged shell with the boundary mounted
- `docs/proof/wave-4/sign-in-snapshot-390x844-*.png` — normal flow, 390px
- `docs/proof/wave-4/-wave4crash-1-snapshot-1920x1080-*.png` — fallback, desktop
- `docs/proof/wave-4/-wave4crash-1-snapshot-390x844-*.png` — fallback, 390px
- Raw command logs (not committed): `/home/huy/dev/artifacts/baobivanphat-v3/wave-4/`
