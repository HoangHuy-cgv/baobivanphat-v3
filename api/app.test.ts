import { describe, expect, it } from "vitest";

import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true });

function mountedRoutes() {
  return createApp(Object.values(discovered)).routes
    .filter((route) => route.method !== "ALL")
    .map((route) => `${route.method} ${route.path}`);
}

function coveredByGate(routePath: string, gatePaths: string[]): boolean {
  return gatePaths.some((gate) =>
    gate.endsWith("/*") ? routePath.startsWith(gate.slice(0, -1)) : routePath === gate,
  );
}

describe("mounted routes", () => {
  it("hold no duplicate method and path pair", () => {
    const mounted = mountedRoutes();
    expect(new Set(mounted).size).toBe(mounted.length);
  });

  // #employee-route-gates
  it("cover every employee route with a module password gate", () => {
    const modules = Object.values(discovered);
    const gatePaths = modules.flatMap((mod) => (mod.gates ?? []).map((gate) => gate.path));
    const uncovered = modules
      .flatMap((mod) => mod.routes ?? [])
      .filter((route) => route.access === "employee" && !coveredByGate(route.path, gatePaths))
      .map((route) => `${route.method} ${route.path}`);
    expect(uncovered).toEqual([]);
  });
});
