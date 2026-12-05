import { describe, expect, it } from "vitest";

import { configureRateLimits, createApp, resetRateLimits } from "../../api/app.ts";

const writeHandler = () => Response.json({ ok: true });

function limitTestApp() {
  return createApp([
    {
      routes: [
        { method: "POST", path: "/api/access/sign-in", access: "public", handler: writeHandler },
        { method: "POST", path: "/api/sales/orders", access: "public", handler: writeHandler },
        { method: "GET", path: "/api/sales/orders", access: "public", handler: writeHandler },
      ],
    },
  ]);
}

describe("api rate limiting", () => {
  it("caps bursty auth attempts with 429, Retry-After, and the registered refusal", async () => {
    resetRateLimits();
    configureRateLimits({ authMax: 2, windowMs: 60_000 });
    try {
      const app = limitTestApp();
      expect((await app.request("/api/access/sign-in", { method: "POST" })).status).toBe(200);
      expect((await app.request("/api/access/sign-in", { method: "POST" })).status).toBe(200);
      const limited = await app.request("/api/access/sign-in", { method: "POST" });
      expect(limited.status).toBe(429);
      expect(limited.headers.get("Retry-After")).toMatch(/^[1-9][0-9]*$/);
      expect(await limited.json()).toEqual({ error: "too_many_requests" });
    } finally {
      resetRateLimits();
    }
  });

  it("caps bursty mutations per client while reads stay unlimited", async () => {
    resetRateLimits();
    configureRateLimits({ mutateMax: 2, windowMs: 60_000 });
    try {
      const app = limitTestApp();
      const keyed = { headers: { "x-forwarded-for": "198.51.100.7" } };
      expect((await app.request("/api/sales/orders", { method: "POST", ...keyed })).status).toBe(200);
      expect((await app.request("/api/sales/orders", { method: "POST", ...keyed })).status).toBe(200);
      const limited = await app.request("/api/sales/orders", { method: "POST", ...keyed });
      expect(limited.status).toBe(429);
      expect(limited.headers.get("Retry-After")).toMatch(/^[1-9][0-9]*$/);
      const read = await app.request("/api/sales/orders", { method: "GET", ...keyed });
      expect(read.status).toBe(200);
    } finally {
      resetRateLimits();
    }
  });

  it("tracks clients separately and resets the window", async () => {
    resetRateLimits();
    configureRateLimits({ mutateMax: 1, windowMs: 60_000 });
    try {
      const app = limitTestApp();
      const first = { headers: { "x-forwarded-for": "198.51.100.8" } };
      const second = { headers: { "x-forwarded-for": "198.51.100.9" } };
      expect((await app.request("/api/sales/orders", { method: "POST", ...first })).status).toBe(200);
      expect((await app.request("/api/sales/orders", { method: "POST", ...first })).status).toBe(429);
      expect((await app.request("/api/sales/orders", { method: "POST", ...second })).status).toBe(200);
      resetRateLimits();
      expect((await app.request("/api/sales/orders", { method: "POST", ...first })).status).toBe(200);
    } finally {
      resetRateLimits();
    }
  });
});
