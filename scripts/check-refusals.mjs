// Refusal codes: one glossary, one message per code, and every code named by a test.
// Fails when a code is emitted that the glossary does not declare, when the glossary declares a
// code nothing can emit (a label nobody can see), or when a new code has no test naming it.
// The `UNTESTED` list below is a ratchet: it may only shrink.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const glossary = read("docs/business/glossary.md");
const codesIn = (namespace) =>
  new Set([...glossary.matchAll(new RegExp(`^\\| \\\`${namespace}/([a-z0-9_]+)\\\``, "gm"))].map((m) => m[1]));
const errorCodes = codesIn("error");
const refusalCodes = codesIn("refusal");

// Codes that never reach a person through a label: dev and seed routes, and malformed bodies.
const INTERNAL = new Set(["bad_request", "forbidden", "not_dev", "dev_seed_missing", "dev_sign_in_failed", "real_data_present"]);

// Two namespaces hold one code on purpose: a banner and a short chip say it differently.
const IN_BOTH = new Set(["no_permission"]);

// Emitted today, named by no test. Only delete from this list.
const UNTESTED = new Set([
  "ask_accountant_release_deposit", "change_password_failed", "current_password_wrong",
  "employee_not_found", "empty_order", "invalid_account", "invalid_count_quantity", "invalid_kind",
  "invalid_material", "invalid_owner", "invalid_page", "invalid_print_job_state",
  "invalid_purchase_order_state", "invalid_quotation_state", "invalid_stock_window",
  "invalid_work_order_state", "item_unit_missing", "line_not_found", "material_not_found",
  "missing_print_price", "missing_route", "missing_scrap_weigh", "no_stock_change",
  "no_work_steps", "order_not_found", "partner_not_found", "photo_required", "photo_too_large",
  "photo_upload_failed", "price_refused", "print_job_has_returns", "print_job_not_found",
  "print_tool_not_found", "product_not_found", "product_not_saleable", "purchase_lines_required",
  "purchase_order_not_found", "quantity_required", "quotation_not_found", "receipt_not_found",
  "scrap_item_missing", "stage_not_found", "stock_count_saved", "stock_item_not_found",
  "supplier_required", "unknown_error", "unknown_intent", "unlock_not_locked", "voucher_not_found",
  "work_order_has_output",
]);

const walk = (dir, out = []) => {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return out;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!["node_modules", ".git", ".audit", "dist"].includes(entry.name)) walk(rel, out);
    } else out.push(rel);
  }
  return out;
};

const isSource = (p) => /\.(ts|tsx)$/.test(p) && !/\.(test|spec)\.tsx?$/.test(p) && path.basename(p) !== "labels.ts";
const sources = ["src", "api", "app"].flatMap((dir) => walk(dir)).filter(isSource);
const tests = walk("src").concat(walk("tests")).filter((p) => /\.(test|spec)\.tsx?$/.test(p));

const sourceText = sources.map(read).join("\n");
const testText = tests.map(read).join("\n");
const word = (code) => new RegExp(`(^|[^A-Za-z0-9_])${code}([^A-Za-z0-9_]|$)`, "m");
const emitted = (code) => word(code).test(sourceText);
const tested = (code) => word(code).test(testText);

const failures = [];
const fail = (line) => failures.push(line);

const allCodes = new Set([...errorCodes, ...refusalCodes]);
for (const code of allCodes) {
  const inError = errorCodes.has(code);
  const inRefusal = refusalCodes.has(code);
  if (inError && inRefusal && !IN_BOTH.has(code)) fail(`${code} has two messages: written in both error/ and refusal/`);
  if (!emitted(code)) fail(`${inError ? "error" : "refusal"}/${code} is in the glossary but nothing emits it`);
  if (!tested(code) && !UNTESTED.has(code) && !INTERNAL.has(code)) fail(`${code} is emitted but no test names it — add the test, do not extend UNTESTED`);
}
for (const code of UNTESTED) {
  if (!allCodes.has(code)) fail(`UNTESTED lists ${code}, which the glossary no longer declares — delete the line`);
  else if (!emitted(code)) fail(`UNTESTED lists ${code}, which nothing emits any more — delete the line`);
  if (tested(code)) fail(`UNTESTED lists ${code}, which a test now names — delete the line`);
}
// A literal returned as a refusal that the glossary never declares is the drift this check exists for.
for (const m of sourceText.matchAll(/error:\s*["'`]([a-z][a-z0-9_]{2,})["'`]/g)) {
  const code = m[1];
  if (allCodes.has(code) || INTERNAL.has(code)) continue;
  fail(`${code} is returned as { error } but the glossary has no row for it`);
}

if (failures.length) {
  console.error(`refusal codes: ${failures.length} problem(s)`);
  for (const line of failures) console.error(`  - ${line}`);
  process.exit(1);
}
console.log(`refusal codes: ok (${errorCodes.size} error, ${refusalCodes.size} refusal, ${UNTESTED.size} untested)`);
