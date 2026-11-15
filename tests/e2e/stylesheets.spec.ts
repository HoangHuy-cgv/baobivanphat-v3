import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { establishSession, expect, resetFixture, test } from "./fixture.ts";

const root = path.resolve(import.meta.dirname, "../..");
const modulesDir = path.join(root, "src", "modules");
const evidenceDir = path.join(root, ".audit", "evidence", "runtime-stylesheets");

type InjectedStylesheet = { devId: string; ruleCount: number };

type ModuleStylesheet = {
  module: string;
  devId: string | null;
  ruleCount: number;
  loaded: boolean;
};

/** Every module that publishes a stylesheet, read from disk so a new module is covered without editing this file. */
function publishedModules(): string[] {
  return readdirSync(modulesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => statSync(path.join(modulesDir, name, "public.css"), { throwIfNoEntry: false }))
    .sort();
}

function runName(): string {
  const clean = (process.env.RUNTIME_STYLESHEETS_RUN ?? "").replace(/[^A-Za-z0-9._-]/g, "-");
  return clean === "" ? "latest" : clean;
}

test("module stylesheets: every published public.css loads in the running app", async ({ page, request }) => {
  await resetFixture(request);
  await establishSession(page, "0901000004");
  await page.goto("/sales");
  await expect(page.locator("#root > *").first(), "the app mounted at /sales").toBeVisible();

  const modules = publishedModules();
  expect(modules.length, "modules publishing a public.css on disk").toBeGreaterThan(0);

  const injected = await page.evaluate<InjectedStylesheet[]>(() =>
    [...document.querySelectorAll<HTMLStyleElement>("style[data-vite-dev-id]")].map((style) => ({
      devId: style.getAttribute("data-vite-dev-id") ?? "",
      ruleCount: style.sheet?.cssRules.length ?? 0,
    })),
  );

  const stylesheets: ModuleStylesheet[] = modules.map((module) => {
    const published = `/src/modules/${module}/public.css`;
    const match = injected.find((style) => style.devId.endsWith(published));
    return {
      module,
      devId: match?.devId ?? null,
      ruleCount: match?.ruleCount ?? 0,
      loaded: match !== undefined && match.ruleCount > 0,
    };
  });

  mkdirSync(evidenceDir, { recursive: true });
  const name = runName();
  writeFileSync(
    path.join(evidenceDir, `${name}.json`),
    `${JSON.stringify(
      {
        url: page.url(),
        timestamp: new Date().toISOString(),
        stylesheets,
      },
      null,
      2,
    )}\n`,
  );
  await page.screenshot({ path: path.join(evidenceDir, `${name}.png`), fullPage: true });

  const seen = injected.map((style) => style.devId.replace(`${root}/`, "")).join(", ");
  const failures = [
    ...stylesheets
      .filter((entry) => entry.devId === null)
      .map(
        (entry) =>
          `${entry.module}: the running app never loaded src/modules/${entry.module}/public.css (no <style data-vite-dev-id> ended with that path; the app injected: ${seen === "" ? "nothing" : seen})`,
      ),
    ...stylesheets
      .filter((entry) => entry.devId !== null && entry.ruleCount === 0)
      .map(
        (entry) =>
          `${entry.module}: the running app loaded src/modules/${entry.module}/public.css with an empty sheet, so none of its rules apply`,
      ),
  ];
  expect(failures, `every published module stylesheet must load at /sales; ${name}.json and ${name}.png hold this run`).toEqual([]);
});
