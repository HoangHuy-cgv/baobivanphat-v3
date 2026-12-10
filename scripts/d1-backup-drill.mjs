import path from "node:path";

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(
    "usage: node scripts/d1-backup-drill.mjs --dry-run [--database <id>]",
  );
  process.exit(0);
}
if (!args.includes("--dry-run")) {
  console.error(
    "refusing to run a real export/restore without --dry-run; see docs/tech/backup-restore.md",
  );
  process.exit(2);
}
const dbIdx = args.indexOf("--database");
const db =
  dbIdx >= 0 && args[dbIdx + 1]
    ? args[dbIdx + 1]
    : "<database-id from cloudflare.config.ts>";
console.log(
  JSON.stringify(
    {
      mode: "dry-run",
      database: db,
      steps: [
        `cf d1 export ${db} --remote --output backup.sql`,
        "cf d1 create baobivanphat-restore-drill (ephemeral)",
        "cf d1 execute baobivanphat-restore-drill --file backup.sql",
        "compare row counts per table against the export manifest",
        "delete the drill database",
      ],
      note: "Sếp approves every normalized data file before any production D1 import.",
    },
    null,
    2,
  ),
);
export default path.resolve(import.meta.dirname, "..");
