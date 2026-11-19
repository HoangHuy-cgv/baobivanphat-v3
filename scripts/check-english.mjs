import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { stray } from "./lib/english.mjs";

const root = path.resolve(import.meta.dirname, "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });

const UI_PLACES = /^(docs\/business\/|src\/labels\/|tests\/)|\/views\/|\.test\.tsx?$/;
const TEXT = /\.(ts|tsx|mts|mjs|js|md|tsv|css|json|yml|yaml|html|sql|sh)$|^\.githooks\//;
const CODE = /\.(ts|tsx|mts|mjs|js)$/;

const failures = [];
for (const file of git("ls-files").split("\n").filter((file) => TEXT.test(file) && !UI_PLACES.test(file))) {
  readFileSync(path.join(root, file), "utf8").split(/\r?\n/).forEach((line, index) => {
    if (stray(line, CODE.test(file)) !== null) failures.push(`${file}:${index + 1}: ${line.trim().slice(0, 120)}`);
  });
}

const base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : "origin/main";
let range = "";
try {
  range = `${git("merge-base", "HEAD", base).trim()}..HEAD`;
} catch {
  console.log(`english: no ${base}, commit messages not checked`);
}
if (range !== "") {
  for (const commit of git("log", "--format=%H%x00%B%x01", range).split("\x01").filter((entry) => entry.trim() !== "")) {
    const [sha, message] = commit.trim().split("\x00");
    for (const line of (message ?? "").split("\n")) {
      if (stray(line) !== null) failures.push(`commit ${sha.slice(0, 7)}: ${line.trim().slice(0, 120)}`);
    }
  }
}

if (failures.length > 0) {
  console.error(`english: ${failures.length} line(s) hold Vietnamese outside a glossary label, a quoted string, or a UI place`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`english: 0 stray Vietnamese lines${range === "" ? "" : ` (files and commits ${range})`}`);
