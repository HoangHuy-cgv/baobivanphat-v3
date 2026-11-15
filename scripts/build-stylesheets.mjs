import { readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const modulesDir = path.join(root, "src", "modules");

/** Modules that publish a stylesheet, read from disk so a new module is covered without editing this file. */
function publishedModules() {
  return readdirSync(modulesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => statSync(path.join(modulesDir, name, "public.css"), { throwIfNoEntry: false }))
    .sort();
}

const failure = (lines) => `stylesheets-in-bundle: ${lines.join("\n")}`;

export function buildStylesheets() {
  return {
    name: "stylesheets-in-bundle",
    apply: "build",
    enforce: "post",
    applyToEnvironment: (environment) => environment.name === "client",
    buildEnd() {
      const inGraph = new Set([...this.getModuleIds()].map((id) => path.resolve(root, id.split("?")[0])));
      const missing = publishedModules().filter(
        (module) => !inGraph.has(path.join(modulesDir, module, "public.css")),
      );
      if (missing.length > 0) {
        this.error(
          failure([
            `${missing.length} published module stylesheet(s) never enter the client build graph, so the shipped app does not load them:`,
            ...missing.map(
              (module) =>
                `  src/modules/${module}/public.css: add \`import "./public.css";\` to src/modules/${module}/entry.tsx.`,
            ),
          ]),
        );
      }
    },
    generateBundle(_options, bundle) {
      const cssAssets = Object.values(bundle).filter(
        (output) => output.type === "asset" && output.fileName.endsWith(".css"),
      );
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
        this.error(
          failure([
            `the client build emitted an empty stylesheet (${empty.map((output) => output.fileName).join(", ")}), so its rules never reach the shipped app.`,
          ]),
        );
      }
      const html = Object.values(bundle).find(
        (output) => output.type === "asset" && output.fileName.endsWith("index.html"),
      );
      if (html === undefined) {
        this.error(failure(["the client build emitted no index.html, so no page links a stylesheet."]));
      }
      const emitted = new Set(cssAssets.map((output) => output.fileName));
      const linked = [...String(html.source).matchAll(/<link\b[^>]*>/gi)]
        .map((tag) => tag[0])
        .filter((tag) => /rel="stylesheet"/i.test(tag))
        .map((tag) => (/href="([^"]+)"/i.exec(tag)?.[1] ?? "").replace(/^\.?\//, "").split("?")[0])
        .filter((href) => emitted.has(href));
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
