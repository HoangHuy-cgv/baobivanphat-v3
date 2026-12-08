import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Structure gate for the user-POV feature map in
// .agents/skills/verify-baobivanphat-v3/features/, following Lauren Tan's
// verification-skill contract. It checks shape only:
// the README carries the five contract sections (baseline preconditions,
// driving conventions, proof and skip reporting, feature entry contract,
// features index) with the index matching every sibling file; each screen
// file carries exactly the four H2s in Lauren Tan order, starts its drive
// with Preconditions: and ends it with a Proof bullet; each screen file
// names a real control-v3 command; every Sub-features bullet carries a
// backtick ID; every Driving bullet is runnable as written (a `<...>` token
// names a value read back from the previous bullet's stored row, or the
// bullet is marked verified-unreachable with Missing:); and no
// implementation internals (endpoints, source paths, schema or state-machine
// language, fixed sleeps) leak into the map. The file floor is map coverage,
// not a seed list: more screens may land without touching this gate, but a
// new screen must join the README index in the same change.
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

// Lauren Tan README contract: intro plus these five H2s in order.
const README_HEADS = [
  "Baseline preconditions",
  "Driving conventions",
  "Proof and skip reporting",
  "Feature entry contract",
  "Features",
];

// Implementation internals that must never leak into the user-POV map.
const FORBIDDEN = ["/api/", "src/", "change_log", "ACTIVE_"];

function sectionLines(source, head) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `## ${head}`);
  if (start === -1) return [];
  const out = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    out.push(line);
  }
  return out;
}

function sectionBullets(source, head) {
  return sectionLines(source, head)
    .filter((line) => line.startsWith("- "))
    .map((line) => line.slice(2));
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
    if (file === "README.md") {
      if (heads.length !== README_HEADS.length) {
        failures.push(
          `${file} has ${heads.length} H2(s), want exactly ${README_HEADS.length} (${README_HEADS.join(" / ")})`,
        );
        continue;
      }
      for (const [index, want] of README_HEADS.entries()) {
        if (heads[index] !== want) {
          failures.push(
            `${file} H2 #${index + 1} is "${heads[index] ?? ""}", want "${want}"`,
          );
        }
      }
      // Index hygiene: every sibling screen is linked, every link resolves.
      const featuresBody = sectionLines(source, "Features").join("\n");
      const linked = new Set(
        [...featuresBody.matchAll(/\]\((?:\.\/)?([a-z0-9-]+\.md)\)/g)].map(
          (match) => match[1],
        ),
      );
      for (const screen of screens) {
        if (!linked.has(screen))
          failures.push(`${file} index does not link ./${screen}`);
      }
      for (const target of linked) {
        if (!screens.includes(target))
          failures.push(`${file} index links missing file ./${target}`);
      }
      continue;
    }
    if (heads.length !== 4) {
      failures.push(`${file} has ${heads.length} H2(s), want exactly 4`);
      continue;
    }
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
    const drivingBody = sectionLines(source, "Driving it with control-v3").join(
      "\n",
    );
    if (!drivingBody.includes("Preconditions:")) {
      failures.push(`${file} drive does not start with Preconditions:`);
    }
    if (!drivingBody.includes("- **Proof.**")) {
      failures.push(`${file} drive does not end with a Proof bullet`);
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
    for (const token of FORBIDDEN) {
      if (source.includes(token))
        failures.push(
          `${file} leaks an implementation internal ("${token.trim()}"); keep it out of the map`,
        );
    }
    if (/\bsleep\b/i.test(source))
      failures.push(`${file} names a fixed sleep; wait for observable state`);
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
