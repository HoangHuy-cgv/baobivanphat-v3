# D1 backup-restore drill and Workers Logs alert

## Backup-restore drill (quarterly, or before any data import)

Sếp approves every normalized data file before a production D1 import. Stop and ask if a domain flow is missing from the file.

1. Export: `cf d1 export <database-id> --remote --output backup.sql` (database id from `cloudflare.config.ts`).
2. Create an ephemeral drill database: `cf d1 create baobivanphat-restore-drill`.
3. Restore: `cf d1 execute baobivanphat-restore-drill --file backup.sql`.
4. Verify: row counts per table in the drill database match the export manifest; boot the app against it and open one screen per hub.
5. Delete the drill database. Record date, exporter, restore result, and row-count comparison in the PR or ops note — never commit `backup.sql`.

Dry-run plan: `node scripts/d1-backup-drill.mjs --dry-run` prints these steps and refuses a real run.

## Workers Logs error alert

Runtime safety for this repo is pre-merge proof, not production ops. The one standing alert worth keeping:

- Cloudflare dashboard → Workers & Pages → `baobivanphat-v3` → Logs → create an alert on the error rate / 5xx responses (threshold: any sustained 5xx above the free-tier baseline for 10 minutes), notify the owner account email.
- Live tail for diagnosis: `npx wrangler tail <worker>` (the one command that still uses wrangler; see `docs/tech/stack.md` §5).

Status: alert configuration is documented here, not yet created in the Cloudflare account — creating it needs account access and is Sếp-gated. Unverified until created.
