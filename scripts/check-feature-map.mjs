import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const mapDir = path.join(root, "docs/features");
const indexFile = path.join(mapDir, "README.md");

const failures = [];
const index = readFileSync(indexFile, "utf8");
const entries = [...index.matchAll(/\]\(\.\/([^)]+\.md)\)/g)].map((match) => match[1]);

if (entries.length === 0) {
  failures.push("docs/features/README.md lists no feature files");
}

const contract = [
  "sub-features",
  "how to get to it (user pov)",
  "driving it with playwright & control-v3",
  "gotchas",
];

const specs = readdirSync(path.join(root, "tests/e2e")).filter((name) => name.endsWith(".spec.ts"));
const claimed = new Map();

for (const entry of entries) {
  const file = path.join(mapDir, entry);
  if (!existsSync(file)) {
    failures.push(`docs/features/README.md lists ${entry}, which does not exist`);
    continue;
  }

  const body = readFileSync(file, "utf8");
  const headings = [...body.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim().toLowerCase());
  const missing = contract.filter((heading) => !headings.includes(heading));
  if (missing.length > 0) {
    failures.push(`docs/features/${entry} lacks contract headings: ${missing.join(", ")}`);
  }

  const named = [...new Set([...body.matchAll(/tests\/e2e\/([\w.-]+\.spec\.ts)/g)].map((m) => m[1]))];
  if (named.length === 0) {
    failures.push(`docs/features/${entry} names no spec file`);
  }
  for (const spec of named) {
    if (!specs.includes(spec)) {
      failures.push(`docs/features/${entry} names tests/e2e/${spec}, which does not exist`);
      continue;
    }
    if (!claimed.has(spec)) claimed.set(spec, []);
    claimed.get(spec).push(entry);
  }
}

for (const spec of specs) {
  if (!claimed.has(spec)) {
    failures.push(`tests/e2e/${spec} is not named by any feature file`);
  }
}

if (failures.length > 0) {
  console.error(`feature map: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`feature map: ${entries.length} features, ${specs.length} specs, all named`);
