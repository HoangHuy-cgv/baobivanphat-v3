import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(import.meta.dirname, "..");
const scopeFile = "docs/tech/e2e-scope.tsv";

function normalize(value) {
  return value
    .split(path.sep)
    .join("/")
    .replace(/^\.\//, "")
    .replace(/\/+$/, "/");
}

function isDir(full) {
  return statSync(full, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

function parseRows(root) {
  const file = path.join(root, scopeFile);
  const rows = [];
  const seen = new Set();
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (line.trim() === "") continue;
    const cells = line.split("\t");
    if (cells.length !== 3) {
      throw new Error(`${scopeFile}:${index + 1} needs 3 tab-separated cells, found ${cells.length}`);
    }
    const [rowPath, feature, specsCell] = cells.map((cell) => cell.trim());
    if (rowPath === "" || feature === "" || specsCell === "") {
      throw new Error(`${scopeFile}:${index + 1} has an empty cell`);
    }
    if (seen.has(rowPath)) {
      throw new Error(`${scopeFile}:${index + 1} repeats row path ${rowPath}`);
    }
    seen.add(rowPath);
    const mode = specsCell === "FULL" ? "full" : specsCell === "NONE" ? "none" : "specs";
    rows.push({
      path: rowPath,
      feature,
      mode,
      specs: mode === "specs" ? specsCell.split(",").map((spec) => spec.trim()) : [],
    });
  }
  return rows;
}

function resolveOne(input, rows) {
  const rel = normalize(input);
  const exact = rows.find((row) => row.path === rel);
  const prefixed =
    exact ??
    rows
      .filter((row) => row.path.endsWith("/") && rel.startsWith(row.path) && rel !== row.path)
      .sort((left, right) => right.path.length - left.path.length)[0];
  if (prefixed) {
    return {
      path: rel,
      owner: prefixed.path,
      feature: prefixed.feature,
      mode: prefixed.mode,
      specs: prefixed.specs,
      reason: `${rel} matched the ${prefixed.path} row`,
    };
  }
  const spec = /^tests\/e2e\/([^/]+\.spec\.ts)$/.exec(rel);
  if (spec) {
    return {
      path: rel,
      owner: "tests/e2e/",
      feature: "-",
      mode: "specs",
      specs: [spec[1]],
      reason: `${rel} is a spec file`,
    };
  }
  return {
    path: rel,
    owner: "no row",
    feature: "-",
    mode: "full",
    specs: [],
    reason: `${rel} has no row, so the full suite runs`,
  };
}

export function resolve(paths, options = {}) {
  const root = options.root ?? repoRoot;
  const rows = options.rows ?? parseRows(root);
  const entries = paths.map((input) => resolveOne(input, rows));
  const mode = entries.some((entry) => entry.mode === "full")
    ? "full"
    : entries.some((entry) => entry.mode === "specs" && entry.specs.length > 0)
      ? "specs"
      : "none";
  const specs = mode === "specs" ? [...new Set(entries.flatMap((entry) => entry.specs))] : [];
  return {
    mode,
    specs,
    reasons: entries.map((entry) => entry.reason),
    entries,
  };
}

function moduleNames(root) {
  const dir = path.join(root, "src/modules");
  return readdirSync(dir)
    .filter((name) => isDir(path.join(dir, name)) && statSync(path.join(dir, name, "manifest.ts"), { throwIfNoEntry: false }))
    .sort();
}

function moduleDepends(root) {
  const depends = new Map();
  for (const name of moduleNames(root)) {
    const source = readFileSync(path.join(root, "src/modules", name, "manifest.ts"), "utf8");
    const match = /depends\s*:\s*\[([^\]]*)\]/.exec(source);
    const listed = match ? [...match[1].matchAll(/["']([^"']+)["']/g)].map((item) => item[1]) : [];
    depends.set(name, listed);
  }
  return depends;
}

function moduleRoutes(root, name) {
  const entry = path.join(root, "src/modules", name, "entry.tsx");
  let source;
  try {
    source = readFileSync(entry, "utf8");
  } catch {
    return [];
  }
  return [...source.matchAll(/\bpath\s*:\s*["']([^"']+)["']/g)]
    .map((match) => `/${match[1].replace(/^\/+/, "")}`)
    .filter((route) => route !== "/");
}

function featureRows(root) {
  const file = path.join(root, "docs/features/README.md");
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const header = lines.findIndex((line) => line.trim() === "| Feature | Entry route (user POV) | Recipe | Specs | Drive |");
  if (header < 0) throw new Error("docs/features/README.md has no feature table header");
  const rows = [];
  for (let index = header + 2; index < lines.length && lines[index].startsWith("|"); index += 1) {
    const cells = lines[index].split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 4) continue;
    rows.push({
      entry: cells[1],
      specs: [...cells[3].matchAll(/([\w.-]+\.spec\.ts)/g)].map((match) => match[1]),
    });
  }
  return rows;
}

