import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true });

function mountedRoutes() {
  return createApp(Object.values(discovered)).routes
    .filter((route) => route.method !== "ALL")
    .map((route) => `${route.method} ${route.path}`);
}

function mapRoutes() {
  const text = readFileSync(new URL("../docs/MAP.md", import.meta.url), "utf8");
  return [...text.matchAll(/^- `([A-Z]+) ([^`]+)`$/gm)]
    .map((match) => `${match[1]} ${match[2]}`)
    .sort();
}

describe("mounted routes", () => {
  it("are exactly the routes docs/MAP.md lists", () => {
    expect(mountedRoutes().sort()).toEqual(mapRoutes());
  });

  it("hold no duplicate method and path pair", () => {
    const mounted = mountedRoutes();
    expect(new Set(mounted).size).toBe(mounted.length);
  });
});
