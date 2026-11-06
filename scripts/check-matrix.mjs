import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rolesDoc = path.join(root, "docs", "business", "roles.md");
const permissionsFile = path.join(root, "src", "modules", "access", "model", "permissions.ts");
const rolesFile = path.join(root, "src", "modules", "access", "model", "roles.ts");

const problems = [];
const slug = (label) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word !== "" && word !== "a" && word !== "an" && word !== "the")
    .join("_");

function cells(line) {
  return line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
}

function tableRows(text, heading) {
  const start = text.indexOf(heading);
  if (start === -1) throw new Error(`roles.md has no heading "${heading}"`);
  const rest = text.slice(start + heading.length);
  const end = rest.search(/^## /m);
  const section = end === -1 ? rest : rest.slice(0, end);
  const rows = [];
  for (const line of section.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    if (/^\|[\s:|-]+\|$/.test(trimmed)) continue;
    rows.push(trimmed);
  }
  return rows;
}

const doc = await readFile(rolesDoc, "utf8");
const matrixRows = tableRows(doc, "## 2. Matrix");
const header = cells(matrixRows[0]).map((label) => label.toLowerCase().replace(/\s+/g, "_"));
if (header[0] !== "action") problems.push(`matrix header starts with "${header[0]}", expected "action"`);
const roleColumns = header.slice(1);

const docActions = new Map();
for (const line of matrixRows.slice(1)) {
  const row = cells(line);
  const label = row[0];
  const code = slug(label);
  if (docActions.has(code)) problems.push(`doc has two rows with the same code "${code}"`);
  const allow = [];
  const scoped = [];
  const auto = [];
  row.slice(1).forEach((cell, index) => {
    const role = roleColumns[index];
    if (cell === "yes") allow.push(role);
    else if (cell === "auto") auto.push(role);
    else if (cell !== "no") scoped.push({ role, note: cell });
  });
  docActions.set(code, { label, allow, scoped, auto });
}

let permissions;
try {
  permissions = await import(pathToFileURL(permissionsFile).href);
} catch (error) {
  console.error(`permission matrix: cannot import ${path.relative(root, permissionsFile)}: ${error.message}`);
  process.exit(1);
}
const matrix = permissions.ACTION_MATRIX;
if (!matrix) {
  console.error("permission matrix: permissions.ts does not export ACTION_MATRIX");
  process.exit(1);
}

const sameSet = (left, right) =>
  left.length === right.length && [...left].sort().join(",") === [...right].sort().join(",");

for (const [code, row] of docActions) {
  const actual = matrix[code];
  if (!actual) {
    problems.push(`missing action "${code}" (doc label "${row.label}")`);
    continue;
  }
  if (actual.label !== row.label) problems.push(`${code}: label "${actual.label}" does not match doc "${row.label}"`);
  if (!sameSet([...actual.allow], row.allow)) {
    problems.push(`${code}: allow [${actual.allow}] does not match doc [${row.allow}]`);
  }
  const actualScoped = (actual.scoped ?? []).map((entry) => `${entry.role}=${entry.note}`);
  const docScoped = row.scoped.map((entry) => `${entry.role}=${entry.note}`);
  if (!sameSet(actualScoped, docScoped)) {
    problems.push(`${code}: scoped [${actualScoped}] does not match doc [${docScoped}]`);
  }
}
for (const code of Object.keys(matrix)) {
  if (!docActions.has(code)) problems.push(`code has no row in roles.md: "${code}"`);
}

if (typeof permissions.can === "function") {
  const rank = (await import(pathToFileURL(rolesFile).href)).ROLE_RANK;
  const isApproval = permissions.isApproval;
  for (const role of roleColumns) {
    if (!rank[role]) problems.push(`matrix column "${role}" is not a role code`);
  }
  for (const [code, row] of docActions) {
    if (!matrix[code]) continue;
    const lowest = Math.max(...row.allow.map((role) => rank[role]));
    const except = matrix[code].except ?? [];
    const approval = typeof isApproval === "function" ? isApproval(code) : false;
    for (const role of except) {
      if (row.allow.includes(role)) {
        problems.push(`${code}: the code excludes "${role}" but roles.md says yes for it`);
      }
    }
    for (const role of roleColumns) {
      const climbs = approval && rank[role] < lowest && !row.allow.includes(role) && !except.includes(role);
      const expected = except.includes(role)
        ? "deny"
        : row.allow.includes(role)
          ? "allow"
          : climbs
            ? "allow"
            : row.scoped.some((entry) => entry.role === role)
              ? "scoped"
              : "deny";
      const actual = permissions.can(role, code);
      if (actual !== expected) problems.push(`can("${role}", "${code}") returned "${actual}", the ladder and the doc say "${expected}"`);
    }
    const marked = new Set(row.auto);
    const climbs = roleColumns.filter(
      (role) => approval && rank[role] < lowest && !row.allow.includes(role) && !except.includes(role),
    );
    for (const role of marked) {
      if (!climbs.includes(role)) problems.push(`${code}: roles.md marks "${role}" auto but the ladder does not grant it`);
    }
    for (const role of climbs) {
      if (!marked.has(role)) problems.push(`${code}: the ladder grants "${role}" by rank but roles.md does not mark it auto`);
    }
  }
} else {
  problems.push("permissions.ts does not export can()");
}

const screenRows = tableRows(doc, "## 3. Screen access");
const docScreens = new Map();
for (const line of screenRows.slice(1)) {
  const row = cells(line);
  const code = /`([a-z_]+)`/.exec(row[0])?.[1];
  if (!code) {
    problems.push(`screen row has no code: "${row[0]}"`);
    continue;
  }
  const roles = [...row[1].matchAll(/`([a-z_]+)`/g)].map((match) => match[1]);
  docScreens.set(code, roles);
}

let roleModel;
try {
  roleModel = await import(pathToFileURL(rolesFile).href);
} catch (error) {
  console.error(`permission matrix: cannot import ${path.relative(root, rolesFile)}: ${error.message}`);
  process.exit(1);
}
const screenAccess = roleModel.SCREEN_ACCESS;
if (!screenAccess) {
  problems.push("roles.ts does not export SCREEN_ACCESS");
} else {
  const codeAccess = new Map();
  if (Array.isArray(screenAccess)) {
    for (const entry of screenAccess) codeAccess.set(entry.screen ?? entry.code, entry.roles ?? []);
  } else {
    for (const [code, roles] of Object.entries(screenAccess)) codeAccess.set(code, [...roles]);
  }
  for (const [code, roles] of docScreens) {
    const actual = codeAccess.get(code);
    if (!actual) {
      problems.push(`missing screen "${code}" in SCREEN_ACCESS`);
      continue;
    }
    if (!sameSet(actual, roles)) problems.push(`screen "${code}": [${actual}] does not match roles.md [${roles}]`);
  }
  for (const code of codeAccess.keys()) {
    if (!docScreens.has(code)) problems.push(`screen "${code}" in SCREEN_ACCESS has no row in roles.md`);
  }
}

if (problems.length > 0) {
  console.error(`permission matrix: ${problems.length} mismatch(es) against docs/business/roles.md`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(
  `permission matrix ok: ${docActions.size} actions x ${roleColumns.length} roles, ${docScreens.size} screens`,
);
