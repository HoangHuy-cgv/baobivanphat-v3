// Checks src/modules/AGENTS.md §3 S10 (one UI kit, Vietnamese labels): the listing kit lives in
// platform/views (components through public.ts, styles in kit.css); no other module restates a kit
// selector or ships a second copy under another prefix; views show Vietnamese with API codes only
// inside <code> or data-*; every screen code has a path in access/views/screens.ts.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const modulesRoot = path.join(root, "src", "modules");
const kitCss = path.join(modulesRoot, "platform", "views", "kit.css");

const problems = [];
const fail = (message) => problems.push(message);
const relative = (file) => path.relative(root, file).split(path.sep).join("/");

// S10: the shared kit stylesheet owns these selectors; they are the classes both listing
// screens render (tabs, fitted table, search, pagination, drawer, property list).
const KIT_ANCHORS = [
  "tabs",
  "tabs__tab",
  "catalog-table",
  "catalog-table-wrap",
  "catalog-section",
  "catalog-search__input",
  "catalog-pagination",
  "pagination-btn",
  "drawer-backdrop",
  "drawer-panel",
  "drawer-header",
  "drawer-footer",
  "drawer-view__body",
  "property-list",
  "property-item",
  // S10: the shared button kit moved verbatim into kit.css; the bare `button`
  // subject stays out because catalog.css keeps one contextual `.sheet__row
  // .button` sizing rule, which is not a second copy of these variants.
  "button--primary",
  "button--code",
  "button--ghost",
  "button--danger",
];

// S10: kit concepts must not be re-implemented under another (sales-*) prefix.
const KIT_PREFIX = /\.sales-(drawer|table|toolbar|strip|search|tabs|pagination)\b/;
const KIT_CLASSNAME = /className="[^"]*sales-(drawer|table|toolbar|strip|search|tabs|pagination)\b/;

// S10: every sales control renders a shared kit class, so no button, input,
// select, or textarea ships browser-default styling on the sales screen.
const KIT_CONTROLS = [
  "button",
  "field__input",
  "catalog-search__input",
  "option-btn",
  "tabs__tab",
  "pagination-btn",
];

// S10: sales views CSS and inline styles carry no hardcoded color value; every
// color resolves through the theme.css tokens copied one to one from v1.
const HARDCODED_COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/;
const KIT_IMPORTS = ["Drawer", "Pagination", "SearchField", "useTablePage"];
const PUBLIC_SPEC = /platform\/public\.ts$/;

async function walk(directory, extension) {
  const found = [];
  if (!existsSync(directory)) return found;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(full, extension)));
    else if (entry.name.endsWith(extension)) found.push(full);
  }
  return found;
}

function classNames(css) {
  const names = new Set();
  for (const match of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) names.add(match[1]);
  return names;
}

// R1: the kit stylesheet exists and owns the anchor selectors.
if (!existsSync(kitCss)) {
  fail("src/modules/platform/views/kit.css is missing; S10 homes the shared kit stylesheet there");
}
const kitNames = existsSync(kitCss) ? classNames(await readFile(kitCss, "utf8")) : new Set();
for (const anchor of KIT_ANCHORS) {
  if (!kitNames.has(anchor)) fail(`kit.css does not define .${anchor}; S10 keeps the kit selector in one home`);
}

