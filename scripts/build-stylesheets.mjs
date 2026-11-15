import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const modulesDir = path.join(root, "src", "modules");
const commentRe = /\/\*[\s\S]*?\*\//g;
const importRe = /@import\b[^;]*;/g;
const relative = (file) => path.relative(root, file).split(path.sep).join("/");
const failure = (lines) => `stylesheets-in-bundle: ${lines.join("\n")}`;

/** Modules that publish a stylesheet, read from disk so a new module is covered without editing this file. */
function publishedModules() {
  return readdirSync(modulesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => statSync(path.join(modulesDir, name, "public.css"), { throwIfNoEntry: false }))
    .sort();
}

/** One module's @import chain on disk, each file marked with whether it holds anything but imports, comments, and whitespace. */
function importChain(entry, moduleRoot) {
  const links = [];
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    let body = "";
    try {
      body = readFileSync(file, "utf8").replace(commentRe, "");
    } catch {
      return;
    }
    links.push({ file, rules: body.replace(importRe, "").trim() !== "" });
    for (const [statement] of body.matchAll(importRe)) {
      const spec = /@import\s+(?:url\(\s*)?["']([^"']+)["']/.exec(statement)?.[1];
      if (spec === undefined || !spec.startsWith(".")) continue;
      const target = path.resolve(path.dirname(file), spec);
      if (!path.relative(moduleRoot, target).startsWith("..")) visit(target);
    }
  };
  visit(entry);
  return links;
}
export function buildStylesheets() {
  return {
    name: "stylesheets-in-bundle",
    apply: "build",
    enforce: "post",
    applyToEnvironment: (environment) => environment.name === "client",
    buildEnd() {
      const inGraph = new Set([...this.getModuleIds()].map((id) => path.resolve(root, id.split("?")[0])));
      const published = publishedModules().map((module) => {
        const entry = path.join(modulesDir, module, "public.css");
        return { module, entry, links: inGraph.has(entry) ? importChain(entry, path.join(modulesDir, module)) : [] };
      });
      const missing = published.filter(({ entry }) => !inGraph.has(entry));
      if (missing.length > 0) {
        this.error(
          failure([
            `${missing.length} published module stylesheet(s) never enter the client build graph, so the shipped app does not load them:`,
            ...missing.map(
              ({ module }) => `  src/modules/${module}/public.css: add \`import "./public.css";\` to src/modules/${module}/entry.tsx.`,
            ),
          ]),
        );
      }
      const ruleless = published.filter(({ links }) => links.length > 0 && !links.some(({ rules }) => rules));
      if (ruleless.length > 0) {
        this.error(
          failure([
            `${ruleless.length} published module stylesheet(s) enter the client build graph but contribute no rules, so the module ships unstyled:`,
            ...ruleless.map(
              ({ module, links }) => `  ${module}: no rules in ${links.map(({ file }) => relative(file)).join(", ")}. Put the module's rules in one of them.`,
            ),
          ]),
        );
      }
    },
    generateBundle(_options, bundle) {
      const outputs = Object.values(bundle);
      const cssAssets = outputs.filter((output) => output.type === "asset" && output.fileName.endsWith(".css"));
      if (cssAssets.length === 0) {
        this.error(
          failure([
            "the client build emitted no .css asset, so no stylesheet reaches the shipped app.",
            "Check that app/main.tsx imports src/modules/platform/public.css and every entry.tsx imports ./public.css.",
          ]),
        );
      }
      const empty = cssAssets.filter((output) => String(output.source).trim() === "");
      if (empty.length > 0) {
        this.error(failure([`the client build emitted an empty stylesheet (${empty.map((output) => output.fileName).join(", ")}), so its rules never reach the shipped app.`]));
      }
      const html = outputs.find((output) => output.type === "asset" && output.fileName.endsWith("index.html"));
      if (html === undefined) {
        this.error(failure(["the client build emitted no index.html, so no page links a stylesheet."]));
      }
      const emitted = new Set(cssAssets.map((output) => output.fileName));
      const linked = [...String(html.source).matchAll(/<link\b[^>]*>/gi)]
        .map((tag) => ({ tag: tag[0], href: (/href="([^"]+)"/i.exec(tag[0])?.[1] ?? "").replace(/^\.?\//, "").split("?")[0] }))
        .filter(({ tag, href }) => /rel="stylesheet"/i.test(tag) && emitted.has(href));
      if (linked.length === 0) {
        this.error(
          failure([
            `the emitted index.html has no <link rel="stylesheet"> to an emitted .css asset (${[...emitted].join(", ")}), so the browser never loads the built stylesheet.`,
          ]),
        );
      }
    },
  };
}
