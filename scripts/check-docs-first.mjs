// #docs-first: a diff that touches what a person sees must carry the document that owns it, so a
// change starts in docs/ and CI refuses a screen, stylesheet, or label edit whose PR adds no rule,
// design, or feature file. A local run has no base ref, so it skips and pnpm check stays usable; CI
// passes --require-base, where a missing base is a failure and never a skip.
import { spawnSync } from "node:child_process";

const CODE = [
  /^src\/modules\/[^/]+\/views\/.+/,
  /^src\/modules\/[^/]+\/entry\.tsx$/,
  /^src\/modules\/[^/]+\/public\.css$/,
  /^src\/labels\/.+/,
];
const DOC = /^docs\/(business|designs|features)\/.+/;
const AREAS = "docs/business/, docs/designs/, or docs/features/";

const args = process.argv.slice(2);
let base = null;
let required = false;
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--base") base = args[index += 1] ?? null;
  else if (args[index] === "--require-base") required = true;
  else {
    console.log(`docs-first: unknown argument ${args[index]}`);
    process.exit(1);
  }
}

if (base === null || base === "") {
  if (required) {
    console.log("docs-first: no base ref, refused because a base is required");
    process.exit(1);
  }
  console.log("docs-first: no base ref, skipped");
  process.exit(0);
}

const diff = spawnSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" });
if ((diff.status ?? 1) !== 0) {
  const detail = (diff.stderr ?? "").trim().split(/\r?\n/)[0] || `git diff exited ${diff.status}`;
  console.log(`docs-first: cannot diff ${base}...HEAD: ${detail}`);
  process.exit(1);
}

const changed = (diff.stdout ?? "").split(/\r?\n/).filter((line) => line !== "");
const code = changed.filter((file) => CODE.some((pattern) => pattern.test(file)));
const docs = changed.filter((file) => DOC.test(file));

if (code.length === 0) {
  console.log("docs-first: no screen, stylesheet, module entry, or label file changed");
  process.exit(0);
}
if (docs.length > 0) {
  console.log(`docs-first: ${code.length} screen, stylesheet, or label file(s) covered by ${docs.length} document(s)`);
  process.exit(0);
}
console.log(`docs-first: ${code.join(", ")} changed with nothing under ${AREAS}`);
process.exit(1);
