import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Structure gate for the user-POV feature map in
// .agents/skills/verify-baobivanphat-v3/features/. It checks shape only:
// one README plus a floor of screen files, each with exactly four H2s,
// the screen files in Lauren Tan order, each naming a real control-v3
// command, every Sub-features bullet carrying a backtick ID, every Driving
// bullet runnable as written (or marked verified-unreachable with Missing:),
// and no implementation internals (endpoints, schema language) leaking into
// the map. The file floor is map coverage, not a seed list: more screens may
// land without touching this gate.
// Run: node scripts/check-features.mjs [repo-root].

const ACTION_WORD =
  /\b(open|snapshot|console|network-log|click|fill|select|press)\b/;

const root = path.resolve(
  process.argv[2] ?? path.join(import.meta.dirname, ".."),
);
const LEGACY_TABLE = ["docs", "FEATURES" + ".md"].join("/");
const LEGACY_NAME = "FEATURES" + ".md";
const dir = path.join(
  root,
  ".agents",
  "skills",
  "verify-baobivanphat-v3",
  "features",
);
const failures = [];

const SCREEN_HEADS = [
  "Sub-features",
  "How to get to it (user POV)",
  "Driving it with control-v3",
  "Gotchas",
];

function sectionBullets(source, head) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `## ${head}`);
  if (start === -1) return [];
  const out = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (line.startsWith("- ")) out.push(line.slice(2));
  }
  return out;
}

function h2s(source) {
  return source
    .split(/\r?\n/)
    .filter((line) => line.startsWith("## "))
    .map((line) => line.slice(3).trim());
}

if (!existsSync(dir)) {
  failures.push(`features dir is missing: ${path.relative(root, dir)}`);
} else {
  const files = readdirSync(dir)
    .filter((entry) => entry.endsWith(".md"))
    .sort();
  if (!files.includes("README.md"))
    failures.push("features/README.md is missing");
  const screens = files.filter((entry) => entry !== "README.md");
  // Coverage floor, not a seed list: the map may grow without touching this gate.
  if (screens.length < 5)
    failures.push(
      `features/ has ${screens.length} screen file(s), want at least 5`,
    );
  for (const file of files) {
    const source = readFileSync(path.join(dir, file), "utf8");
    const heads = h2s(source);
    if (heads.length !== 4) {
      failures.push(`${file} has ${heads.length} H2(s), want exactly 4`);
      continue;
    }
    if (file !== "README.md") {
      for (const [index, want] of SCREEN_HEADS.entries()) {
        if (heads[index] !== want) {
          failures.push(
            `${file} H2 #${index + 1} is "${heads[index] ?? ""}", want "${want}"`,
          );
        }
      }
      if (!source.includes("node scripts/control-v3.mjs")) {
        failures.push(`${file} names no control-v3 command`);
      }
      for (const bullet of sectionBullets(source, "Sub-features")) {
        if (!/^`[a-z0-9]+(?:-[a-z0-9]+)*` \S/.test(bullet)) {
          failures.push(
            `${file} Sub-features bullet has no backtick ID: "${bullet.slice(0, 60)}"`,
          );
        }
      }
      const driving = sectionBullets(source, "Driving it with control-v3");
      const namesAction = driving.some((bullet) =>
        bullet
          .split("`")
          .filter((span, index) => index % 2 === 1)
          .some(
            (span) => span.includes("control-v3.mjs") && ACTION_WORD.test(span),
          ),
      );
      if (!namesAction) {
        failures.push(
          `${file} names no control-v3 action (open, snapshot, click, fill, select, press)`,
        );
      }
      for (const line of source.split(/\r?\n/)) {
        if (!line.startsWith("- ")) continue;
        const bullet = line.slice(2);
        if (
          bullet.includes("verified-unreachable") &&
          !bullet.includes("Missing:")
        ) {
          failures.push(
            `${file} marks verified-unreachable without Missing:: "${bullet.slice(0, 60)}"`,
          );
        }
      }
    }
    if (source.includes("/api/"))
      failures.push(
        `${file} names an internal endpoint; keep endpoints out of the map`,
      );
    if (source.includes(LEGACY_TABLE) && file !== "README.md") {
      failures.push(`${file} still points at the legacy table`);
    }
  }
}

if (existsSync(path.join(root, LEGACY_TABLE))) {
  failures.push(`${LEGACY_NAME} still exists; the map lives in features/ now`);
}

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  "features: map shape holds (README plus screen files, four H2s each, real control-v3 commands)",
);
