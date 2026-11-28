# Cloudflare Workers Builds handoff

Status: prepared, **not connected**. GitHub Actions still owns `deploy`. Do not
connect Workers Builds until this handoff is complete and the preview build
passes; do not run two deployers.

## 1. What the operator does

### 1.1 Create the API token (Cloudflare dashboard)

Go to **My Profile → API Tokens → Create Token → Create Custom Token**.

Required permissions:

| Scope | Permission |
| :--- | :--- |
| Account | Workers Scripts:Edit |
| Account | D1:Edit |
| Account | Workers R2 Storage:Edit |
| Account | Account Settings:Read |
| Zone (`vanphat.io.vn`) | Workers Routes:Edit |
| User | User Details:Read |
| User | Memberships:Read |

Account resources: the Cloudflare account that owns `baobivanphat-v3`.
Zone resources: `vanphat.io.vn` (or all zones).
TTL: one year or no expiry. Store it in the Vault; never paste it in chat.

Why: Workers Builds creates an automatic token with Workers Scripts, KV, R2,
Workers Routes, and User read. **It does not include D1**, and
`scripts/cloudflare/d1-bookmark.mjs` plus `scripts/d1-migrate-production.mjs`
need D1. Select this custom token in the Build settings.

### 1.2 Connect the repository

Workers & Pages → `baobivanphat-v3` → Settings → Builds → Connect.

- Git provider: GitHub
- Repository: `HoangHuy-cgv/baobivanphat-v3` (private; authorize the Cloudflare
  GitHub app for this repository)
- Branch: `main`
- Root directory: `/`

### 1.3 Build variables and secrets

Add under Settings → Build → Build variables and secrets:

| Name | Type | Value |
| :--- | :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | Secret | the custom token from 1.1 |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | the account ID |
| `BETTER_AUTH_SECRET` | Secret | the existing production value from the Vault |
| `NODE_VERSION` | Variable | `22.18` (repo engines: `>=22.18`) |

`packageManager` is `pnpm@12.16.1`; the build scripts use corepack.

### 1.4 Build settings

**Test phase (no D1, no active deploy):**

- Build command: `bash scripts/cloudflare/build-preview.sh`
- Deploy command: `pnpm exec cf versions upload`
- Preview builds: **off**

**Production phase (after the test build passes):**

- Build command: `bash scripts/cloudflare/build-production.sh`
- Deploy command: `bash scripts/cloudflare/deploy-production.sh`

The production build runs, in order: bookmark D1, apply D1 migrations, build,
deploy, smoke. If the bookmark or migration fails, no deploy happens.

### 1.5 Build watch paths

Include:

```text
src/*, api/*, app/*, public/*, drizzle/*, package.json, pnpm-lock.yaml, cloudflare.config.ts, wrangler*, scripts/*
```

Exclude:

```text
docs/*, .github/*, *.md, *.test.ts
```

This skips docs, CI, and unit-test-only pushes. Preview builds stay off.

## 2. Cutover sequence

1. Merge the scripts PR. It is inert while Workers Builds is disconnected.
2. Operator completes 1.1–1.5 with the **test** commands.
3. Push a harmless app-path commit or use a Deploy Hook; verify the version
   build succeeds in Cloudflare build history.
4. Switch to the **production** commands. Trigger one production build with a
   Cloudflare Deploy Hook. Verify:
   - D1 bookmark is printed in the build log;
   - migrations apply or report none;
   - `cf deploy` succeeds;
   - smoke check reports `ui=200 api=401`;
   - a Workers Builds check run appears on the commit.
5. Open the cutover PR that removes the GitHub `deploy` job and the
   `scope.deploy` branch from `.github/workflows/check.yml`. Keep the PR
   `deploy-preview` dry-run.
6. After the cutover merge, the push main triggers Workers Builds only.
7. Update `vps-local.md` and the bot's deploy-status path.

## 3. Rollback

- Cloudflare: Version History → roll back to the previous deployment.
- D1: `cf d1 time-travel restore <database-id> --bookmark <bookmark>` using the
  bookmark from `.audit/d1-bookmark.txt` / the build log.
- If Workers Builds fails before cutover, do nothing; GitHub still deploys.
- If it fails after cutover, re-enable the GitHub `deploy` job from git history
  and disable the Workers Builds production deploy.

## 4. Limits

Cloudflare Workers Builds Free: 3,000 build minutes/month, 1 concurrent build,
20-minute timeout, 2 vCPU / 8 GB / 20 GB, 90-day logs. The production build is
expected at 3–5 minutes; 60 builds ≈ 180–300 minutes.

## 5. Bot visibility

Workers Builds posts a GitHub check run. `openbot-event.yml` already wakes
OpenBot on failed `check_run`s. The check run links to Cloudflare build history;
`gh run view` cannot read those logs. Add a Cloudflare build-log/status path
(API token in the Vault) before relying on Dev to fix a failed Cloudflare build
unattended.
