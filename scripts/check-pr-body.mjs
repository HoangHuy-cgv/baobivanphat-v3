import { readFileSync } from "node:fs";
import { stray } from "./lib/english.mjs";

export const HEADINGS = ["Target", "Verification", "Evidence"];

const body = process.argv[2] ? readFileSync(process.argv[2], "utf8") : (process.env.PR_BODY ?? "");
const sections = new Map();
let current = null;
for (const line of body.split(/\r?\n/)) {
  const heading = /^##\s+([A-Za-z]+)/.exec(line);
  if (heading) {
    current = heading[1];
    sections.set(current, "");
  } else if (current !== null) {
    sections.set(current, sections.get(current) + line.trim());
  }
}
const title = process.env.PR_TITLE;
if (title !== undefined && stray(title) !== null) {
  console.error(`pr-body: the title becomes the squash commit on main and must be English: ${title}`);
  process.exit(1);
}
const missing = HEADINGS.filter((name) => !(sections.get(name) ?? "").replace(/<!--[\s\S]*?-->/g, "").trim());
if (missing.length > 0) {
  console.error(`pr-body: missing or empty ${missing.map((name) => `## ${name}`).join(", ")} (see .github/pull_request_template.md)`);
  process.exit(1);
}
const requestedValues = body
  .split(/\r?\n/)
  .filter((line) => /^Requested-by:/i.test(line.trim()))
  .map((line) => line.replace(/^Requested-by:\s*/i, "").replace(/<!--[\s\S]*?-->/g, "").trim());
const requested = requestedValues.find(
  (value) => value !== "" && !/^(?:<.*>|todo|tbd|none|unknown|n\/a|-)$/i.test(value),
);
if (!requested) {
  console.error("pr-body: add a `Requested-by: <name or @handle>` line naming who asked for this change");
  process.exit(1);
}
const hostPath = /(\/home\/|\/Users\/|[A-Za-z]:\\|\.openmausbot\/workspaces\/)/.exec(sections.get("Evidence") ?? "");
if (hostPath !== null) {
  console.error("pr-body: ## Evidence names a host-local path; use the CI artifact name or a repo-relative path");
  process.exit(1);
}
console.log(`pr-body: ${title === undefined ? "title not given (PR_TITLE unset)" : "English title"}, Requested-by ${requested}, ${HEADINGS.map((name) => `## ${name}`).join(", ")} present`);