function dependsOnAny(depends, name, selected) {
  return (depends.get(name) ?? []).some((dep) => selected.has(dep));
}

export function closure(name, root = repoRoot) {
  const depends = moduleDepends(root);
  if (!depends.has(name)) throw new Error(`src/modules/${name} has no manifest.ts`);
  const selected = new Set([name]);
  let widened = true;
  while (widened) {
    widened = false;
    for (const candidate of depends.keys()) {
      if (selected.has(candidate)) continue;
      if (dependsOnAny(depends, candidate, selected)) {
        selected.add(candidate);
        widened = true;
      }
    }
  }
  const routes = [...selected].flatMap((module) => moduleRoutes(root, module));
  const specs = [];
  for (const row of featureRows(root)) {
    const matched = routes.some((route) => {
      const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^A-Za-z0-9_-])${escaped}(?=$|[^A-Za-z0-9_-])`).test(row.entry);
    });
    if (!matched) continue;
    for (const spec of row.specs) if (!specs.includes(spec)) specs.push(spec);
  }
  return specs;
}

export function e2eSpecFiles(root = repoRoot) {
  const dir = path.join(root, "tests/e2e");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".spec.ts"))
    .sort();
}

export function changedPaths(root = repoRoot, base = null) {
  const git = (args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" })
      .split(/\r?\n/)
      .filter(Boolean);
  const paths = base
    ? git(["diff", "--name-only", base])
    : [...git(["diff", "--name-only"]), ...git(["diff", "--cached", "--name-only"]), ...git(["ls-files", "--others", "--exclude-standard"])];
  return [...new Set(paths)];
}

export function scopeRows(root = repoRoot) {
  return parseRows(root);
}

function scopeLine(result, root) {
  return result.mode === "full" ? "scope: full" : `scope: ${result.specs.length}/${e2eSpecFiles(root).length} specs`;
}

function printResult(result, root, verbose) {
  for (const entry of result.entries) {
    const shown = entry.mode === "full" ? "full" : entry.mode === "none" ? "none" : entry.specs.join(", ");
    console.log(`${entry.path} -> ${entry.owner} -> ${shown}`);
  }
  console.log(scopeLine(result, root));
  if (verbose) for (const reason of result.reasons) console.log(`  ${reason}`);
}

function main() {
  const args = process.argv.slice(2);
  let root = repoRoot;
  let base = null;
  let paths = null;
  let verbose = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--root") {
      root = path.resolve(args[index + 1] ?? ".");
      index += 1;
    } else if (arg === "--base") {
      base = args[index + 1] ?? null;
      index += 1;
    } else if (arg === "--paths") {
      paths = (args[index + 1] ?? "").split(",").map((value) => value.trim()).filter(Boolean);
      index += 1;
    } else if (arg.startsWith("--paths=")) {
      paths = arg.slice("--paths=".length).split(",").map((value) => value.trim()).filter(Boolean);
    } else if (arg === "--print") {
      verbose = true;
    } else {
      throw new Error(`unknown argument ${arg}`);
    }
  }
  if (paths !== null && base !== null) throw new Error("use either --paths or --base, not both");
  const changed = paths ?? changedPaths(root, base);
  const result = resolve(changed, { root });
  if (changed.length === 0) {
    console.log("no changed paths");
    console.log("scope: 0/" + e2eSpecFiles(root).length + " specs");
    return;
  }
  printResult(result, root, verbose);
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
if (invoked) main();
