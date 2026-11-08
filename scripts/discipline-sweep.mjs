#!/usr/bin/env node
import { access, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const ROOT = "src/modules";
const CODE = /\.(ts|tsx)$/;

const isModel = (path) => path.includes("/model/");
const isService = (path) => path.includes("/service/");
const isView = (path) => path.includes("/views/");

const RULES = [
  {
    id: "cast-json",
    why: "a JSON body is asserted to a type instead of parsed at the boundary",
    fix: "Read the body through readJson(response, decoder) or a module decode.ts; a wrong shape must refuse, not be asserted.",
    pattern: /\.json\s*\([^)]*\)[^;]*\bas\s+[A-Za-z_{]/,
  },
  {
    id: "cast-d1-row",
    why: "a D1 row field is asserted into a domain type instead of parsed",
    fix: "Decode the row with a parser in model/ (oneOf, count from platform/model/decode.ts) before service/ uses it.",
    pattern: /\w+:\s*row\.\w+\s+as\s+/,
  },
  {
    id: "cast-never",
    why: "`as never` silences the compiler for a value the caller must narrow",
    fix: "Narrow with the check the caller already needs (if (!bundle) return refuse(...)); never hand it a value typed never.",
    pattern: /\bas never\b/,
  },
  {
    id: "cast-double",
    why: "`as unknown as` erases the type entirely",
    fix: "Fix the type or add the missing decoder; the double cast hides a mismatch the compiler was reporting.",
    pattern: /as unknown as/,
  },
  {
    id: "cast-string",
    why: "a naked `as string` bypasses the checker",
    fix: "Return the narrowed type from the parser; `as string` throws away the guard the boundary just applied.",
    pattern: /\bas\s+string\b/,
    scope: isService,
  },
  {
    id: "mask-empty-on-error",
    why: "an HTTP failure is collapsed into an empty result instead of surfaced",
    fix: "Return a discriminated failure or throw, so the screen can render an error; [] turns an outage into an empty list.",
    pattern: /if\s*\(\s*!response\.ok\s*\)\s*return\s*\[\]/,
  },
  {
    id: "model-loose-status",
    why: "a lifecycle status is modelled as a loose string",
    fix: "Model it as a literal union (const STATUSES = [...] as const) and parse DB reads with oneOf(STATUSES).",
    pattern: /\bstatus\s*:\s*string\b/,
    scope: isModel,
  },
  {
    id: "model-loose-entity",
    why: "an audit entity is modelled as a loose string",
    fix: "Give the entity list one home (const ENTITIES = [...] as const) and parse reads with oneOf(ENTITIES).",
    pattern: /\bentity\s*:\s*string\b/,
    scope: isModel,
  },
  {
    id: "model-loose-prefix",
    why: "a validated code prefix is widened back to a loose string",
    fix: "Keep the narrowed prefix from resolveSeries (its discriminated union); a loose string re-admits an invalid code.",
    pattern: /\bprefix\s*:\s*string\b/,
    scope: isModel,
  },
  {
    id: "model-imports-ui-barrel",
    why: "model/ reached the platform barrel, which drags React and CSS into worker and Playwright import chains",
    fix: "Import codecs from the owning module's model/ or views/decode.ts; platform/public.ts re-exports .tsx and kit.css.",
    pattern: /public\.ts"|\.tsx"/,
    scope: isModel,
  },
  {
    id: "cast-unknown",
    why: "`as unknown` erases a value's type where a parse belongs",
    fix: "Parse at the boundary and let the type flow; `as unknown` deletes the only check between the wire and the domain.",
    pattern: /\bas unknown\b/,
  },
  {
    id: "view-nullish-money",
    why: "a view manufactures a zero where the domain says the field must exist",
    fix: "Make the field required if the domain requires it, or render an explicit empty state; never default a domain number.",
    pattern: /\?\?\s*0\b/,
    scope: isView,
  },
];

const HELP = `discipline-sweep: mechanical discipline gate for src/modules

Usage
  pnpm sweep
  node scripts/discipline-sweep.mjs [options]

Options
  -h, --help    show this help and the rule list
  --no-color    disable ANSI colour (NO_COLOR and FORCE_COLOR=0 also work)

Exit codes
  0  no violations
  1  violations found; every rule prints why it fired and how to fix it
  2  bad usage, or src/modules is missing (run from the repository root)

Rules
${RULES.map((rule) => `  ${rule.id}\n    ${rule.why}`).join("\n")}

Every rule states its fix next to the finding. The sweep is a gate, not a
proof: it matches text patterns, so a missing parse call or a wrong
abstraction passes it.`;

function parseArgs(argv) {
  const options = { help: false, color: undefined };
  for (const arg of argv) {
    if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--no-color") options.color = false;
    else return { error: arg };
  }
  return options;
}

function colourEnabled(override) {
  if (override === false) return false;
  if (process.env.FORCE_COLOR === "1") return true;
  if (process.env.NO_COLOR) return false;
  if (process.env.FORCE_COLOR === "0") return false;
  return Boolean(process.stdout.isTTY);
}

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name).replaceAll("\\", "/");
    if (entry.isDirectory()) found.push(...(await walk(path)));
    else if (CODE.test(entry.name) && !entry.name.endsWith(".test.ts")) found.push(path);
  }
  return found;
}