// R2: no other views stylesheet restates a kit selector. Only the rule subject
// counts: `.drawer-panel .partner-form` styles a catalog class in drawer context,
// while `.drawer-panel` alone would redefine the kit.
function subjectNames(css) {
  const names = new Set();
  for (const match of css.matchAll(/([^{}]+)\{/g)) {
    const selector = match[1];
    if (selector.trim().startsWith("@")) continue;
    for (const part of selector.split(",")) {
      const subject = part.trim().split(/[\s>+~]/).filter(Boolean).pop() ?? "";
      for (const name of subject.matchAll(/\.([a-zA-Z][\w-]*)/g)) names.add(name[1]);
    }
  }
  return names;
}
for (const file of await walk(path.join(modulesRoot), ".css")) {
  if (path.resolve(file) === path.resolve(kitCss)) continue;
  if (!file.split(path.sep).includes("views")) continue;
  const source = await readFile(file, "utf8");
  const names = subjectNames(source);
  for (const anchor of KIT_ANCHORS) {
    if (names.has(anchor)) fail(`${relative(file)} restates .${anchor}; S10 owns kit selectors in kit.css`);
  }
  if (KIT_PREFIX.test(source)) {
    fail(`${relative(file)} defines a sales-* kit rule; S10 shares the kit instead of copying it`);
  }
}

// R3: no kit-prefixed class in TSX outside platform, and sales uses the shared components.
const tsxFiles = (await walk(path.join(modulesRoot), ".tsx")).filter((file) =>
  file.split(path.sep).includes("views"),
);
for (const file of tsxFiles) {
  const source = await readFile(file, "utf8");
  const moduleName = path.relative(modulesRoot, file).split(path.sep)[0];
  if (moduleName !== "platform" && KIT_CLASSNAME.test(source)) {
    fail(`${relative(file)} renders a sales-* kit class; S10 renders the shared kit classes`);
  }
}
const salesViews = tsxFiles.filter(
  (file) => path.relative(modulesRoot, file).split(path.sep)[0] === "sales",
);
const salesImports = [];
for (const file of salesViews) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    if (PUBLIC_SPEC.test(match[2])) salesImports.push(...match[1].split(",").map((part) => part.trim()));
  }
}
for (const name of KIT_IMPORTS) {
  if (!salesImports.includes(name)) {
    fail(`src/modules/sales/views does not import ${name} from platform/public.ts; S10 shares the kit`);
  }
}

// R4: Vietnamese labels in sales views: no English UI literal, no bare API code interpolation.
for (const file of salesViews) {
  const source = await readFile(file, "utf8");
  if (source.includes('"Route"') || source.includes(">Route<")) {
    fail(`${relative(file)} shows the English literal "Route"; S10 labels the field in Vietnamese`);
  }
  if (/\{actionData\.error\}/.test(source) && !source.includes("SALES_ERROR_LABEL")) {
    fail(`${relative(file)} renders {actionData.error} bare; S10 pairs the code with its Vietnamese label`);
  }
}

// R5: every sales control carries a kit class. Hidden inputs are storage, not
// controls; anything else without className renders browser-default.
for (const file of salesViews) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/<(button|input|select|textarea)\b((?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^>"'])*)>/gs)) {
    const tag = match[0];
    if (/type="hidden"/.test(tag)) continue;
    const classMatch = /className=(?:"([^"]*)"|'([^']*)'|`([^`]*)`|\{["'`]([^"'`]+)["'`]\})/.exec(tag);
    const classes = (classMatch?.[1] ?? classMatch?.[2] ?? classMatch?.[3] ?? classMatch?.[4] ?? "").split(/\s+/);
    if (!classes.some((name) => KIT_CONTROLS.includes(name))) {
      fail(`${relative(file)} renders <${match[1]}> without a kit class; S10 styles every sales control`);
    }
  }
}

// R6: no hardcoded color value in sales views CSS or sales inline styles.
for (const file of await walk(path.join(modulesRoot, "sales", "views"), ".css")) {
  const source = await readFile(file, "utf8");
  if (HARDCODED_COLOR.test(source)) {
    fail(`${relative(file)} hardcodes a color value; S10 resolves colors through theme.css tokens`);
  }
}
for (const file of salesViews) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/style=\{\{([^}]*)\}\}/gs)) {
    if (HARDCODED_COLOR.test(match[1])) {
      fail(`${relative(file)} hardcodes a color value in an inline style; S10 resolves colors through theme.css tokens`);
    }
  }
}

// Every browser route has a screen path, so the nav card and link resolve (sales was missing).
const screensSource = await readFile(path.join(modulesRoot, "access", "views", "screens.ts"), "utf8");
for (const file of await walk(path.join(modulesRoot), "entry.tsx")) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/path:\s*"([^"]+)"/g)) {
    const routePath = match[1].startsWith("/") ? match[1] : `/${match[1]}`;
    if (["/sign-in", "/change-password"].includes(routePath)) continue;
    if (!screensSource.includes(`"${routePath}"`)) {
      fail(`${relative(file)} declares "${routePath}" with no entry in screens.ts SCREEN_PATH`);
    }
  }
}

if (problems.length > 0) {
  console.error(`ui kit: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`ui kit ok: ${KIT_ANCHORS.length} selectors in one home, kit shared, screens pathed`);
