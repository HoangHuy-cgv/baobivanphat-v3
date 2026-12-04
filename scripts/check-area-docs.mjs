import { execFileSync } from "node:child_process";

const AREAS = [
  { root: "src/modules/", instruction: "src/modules/AGENTS.md", exclude: [] },
  { root: "docs/", instruction: "docs/AGENTS.md", exclude: ["docs/proof/"] },
];

export function checkAreaDocs(changedFiles) {
  const changed = [...new Set(changedFiles.map((file) => String(file).replace(/^\.\//, "")))];
  const failures = [];
  for (const area of AREAS) {
    const touched = changed.filter(
      (file) =>
        file.startsWith(area.root) &&
        file !== area.instruction &&
        !area.exclude.some((prefix) => file.startsWith(prefix)),
    );
    if (touched.length > 0 && !changed.includes(area.instruction)) {
      failures.push(
        `area ${area.root} changed (${touched.join(", ")}) without updating ${area.instruction}`,
      );
    }
  }
  return failures;
}

function git(args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

function changedFromGit() {
  let base = process.env.PR_BASE_SHA ?? "";
  if (base === "") {
    git(["fetch", "--no-tags", "--depth=1", "origin", "main"]);
    base = git(["merge-base", "HEAD", "origin/main"]);
  } else {
    git(["fetch", "--no-tags", "--depth=1", "origin", base]);
  }
  if (base === "") return [];
  return git(["diff", "--name-only", base, "HEAD"])
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

const files = process.argv.slice(2);
const changed = files.length > 0 ? files : changedFromGit();
const failures = checkAreaDocs(changed);
if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::${failure}`);
  process.exit(1);
}
console.log(`area docs OK (${changed.length} changed files)`);
