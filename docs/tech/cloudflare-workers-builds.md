# Cloudflare Workers Builds handoff

Status: **live**. Cloudflare Workers Builds owns the production deploy, and it is
the only deployer: the GitHub `deploy` job was removed from
`.github/workflows/check.yml` on 2026-11-28 (it had been disabled with
`if: false` in PR #199). Do not add a second deployer without disabling the
Workers Builds production trigger.

The operator steps below are kept as the record of how the connection was made.
The build now runs the production commands, with caching on and the API token
selected in the Build settings instead of copied into a build secret.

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

Token rule: one token covers one account scope plus only the permissions for
that one job; never use an All-accounts token.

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
| `CLOUDFLARE_ACCOUNT_ID` | Variable | the account ID |
| `BETTER_AUTH_SECRET` | Secret | the production value from the Vault |
| `GITHUB_READ_TOKEN` | Secret | a GitHub fine-grained PAT with read access to this repository (used only by the `deploy gate` step to skip the duplicate `pnpm check` when the PR head is green; without it every build runs the full check) |
| `NODE_VERSION` | Variable | `24` (the repo needs `>=22.18`; 24 is the build-image default) |

Select the `Workers Builds - 2026-11-30 09:26` token in **Settings → Build → API token** (source: Vault `CLOUDFLARE_API_TOKEN`). Do not also
copy it into a build secret, and never paste a token value into the repo: the Build settings selection is the single source of truth.

`packageManager` is `pnpm@12.16.1`; the build scripts use corepack.

### 1.4 Build settings

**Live (production):**

- Build command: `bash scripts/cloudflare/build-production.sh`
- Deploy command: `bash scripts/cloudflare/deploy-production.sh`
- Preview builds: **off**
- Build caching: **on**
- Build token: `Workers Builds - 2026-11-30 09:26` (selected in **Settings → Build → API token**; source: Vault `CLOUDFLARE_API_TOKEN`; never paste the token value into the repo)

The production build runs, in order: verify the tree with `pnpm check`,
bookmark D1, apply D1 migrations, build, deploy, smoke. If the gate, the bookmark
or a migration fails, no deploy happens. The gate costs about a minute of
Cloudflare build minutes; that is the price of closing the direct-push path,
where Cloudflare starts before the GitHub policy job can fail.

The former test phase used `build-preview.sh` and `pnpm exec cf versions upload`
before the production trigger was enabled; it is no longer the live path.

### 1.5 Build watch paths

Include:

```text
src/*, api/*, app/*, public/*, drizzle/*, package.json, pnpm-lock.yaml, cloudflare.config.ts, wrangler*, scripts/*
```

Exclude:

```text
docs/*, .github/*, *.md, **/*.test.ts, **/*.spec.ts
```

This skips docs, CI, and unit-test-only pushes. Preview builds stay off.

## 2. Cutover record

Cutover completed 2026-11-28: steps 1–6 below are done; step 7 remains. The
first live build used the then-selected build token, printed the D1 bookmark, deployed, and passed
smoke (`ui=200 api=401`). One production build needed a one-time `cf` CLI
bypass because the settings edit had set `last_deployed_from=api`; after that
deploy, `last_deployed_from=cf_cli` and normal builds pass.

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
5. Remove the GitHub `deploy` job and the `scope.deploy` / `deploy-preview`
   outputs from `.github/workflows/check.yml`. **Done 2026-11-28**, together with
   the `Dry-run the production deploy` step, which had no token to use.
6. After the cutover merge, the push main triggers Workers Builds only.
7. **Done.** The old bot-state paths named here (`Shared/knowledge/host.md`,
   Bin's memory, the deploy-status skill in the agent library) are stale and no
   longer referenced. Host facts and paths now live in the VPS runbook
   (`/srv/dev/ops/runbook.md`); the deploy verdict comes from the
   `"Workers Builds: baobivanphat-v3"` check run on the commit.

## 3. Rollback

- Cloudflare: Version History → roll back to the previous deployment.
- D1: `cf d1 time-travel restore <database-id> --bookmark <bookmark>` using the
  bookmark from `.audit/d1-bookmark.txt` / the build log.
- There is no backup deployer on GitHub; if Workers Builds fails, rollback is revert plus restoring the secret from the Vault (see below).
- If it fails after cutover, restore the `deploy` job from git history (any commit
  before 2026-11-28), re-add the `CLOUDFLARE_API_TOKEN` repository secret from the
  Vault, and disable the Workers Builds production trigger. The job is no longer in
  the current workflow, so this is a revert plus one secret, not a one-line flip.

## 4. Limits

Cloudflare Workers Builds Free: 3,000 build minutes/month, 1 concurrent build,
20-minute timeout, 2 vCPU / 8 GB / 20 GB, 90-day logs. The production build is
expected at 3–5 minutes; 60 builds ≈ 180–300 minutes.

## 5. Bot visibility

Workers Builds posts a GitHub check run. A failed `"Workers Builds: baobivanphat-v3"`
check run now wakes OpenBot through `openbot-event.yml` (`check_run` completed +
`failure`), which posts the commit, the run link, and the build summary to the
deploy-failed routine. The check run links to Cloudflare build history;
`gh run view` cannot read those logs. Reading full Cloudflare build logs still
requires a Cloudflare API token (API token in the Vault) before relying on Dev
to fix a failed Cloudflare build unattended.