const options = parseArgs(process.argv.slice(2));
if (options.error) {
  console.error(`discipline-sweep: unknown argument "${options.error}"`);
  console.error('Try "node scripts/discipline-sweep.mjs --help".');
  process.exit(2);
}
if (options.help) {
  console.log(HELP);
  process.exit(0);
}

try {
  await access(ROOT);
} catch {
  console.error(`discipline-sweep: ${ROOT}/ not found. Run from the repository root.`);
  process.exit(2);
}

const on = colourEnabled(options.color);
const paint = (code) => (text) => (on ? `\u001b[${code}m${text}\u001b[0m` : text);
const bold = paint(1);
const dim = paint(2);
const red = paint(31);
const green = paint(32);
const yellow = paint(33);

const paths = await walk(ROOT);
const findings = [];
for (const path of paths) {
  const lines = (await readFile(path, "utf8")).split(/\r?\n/);
  for (const rule of RULES) {
    if (rule.scope !== undefined && !rule.scope(path)) continue;
    lines.forEach((text, index) => {
      if (rule.pattern.test(text)) {
        findings.push({ rule: rule.id, path, line: index + 1, text: text.trim() });
      }
    });
  }
}

const scope = `${RULES.length} rules, ${paths.length} files`;
if (findings.length === 0) {
  console.log(`discipline-sweep  ${scope}  ${green("0 violations")}`);
  process.exit(0);
}

findings.sort((a, b) => a.rule.localeCompare(b.rule) || a.path.localeCompare(b.path) || a.line - b.line);

const byRule = new Map();
for (const finding of findings) byRule.set(finding.rule, (byRule.get(finding.rule) ?? 0) + 1);

console.log(
  `${red(`discipline-sweep: ${findings.length} violations`)}  ${scope}`,
);
for (const [ruleId, count] of [...byRule].sort()) {
  const rule = RULES.find((entry) => entry.id === ruleId);
  console.log(`\n${bold(ruleId)} ${dim(`(${count})`)}`);
  console.log(`  ${dim(`why: ${rule.why}`)}`);
  console.log(`  ${yellow(`fix: ${rule.fix}`)}`);
  for (const finding of findings.filter((entry) => entry.rule === ruleId)) {
    console.log(`  ${finding.path}:${finding.line}`);
    console.log(`    ${dim(finding.text)}`);
  }
}

console.log(`\n${red(`discipline-sweep: ${findings.length} violations`)}`);
process.exit(1);
