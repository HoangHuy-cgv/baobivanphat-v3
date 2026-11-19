import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PR_REFERENCE = /\(#[1-9][0-9]*\)$/;

export function judge({ parents, message }) {
  const subject = (message ?? "").split("\n")[0].trim();
  if (parents.length > 1) return { ok: true, reason: `merge commit ${subject}` };
  if (PR_REFERENCE.test(subject)) return { ok: true, reason: `squash commit ${subject}` };
  return { ok: false, reason: `direct commit ${subject}` };
}

function git(args) {
  return spawnSync("git", args, { encoding: "utf8" });
}

function run() {
  const ref = process.env.BASE_MOVED_REF ?? "origin/main";
  const tip = git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  if (tip.error) {
    console.error(`main: cannot run git: ${tip.error.message}`);
    return 1;
  }
  if (tip.status !== 0 || tip.stdout.trim() === "") {
    console.log(`main: ${ref} is not here, direct-commit check skipped`);
    return 0;
  }
  const sha = tip.stdout.trim();
  const shown = git(["show", "-s", "--format=%P%x00%B", sha]);
  if (shown.status !== 0) {
    console.error(`main: git show failed for ${sha}`);
    return 1;
  }
  const separator = shown.stdout.indexOf("\x00");
  const parents = shown.stdout.slice(0, separator).trim();
  const message = shown.stdout.slice(separator + 1);
  const verdict = judge({ parents: parents === "" ? [] : parents.split(/\s+/), message });
  if (verdict.ok) {
    console.log(`main: ${sha.slice(0, 7)} reached ${ref} as a ${verdict.reason}`);
    return 0;
  }
  console.error(`main: ${sha.slice(0, 7)} is a ${verdict.reason} at the tip of ${ref}, with no pull request reference`);
  return 1;
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(run());
}
